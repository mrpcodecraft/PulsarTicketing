import crypto from 'node:crypto';
import { PoolConnection } from 'mysql2/promise';
import { RowDataPacket } from 'mysql2';

/**
 * Converts a display name into a URL-safe organization slug.
 */
export function slugify(input: string): string {
  const base = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  return base || 'org';
}

/**
 * Generates a unique organization slug against the organizations table.
 */
export async function generateUniqueOrgSlug(conn: PoolConnection, desiredName: string): Promise<string> {
  const base = slugify(desiredName);

  const [existingRows] = await conn.query<RowDataPacket[]>(
    'SELECT slug FROM organizations WHERE slug = ? LIMIT 1',
    [base]
  );

  if (existingRows.length === 0) {
    return base;
  }

  for (let i = 0; i < 5; i += 1) {
    const suffix = crypto.randomBytes(3).toString('hex');
    const candidate = `${base}-${suffix}`;
    const [rows] = await conn.query<RowDataPacket[]>(
      'SELECT slug FROM organizations WHERE slug = ? LIMIT 1',
      [candidate]
    );
    if (rows.length === 0) {
      return candidate;
    }
  }

  return `${base}-${Date.now().toString(36)}`;
}
