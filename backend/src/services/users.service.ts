import crypto from 'node:crypto';
import { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { getPool, withTransaction } from '../config/database.js';
import { AppError } from '../middleware/errorHandler.js';
import { MemberStatus, OrganizationRole, UserSummary } from '../types/index.js';
import { hashPassword } from '../utils/crypto.js';

interface OrgUserRow extends RowDataPacket {
  id: string;
  email: string;
  full_name: string;
  is_active: number;
  role: OrganizationRole;
  status: MemberStatus;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface CountRow extends RowDataPacket {
  total: number;
}

function mapUserRow(row: OrgUserRow): UserSummary {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    isActive: Boolean(row.is_active),
    role: row.role,
    status: row.status,
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

async function fetchOrgUserById(
  connOrPool: PoolConnection | ReturnType<typeof getPool>,
  orgId: string,
  userId: string
): Promise<UserSummary | null> {
  const [rows] = await connOrPool.query<OrgUserRow[]>(
    `SELECT
      u.id,
      u.email,
      u.full_name,
      u.is_active,
      om.role,
      om.status,
      u.last_login_at,
      om.created_at,
      om.updated_at
    FROM organization_members om
    INNER JOIN users u ON u.id = om.user_id
    WHERE om.organization_id = ? AND u.id = ?
    LIMIT 1`,
    [orgId, userId]
  );

  return rows.length > 0 ? mapUserRow(rows[0]) : null;
}

export async function listOrganizationUsers(
  orgId: string,
  query: {
    search?: string;
    role?: OrganizationRole;
    status?: MemberStatus;
    page: number;
    limit: number;
  }
): Promise<{
  items: UserSummary[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const pool = getPool();
  const conditions: string[] = ['om.organization_id = ?'];
  const params: unknown[] = [orgId];

  if (query.search && query.search.trim() !== '') {
    const pattern = `%${query.search.trim()}%`;
    conditions.push('(u.full_name LIKE ? OR u.email LIKE ?)');
    params.push(pattern, pattern);
  }

  if (query.role) {
    conditions.push('om.role = ?');
    params.push(query.role);
  }

  if (query.status) {
    conditions.push('om.status = ?');
    params.push(query.status);
  }

  const whereClause = conditions.join(' AND ');
  const offset = (query.page - 1) * query.limit;

  const [countRows] = await pool.query<CountRow[]>(
    `SELECT COUNT(*) AS total
     FROM organization_members om
     INNER JOIN users u ON u.id = om.user_id
     WHERE ${whereClause}`,
    params
  );

  const total = Number(countRows[0]?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / query.limit));

  const [rows] = await pool.query<OrgUserRow[]>(
    `SELECT
      u.id,
      u.email,
      u.full_name,
      u.is_active,
      om.role,
      om.status,
      u.last_login_at,
      om.created_at,
      om.updated_at
    FROM organization_members om
    INNER JOIN users u ON u.id = om.user_id
    WHERE ${whereClause}
    ORDER BY om.created_at DESC, u.full_name ASC
    LIMIT ? OFFSET ?`,
    [...params, query.limit, offset]
  );

  return {
    items: rows.map(mapUserRow),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
    },
  };
}

export async function getOrganizationUser(orgId: string, userId: string): Promise<UserSummary> {
  const user = await fetchOrgUserById(getPool(), orgId, userId);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found in this organization.');
  }
  return user;
}

export async function createOrganizationUser(
  orgId: string,
  actorRole: OrganizationRole,
  input: {
    fullName: string;
    email: string;
    password: string;
    role: OrganizationRole;
    status: MemberStatus;
  }
): Promise<UserSummary> {
  if (input.role === 'owner' && actorRole !== 'owner') {
    throw new AppError(403, 'FORBIDDEN', 'Only an organization owner can create another owner.');
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);

  return withTransaction(async (conn) => {
    const [existing] = await conn.query<RowDataPacket[]>(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [normalizedEmail]
    );

    if (existing.length > 0) {
      throw new AppError(409, 'EMAIL_EXISTS', 'A user with this email already exists.');
    }

    const userId = crypto.randomUUID();
    const membershipId = crypto.randomUUID();

    await conn.query(
      `INSERT INTO users (id, email, password_hash, full_name, is_active)
       VALUES (?, ?, ?, ?, TRUE)`,
      [userId, normalizedEmail, passwordHash, input.fullName.trim()]
    );

    await conn.query(
      `INSERT INTO organization_members (id, organization_id, user_id, role, status)
       VALUES (?, ?, ?, ?, ?)`,
      [membershipId, orgId, userId, input.role, input.status]
    );

    const created = await fetchOrgUserById(conn, orgId, userId);
    if (!created) {
      throw new AppError(500, 'USER_CREATION_FAILED', 'Failed to retrieve created user.');
    }
    return created;
  });
}

export async function updateOrganizationUser(
  orgId: string,
  actorUserId: string,
  actorRole: OrganizationRole,
  targetUserId: string,
  input: {
    fullName?: string;
    email?: string;
    role?: OrganizationRole;
    status?: MemberStatus;
    password?: string;
  }
): Promise<UserSummary> {
  return withTransaction(async (conn) => {
    const existing = await fetchOrgUserById(conn, orgId, targetUserId);
    if (!existing) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found in this organization.');
    }

    if (existing.role === 'owner' && actorRole !== 'owner') {
      throw new AppError(403, 'FORBIDDEN', 'Only an organization owner can modify an owner account.');
    }

    if (input.role === 'owner' && actorRole !== 'owner') {
      throw new AppError(403, 'FORBIDDEN', 'Only an organization owner can promote a user to owner.');
    }

    const willLoseOwnerRole = existing.role === 'owner' && input.role !== undefined && input.role !== 'owner';
    const willLoseActiveStatus =
      existing.role === 'owner' &&
      existing.status === 'active' &&
      input.status !== undefined &&
      input.status !== 'active';

    if (willLoseOwnerRole || willLoseActiveStatus) {
      const [ownerRows] = await conn.query<CountRow[]>(
        `SELECT COUNT(*) AS total
         FROM organization_members
         WHERE organization_id = ? AND role = 'owner' AND status = 'active'`,
        [orgId]
      );
      if (Number(ownerRows[0]?.total ?? 0) <= 1) {
        throw new AppError(
          400,
          'LAST_OWNER_PROTECTED',
          'Cannot demote or suspend the last active owner of the organization.'
        );
      }
    }

    if (targetUserId === actorUserId && input.status && input.status !== 'active') {
      throw new AppError(400, 'SELF_SUSPEND_FORBIDDEN', 'You cannot suspend or deactivate your own account.');
    }

    const userUpdates: string[] = [];
    const userParams: unknown[] = [];

    if (input.fullName !== undefined) {
      userUpdates.push('full_name = ?');
      userParams.push(input.fullName.trim());
    }

    if (input.email !== undefined) {
      const normalizedEmail = input.email.trim().toLowerCase();
      if (normalizedEmail !== existing.email) {
        const [dup] = await conn.query<RowDataPacket[]>(
          'SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1',
          [normalizedEmail, targetUserId]
        );
        if (dup.length > 0) {
          throw new AppError(409, 'EMAIL_EXISTS', 'Another account already uses this email address.');
        }
        userUpdates.push('email = ?');
        userParams.push(normalizedEmail);
      }
    }

    if (input.password !== undefined && input.password !== '') {
      const passwordHash = await hashPassword(input.password);
      userUpdates.push('password_hash = ?');
      userParams.push(passwordHash);
    }

    if (userUpdates.length > 0) {
      userParams.push(targetUserId);
      await conn.query(`UPDATE users SET ${userUpdates.join(', ')} WHERE id = ?`, userParams);
    }

    const memberUpdates: string[] = [];
    const memberParams: unknown[] = [];

    if (input.role !== undefined) {
      memberUpdates.push('role = ?');
      memberParams.push(input.role);
    }

    if (input.status !== undefined) {
      memberUpdates.push('status = ?');
      memberParams.push(input.status);
    }

    if (memberUpdates.length > 0) {
      memberParams.push(orgId, targetUserId);
      await conn.query(
        `UPDATE organization_members SET ${memberUpdates.join(', ')} WHERE organization_id = ? AND user_id = ?`,
        memberParams
      );
    }

    if ((input.status && input.status !== 'active') || (input.password && input.password !== '')) {
      await conn.query(
        'UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND organization_id = ? AND revoked_at IS NULL',
        [targetUserId, orgId]
      );
    }

    const updated = await fetchOrgUserById(conn, orgId, targetUserId);
    if (!updated) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found after update.');
    }
    return updated;
  });
}

export async function deleteOrganizationUser(
  orgId: string,
  actorUserId: string,
  actorRole: OrganizationRole,
  targetUserId: string
): Promise<void> {
  if (targetUserId === actorUserId) {
    throw new AppError(400, 'SELF_DELETE_FORBIDDEN', 'You cannot remove your own account.');
  }

  await withTransaction(async (conn) => {
    const existing = await fetchOrgUserById(conn, orgId, targetUserId);
    if (!existing) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found in this organization.');
    }

    if (existing.role === 'owner' && actorRole !== 'owner') {
      throw new AppError(403, 'FORBIDDEN', 'Only an organization owner can remove another owner.');
    }

    if (existing.role === 'owner' && existing.status === 'active') {
      const [ownerRows] = await conn.query<CountRow[]>(
        `SELECT COUNT(*) AS total
         FROM organization_members
         WHERE organization_id = ? AND role = 'owner' AND status = 'active'`,
        [orgId]
      );
      if (Number(ownerRows[0]?.total ?? 0) <= 1) {
        throw new AppError(400, 'LAST_OWNER_PROTECTED', 'Cannot remove the last active owner of the organization.');
      }
    }

    await conn.query('DELETE FROM refresh_tokens WHERE user_id = ? AND organization_id = ?', [
      targetUserId,
      orgId,
    ]);

    await conn.query('DELETE FROM organization_members WHERE organization_id = ? AND user_id = ?', [
      orgId,
      targetUserId,
    ]);

    const [remainingMemberships] = await conn.query<CountRow[]>(
      'SELECT COUNT(*) AS total FROM organization_members WHERE user_id = ?',
      [targetUserId]
    );

    if (Number(remainingMemberships[0]?.total ?? 0) === 0) {
      await conn.query('DELETE FROM users WHERE id = ?', [targetUserId]);
    }
  });
}
