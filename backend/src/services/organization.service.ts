import crypto from 'node:crypto';
import { RowDataPacket } from 'mysql2';
import { getPool, withTransaction } from '../config/database.js';
import { AppError } from '../middleware/errorHandler.js';
import { AuthContext, OrganizationSummary } from '../types/index.js';
import { generateUniqueOrgSlug, slugify } from '../utils/slug.js';
import { AuthSessionResult, getUserOrganizations, issueSessionTokens } from './auth.service.js';

interface OrgStatsRow extends RowDataPacket {
  totalMembers: number;
  activeMembers: number;
  invitedMembers: number;
  suspendedMembers: number;
}

export async function getCurrentOrganizationDetails(auth: AuthContext): Promise<{
  organization: OrganizationSummary;
  stats: {
    totalMembers: number;
    activeMembers: number;
    invitedMembers: number;
    suspendedMembers: number;
  };
}> {
  const organizations = await getUserOrganizations(auth.userId);
  const current = organizations.find((o) => o.id === auth.organizationId);
  if (!current) {
    throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
  }

  const pool = getPool();
  const [rows] = await pool.query<OrgStatsRow[]>(
    `SELECT
      COUNT(*) AS totalMembers,
      COALESCE(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END), 0) AS activeMembers,
      COALESCE(SUM(CASE WHEN status = 'invited' THEN 1 ELSE 0 END), 0) AS invitedMembers,
      COALESCE(SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END), 0) AS suspendedMembers
     FROM organization_members
     WHERE organization_id = ?`,
    [auth.organizationId]
  );

  const statsRow = rows[0];
  return {
    organization: current,
    stats: {
      totalMembers: Number(statsRow?.totalMembers ?? 0),
      activeMembers: Number(statsRow?.activeMembers ?? 0),
      invitedMembers: Number(statsRow?.invitedMembers ?? 0),
      suspendedMembers: Number(statsRow?.suspendedMembers ?? 0),
    },
  };
}

export async function createOrganizationForUser(
  auth: AuthContext,
  input: { name: string; slug?: string }
): Promise<AuthSessionResult> {
  const trimmedName = input.name.trim();

  return withTransaction(async (conn) => {
    let finalSlug: string;
    if (input.slug && input.slug.trim()) {
      const candidateSlug = slugify(input.slug.trim());
      const [existing] = await conn.query<RowDataPacket[]>(
        'SELECT id FROM organizations WHERE slug = ? LIMIT 1',
        [candidateSlug]
      );
      if (existing.length > 0) {
        throw new AppError(409, 'SLUG_EXISTS', 'An organization with this slug already exists');
      }
      finalSlug = candidateSlug;
    } else {
      finalSlug = await generateUniqueOrgSlug(conn, trimmedName);
    }

    const orgId = crypto.randomUUID();
    const memberId = crypto.randomUUID();

    await conn.query(
      `INSERT INTO organizations (id, name, slug, plan, status)
       VALUES (?, ?, ?, 'free', 'active')`,
      [orgId, trimmedName, finalSlug]
    );

    await conn.query(
      `INSERT INTO organization_members (id, organization_id, user_id, role, status)
       VALUES (?, ?, ?, 'owner', 'active')`,
      [memberId, orgId, auth.userId]
    );

    const organizations = await getUserOrganizations(auth.userId, conn);
    const activeOrg = organizations.find((o) => o.id === orgId);
    if (!activeOrg) {
      throw new AppError(500, 'ORG_CREATE_FAILED', 'Failed to load created organization');
    }

    return issueSessionTokens(
      conn,
      { id: auth.userId, email: auth.email, fullName: auth.fullName },
      activeOrg,
      organizations
    );
  });
}

export async function updateCurrentOrganization(
  auth: AuthContext,
  input: { name?: string; slug?: string }
): Promise<OrganizationSummary> {
  return withTransaction(async (conn) => {
    const updates: string[] = [];
    const params: unknown[] = [];

    if (input.name !== undefined) {
      updates.push('name = ?');
      params.push(input.name.trim());
    }

    if (input.slug !== undefined) {
      const normalizedSlug = slugify(input.slug.trim());
      if (!normalizedSlug) {
        throw new AppError(400, 'INVALID_SLUG', 'Organization slug cannot be empty');
      }

      const [existing] = await conn.query<RowDataPacket[]>(
        'SELECT id FROM organizations WHERE slug = ? AND id <> ? LIMIT 1',
        [normalizedSlug, auth.organizationId]
      );
      if (existing.length > 0) {
        throw new AppError(409, 'SLUG_EXISTS', 'Another organization is already using this slug');
      }

      updates.push('slug = ?');
      params.push(normalizedSlug);
    }

    if (updates.length > 0) {
      params.push(auth.organizationId);
      await conn.query(`UPDATE organizations SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    const organizations = await getUserOrganizations(auth.userId, conn);
    const updated = organizations.find((o) => o.id === auth.organizationId);
    if (!updated) {
      throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
    }

    return updated;
  });
}

export async function switchOrganization(
  auth: AuthContext,
  targetOrganizationId: string
): Promise<AuthSessionResult> {
  return withTransaction(async (conn) => {
    const organizations = await getUserOrganizations(auth.userId, conn);
    const targetOrg = organizations.find((o) => o.id === targetOrganizationId);
    if (!targetOrg) {
      throw new AppError(
        403,
        'ORGANIZATION_ACCESS_DENIED',
        'You do not have active access to that organization'
      );
    }

    return issueSessionTokens(
      conn,
      { id: auth.userId, email: auth.email, fullName: auth.fullName },
      targetOrg,
      organizations
    );
  });
}
