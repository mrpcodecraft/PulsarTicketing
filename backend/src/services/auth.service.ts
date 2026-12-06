import crypto from 'node:crypto';
import { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { getPool, withTransaction } from '../config/database.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  MemberStatus,
  OrganizationPlan,
  OrganizationRole,
  OrganizationStatus,
  OrganizationSummary,
  UserSummary,
} from '../types/index.js';
import {
  hashPassword,
  sha256,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken,
} from '../utils/crypto.js';
import { generateUniqueOrgSlug, slugify } from '../utils/slug.js';

interface UserRow extends RowDataPacket {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  is_active: number;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface OrgMembershipRow extends RowDataPacket {
  id: string;
  name: string;
  slug: string;
  plan: OrganizationPlan;
  status: OrganizationStatus;
  role: OrganizationRole;
  memberStatus: MemberStatus;
  createdAt: Date;
  updatedAt: Date;
}

interface RefreshTokenRow extends RowDataPacket {
  id: string;
  user_id: string;
  organization_id: string;
  expires_at: Date;
  revoked_at: Date | null;
}

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  user: UserSummary;
  organization: OrganizationSummary;
  organizations: OrganizationSummary[];
}

export async function getUserOrganizations(
  userId: string,
  connOrPool?: PoolConnection
): Promise<OrganizationSummary[]> {
  const executor = connOrPool ?? getPool();
  const [rows] = await executor.query<OrgMembershipRow[]>(
    `SELECT
      o.id,
      o.name,
      o.slug,
      o.plan,
      o.status,
      om.role,
      om.status AS memberStatus,
      o.created_at AS createdAt,
      o.updated_at AS updatedAt
    FROM organization_members om
    INNER JOIN organizations o ON o.id = om.organization_id
    WHERE om.user_id = ? AND om.status = 'active' AND o.status = 'active'
    ORDER BY om.created_at ASC`,
    [userId]
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    plan: row.plan,
    status: row.status,
    role: row.role,
    memberStatus: row.memberStatus,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
  }));
}

export async function issueSessionTokens(
  connOrPool: PoolConnection | ReturnType<typeof getPool>,
  userInfo: {
    id: string;
    email: string;
    fullName: string;
    lastLoginAt?: string | null;
    createdAt?: string;
    updatedAt?: string;
  },
  activeOrg: OrganizationSummary,
  organizations: OrganizationSummary[]
): Promise<AuthSessionResult> {
  const tokenId = crypto.randomUUID();
  const accessToken = signAccessToken(userInfo.id, activeOrg.id, activeOrg.role);
  const refreshToken = signRefreshToken(userInfo.id, activeOrg.id, tokenId);
  const tokenHash = sha256(refreshToken);
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

  await connOrPool.query(
    `INSERT INTO refresh_tokens (id, user_id, organization_id, token_hash, expires_at)
     VALUES (?, ?, ?, ?, ?)`,
    [tokenId, userInfo.id, activeOrg.id, tokenHash, expiresAt]
  );

  const nowIso = new Date().toISOString();
  const user: UserSummary = {
    id: userInfo.id,
    email: userInfo.email,
    fullName: userInfo.fullName,
    isActive: true,
    role: activeOrg.role,
    status: activeOrg.memberStatus,
    lastLoginAt: userInfo.lastLoginAt ?? nowIso,
    createdAt: userInfo.createdAt ?? nowIso,
    updatedAt: userInfo.updatedAt ?? nowIso,
  };

  return {
    accessToken,
    refreshToken,
    user,
    organization: activeOrg,
    organizations,
  };
}

export async function signup(input: {
  fullName: string;
  email: string;
  password: string;
  organizationName: string;
  organizationSlug?: string;
}): Promise<AuthSessionResult> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);

  return withTransaction(async (conn) => {
    const [existingUsers] = await conn.query<RowDataPacket[]>(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [normalizedEmail]
    );
    if (existingUsers.length > 0) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }

    let slug: string;
    if (input.organizationSlug && input.organizationSlug.trim()) {
      const candidate = slugify(input.organizationSlug.trim());
      if (!candidate) {
        throw new AppError(400, 'INVALID_SLUG', 'Organization slug cannot be empty.');
      }
      const [existingOrg] = await conn.query<RowDataPacket[]>(
        'SELECT id FROM organizations WHERE slug = ? LIMIT 1',
        [candidate]
      );
      if (existingOrg.length > 0) {
        throw new AppError(409, 'SLUG_EXISTS', 'An organization with this slug already exists.');
      }
      slug = candidate;
    } else {
      slug = await generateUniqueOrgSlug(conn, input.organizationName);
    }

    const userId = crypto.randomUUID();
    const orgId = crypto.randomUUID();
    const membershipId = crypto.randomUUID();
    const now = new Date();
    const trimmedName = input.fullName.trim();

    await conn.query(
      `INSERT INTO users (id, email, password_hash, full_name, is_active, last_login_at)
       VALUES (?, ?, ?, ?, TRUE, ?)`,
      [userId, normalizedEmail, passwordHash, trimmedName, now]
    );

    await conn.query(
      `INSERT INTO organizations (id, name, slug, plan, status)
       VALUES (?, ?, ?, 'free', 'active')`,
      [orgId, input.organizationName.trim(), slug]
    );

    await conn.query(
      `INSERT INTO organization_members (id, organization_id, user_id, role, status)
       VALUES (?, ?, ?, 'owner', 'active')`,
      [membershipId, orgId, userId]
    );

    const organizations = await getUserOrganizations(userId, conn);
    const activeOrg = organizations[0];

    return issueSessionTokens(
      conn,
      {
        id: userId,
        email: normalizedEmail,
        fullName: trimmedName,
        lastLoginAt: now.toISOString(),
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
      activeOrg,
      organizations
    );
  });
}

export async function login(input: {
  email: string;
  password: string;
  organizationSlug?: string;
}): Promise<AuthSessionResult> {
  const pool = getPool();
  const normalizedEmail = input.email.trim().toLowerCase();

  const [userRows] = await pool.query<UserRow[]>(
    `SELECT id, email, password_hash, full_name, is_active, last_login_at, created_at, updated_at
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [normalizedEmail]
  );

  if (userRows.length === 0) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const userRow = userRows[0];
  const validPassword = await verifyPassword(input.password, userRow.password_hash);
  if (!validPassword) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  if (!userRow.is_active) {
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'Your user account is disabled.');
  }

  const organizations = await getUserOrganizations(userRow.id);
  if (organizations.length === 0) {
    throw new AppError(403, 'NO_ACTIVE_ORGANIZATION', 'No active organization membership found for this account.');
  }

  let selectedOrg = organizations[0];
  if (input.organizationSlug && input.organizationSlug.trim()) {
    const requestedSlug = input.organizationSlug.trim().toLowerCase();
    const match = organizations.find((o) => o.slug.toLowerCase() === requestedSlug);
    if (!match) {
      throw new AppError(
        403,
        'ORGANIZATION_ACCESS_DENIED',
        `You do not have active access to organization "${requestedSlug}".`
      );
    }
    selectedOrg = match;
  }

  const now = new Date();
  await pool.query('UPDATE users SET last_login_at = ? WHERE id = ?', [now, userRow.id]);

  return issueSessionTokens(
    pool,
    {
      id: userRow.id,
      email: userRow.email,
      fullName: userRow.full_name,
      lastLoginAt: now.toISOString(),
      createdAt: new Date(userRow.created_at).toISOString(),
      updatedAt: new Date(userRow.updated_at).toISOString(),
    },
    selectedOrg,
    organizations
  );
}

export async function refreshSession(rawRefreshToken: string): Promise<AuthSessionResult> {
  if (!rawRefreshToken) {
    throw new AppError(401, 'MISSING_REFRESH_TOKEN', 'Refresh token is missing.');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired.');
  }

  const tokenHash = sha256(rawRefreshToken);

  return withTransaction(async (conn) => {
    const [tokenRows] = await conn.query<RefreshTokenRow[]>(
      `SELECT id, user_id, organization_id, expires_at, revoked_at
       FROM refresh_tokens
       WHERE token_hash = ?
       LIMIT 1`,
      [tokenHash]
    );

    if (tokenRows.length === 0) {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token was not recognized.');
    }

    const tokenRow = tokenRows[0];
    if (tokenRow.revoked_at !== null || new Date(tokenRow.expires_at).getTime() <= Date.now()) {
      throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh token has expired or been revoked.');
    }

    await conn.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = ?', [tokenRow.id]);

    const [userRows] = await conn.query<UserRow[]>(
      `SELECT id, email, password_hash, full_name, is_active, last_login_at, created_at, updated_at
       FROM users WHERE id = ? LIMIT 1`,
      [decoded.sub]
    );

    if (userRows.length === 0 || !userRows[0].is_active) {
      throw new AppError(403, 'ACCOUNT_INACTIVE', 'User account is inactive or no longer exists.');
    }

    const userRow = userRows[0];
    const organizations = await getUserOrganizations(userRow.id, conn);
    const activeOrg = organizations.find((o) => o.id === decoded.orgId);

    if (!activeOrg) {
      throw new AppError(403, 'MEMBERSHIP_REVOKED', 'Organization access has been revoked.');
    }

    return issueSessionTokens(
      conn,
      {
        id: userRow.id,
        email: userRow.email,
        fullName: userRow.full_name,
        lastLoginAt: userRow.last_login_at ? new Date(userRow.last_login_at).toISOString() : null,
        createdAt: new Date(userRow.created_at).toISOString(),
        updatedAt: new Date(userRow.updated_at).toISOString(),
      },
      activeOrg,
      organizations
    );
  });
}

export async function logout(rawRefreshToken: string | undefined): Promise<void> {
  if (!rawRefreshToken) return;
  const pool = getPool();
  const tokenHash = sha256(rawRefreshToken);
  await pool.query(
    'UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = ? AND revoked_at IS NULL',
    [tokenHash]
  );
}

export async function getCurrentProfile(userId: string, orgId: string): Promise<{
  user: UserSummary;
  organization: OrganizationSummary;
  organizations: OrganizationSummary[];
}> {
  const pool = getPool();
  const [userRows] = await pool.query<UserRow[]>(
    `SELECT id, email, password_hash, full_name, is_active, last_login_at, created_at, updated_at
     FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );

  if (userRows.length === 0) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }

  const userRow = userRows[0];
  const organizations = await getUserOrganizations(userId);
  const organization = organizations.find((o) => o.id === orgId);

  if (!organization) {
    throw new AppError(403, 'MEMBERSHIP_NOT_FOUND', 'Active organization membership not found.');
  }

  return {
    user: {
      id: userRow.id,
      email: userRow.email,
      fullName: userRow.full_name,
      isActive: Boolean(userRow.is_active),
      role: organization.role,
      status: organization.memberStatus,
      lastLoginAt: userRow.last_login_at ? new Date(userRow.last_login_at).toISOString() : null,
      createdAt: new Date(userRow.created_at).toISOString(),
      updatedAt: new Date(userRow.updated_at).toISOString(),
    },
    organization,
    organizations,
  };
}
