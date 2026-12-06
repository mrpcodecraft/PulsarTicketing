import { NextFunction, Request, Response } from 'express';
import { RowDataPacket } from 'mysql2';
import { getPool } from '../config/database.js';
import { OrganizationRole } from '../types/index.js';
import { verifyAccessToken } from '../utils/crypto.js';
import { AppError } from './errorHandler.js';

interface MembershipRow extends RowDataPacket {
  userId: string;
  email: string;
  fullName: string;
  isActive: number;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  organizationStatus: string;
  role: OrganizationRole;
  memberStatus: string;
}

/**
 * Verifies the Bearer access token and validates active user + tenant membership in MySQL.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError(401, 'INVALID_TOKEN', 'Access token is invalid or expired');
    }

    const pool = getPool();
    const [rows] = await pool.query<MembershipRow[]>(
      `SELECT
        u.id AS userId,
        u.email AS email,
        u.full_name AS fullName,
        u.is_active AS isActive,
        o.id AS organizationId,
        o.name AS organizationName,
        o.slug AS organizationSlug,
        o.status AS organizationStatus,
        om.role AS role,
        om.status AS memberStatus
      FROM users u
      INNER JOIN organization_members om ON om.user_id = u.id
      INNER JOIN organizations o ON o.id = om.organization_id
      WHERE u.id = ? AND o.id = ?
      LIMIT 1`,
      [payload.sub, payload.orgId]
    );

    const record = rows[0];
    if (!record) {
      throw new AppError(401, 'MEMBERSHIP_NOT_FOUND', 'Tenant membership no longer exists');
    }

    if (!record.isActive || record.memberStatus !== 'active') {
      throw new AppError(403, 'ACCOUNT_INACTIVE', 'Your user account or organization membership is inactive');
    }

    if (record.organizationStatus !== 'active') {
      throw new AppError(403, 'ORGANIZATION_SUSPENDED', 'This organization is currently suspended');
    }

    req.auth = {
      userId: record.userId,
      email: record.email,
      fullName: record.fullName,
      organizationId: record.organizationId,
      organizationName: record.organizationName,
      organizationSlug: record.organizationSlug,
      role: record.role,
    };

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Restricts route access to specific roles within the active organization.
 */
export function requireRole(...allowedRoles: OrganizationRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action'));
      return;
    }

    next();
  };
}
