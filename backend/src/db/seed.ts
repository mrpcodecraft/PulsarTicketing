import crypto from 'node:crypto';
import { RowDataPacket } from 'mysql2';
import { withTransaction } from '../config/database.js';
import { hashPassword } from '../utils/crypto.js';
import { initializeDatabase } from './init.js';

async function seed() {
  await initializeDatabase();

  const orgSlug = 'acme-support';
  const orgName = 'Acme Support';
  const demoPasswordHash = await hashPassword('Demo@1234!');

  const seedUsers = [
    { email: 'owner@acme.test', fullName: 'Alex Rivera', role: 'owner', status: 'active' },
    { email: 'admin@acme.test', fullName: 'Jordan Chen', role: 'admin', status: 'active' },
    { email: 'agent@acme.test', fullName: 'Sam Patel', role: 'agent', status: 'active' },
    { email: 'member@acme.test', fullName: 'Taylor Brooks', role: 'member', status: 'invited' },
  ] as const;

  await withTransaction(async (conn) => {
    const [existingOrgs] = await conn.query<RowDataPacket[]>(
      'SELECT id FROM organizations WHERE slug = ? LIMIT 1',
      [orgSlug]
    );

    let orgId: string;
    if (existingOrgs.length > 0) {
      orgId = String(existingOrgs[0].id);
    } else {
      orgId = crypto.randomUUID();
      await conn.query(
        `INSERT INTO organizations (id, name, slug, plan, status)
         VALUES (?, ?, ?, 'pro', 'active')`,
        [orgId, orgName, orgSlug]
      );
    }

    for (const u of seedUsers) {
      const [existingUsers] = await conn.query<RowDataPacket[]>(
        'SELECT id FROM users WHERE email = ? LIMIT 1',
        [u.email]
      );

      let userId: string;
      if (existingUsers.length > 0) {
        userId = String(existingUsers[0].id);
      } else {
        userId = crypto.randomUUID();
        await conn.query(
          `INSERT INTO users (id, email, password_hash, full_name, is_active)
           VALUES (?, ?, ?, ?, TRUE)`,
          [userId, u.email, demoPasswordHash, u.fullName]
        );
      }

      const [existingMembers] = await conn.query<RowDataPacket[]>(
        'SELECT id FROM organization_members WHERE organization_id = ? AND user_id = ? LIMIT 1',
        [orgId, userId]
      );

      if (existingMembers.length === 0) {
        await conn.query(
          `INSERT INTO organization_members (id, organization_id, user_id, role, status)
           VALUES (?, ?, ?, ?, ?)`,
          [crypto.randomUUID(), orgId, userId, u.role, u.status]
        );
      }
    }
  });

  console.log('Seeded demo organization (acme-support) and users (owner@acme.test / Demo@1234!).');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Database seed failed:', err);
  process.exit(1);
});
