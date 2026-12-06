import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { getPool } from '../src/config/database.js';
import { initializeDatabase } from '../src/db/init.js';

interface TestResponse {
  status: number;
  data: any;
  cookie: string | null;
}

function extractCookie(header: string | null): string | null {
  if (!header) return null;
  return header.split(';')[0] ?? null;
}

describe('Multi-tenant Auth, Organization & User CRUD API', () => {
  let server: http.Server;
  let baseUrl = '';

  const runId = Date.now();
  const ownerEmail = `test-owner-${runId}@example.com`;
  const agentEmail = `test-agent-${runId}@example.com`;
  const password = 'Str0ng!Password';
  const createdOrgIds: string[] = [];
  const createdUserIds: string[] = [];

  let ownerAccessToken = '';
  let ownerCookie = '';
  let orgAId = '';
  let orgBId = '';
  let ownerId = '';
  let agentId = '';

  async function api(
    method: string,
    urlPath: string,
    options: { body?: unknown; token?: string; cookie?: string } = {}
  ): Promise<TestResponse> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    if (options.cookie) headers.Cookie = options.cookie;

    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }

    return {
      status: res.status,
      data,
      cookie: extractCookie(res.headers.get('set-cookie')),
    };
  }

  before(async () => {
    await initializeDatabase();
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind ephemeral port');
    }
    baseUrl = `http://127.0.0.1:${addr.port}/api`;
  });

  after(async () => {
    const pool = getPool();
    for (const orgId of createdOrgIds) {
      await pool.query('DELETE FROM organizations WHERE id = ?', [orgId]);
    }
    for (const userId of createdUserIds) {
      await pool.query('DELETE FROM users WHERE id = ?', [userId]);
    }
    await pool.end();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('returns healthy status from /api/health', async () => {
    const res = await api('GET', '/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.status, 'ok');
  });

  it('signs up a user and provisions their initial organization as owner', async () => {
    const res = await api('POST', '/auth/signup', {
      body: {
        fullName: 'Alice Owner',
        email: ownerEmail,
        password,
        organizationName: `Acme Support ${runId}`,
      },
    });

    assert.equal(res.status, 201);
    assert.ok(res.data.accessToken);
    assert.ok(res.cookie);
    assert.equal(res.data.user.role, 'owner');
    assert.equal(res.data.organization.role, 'owner');

    ownerAccessToken = res.data.accessToken;
    ownerCookie = res.cookie!;
    orgAId = res.data.organization.id;
    ownerId = res.data.user.id;
    createdOrgIds.push(orgAId);
    createdUserIds.push(ownerId);
  });

  it('rejects duplicate signup email with 409', async () => {
    const res = await api('POST', '/auth/signup', {
      body: {
        fullName: 'Duplicate User',
        email: ownerEmail,
        password,
        organizationName: `Another Org ${runId}`,
      },
    });
    assert.equal(res.status, 409);
  });

  it('rotates refresh tokens and rejects reuse of old refresh tokens', async () => {
    const refreshed = await api('POST', '/auth/refresh', { cookie: ownerCookie });
    assert.equal(refreshed.status, 200);
    assert.ok(refreshed.data.accessToken);
    assert.ok(refreshed.cookie);

    const oldReused = await api('POST', '/auth/refresh', { cookie: ownerCookie });
    assert.equal(oldReused.status, 401);

    ownerAccessToken = refreshed.data.accessToken;
    ownerCookie = refreshed.cookie!;
  });

  it('logs in with valid credentials and rejects invalid password', async () => {
    const bad = await api('POST', '/auth/login', {
      body: { email: ownerEmail, password: 'Wrong!Password1' },
    });
    assert.equal(bad.status, 401);

    const ok = await api('POST', '/auth/login', {
      body: { email: ownerEmail, password },
    });
    assert.equal(ok.status, 200);
    ownerAccessToken = ok.data.accessToken;
    ownerCookie = ok.cookie!;
  });

  it('creates, lists, updates, and enforces RBAC on tenant users', async () => {
    const created = await api('POST', '/users', {
      token: ownerAccessToken,
      body: {
        fullName: 'Bob Agent',
        email: agentEmail,
        password,
        role: 'agent',
        status: 'active',
      },
    });
    assert.equal(created.status, 201);
    agentId = created.data.user.id;
    createdUserIds.push(agentId);

    const listed = await api('GET', '/users?search=Bob&role=agent', { token: ownerAccessToken });
    assert.equal(listed.status, 200);
    assert.equal(listed.data.items.length, 1);
    assert.equal(listed.data.items[0].id, agentId);

    const updated = await api('PATCH', `/users/${agentId}`, {
      token: ownerAccessToken,
      body: { fullName: 'Bob Senior Agent', role: 'admin' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.user.fullName, 'Bob Senior Agent');
    assert.equal(updated.data.user.role, 'admin');

    // Prevent owner from deleting themselves
    const selfDelete = await api('DELETE', `/users/${ownerId}`, { token: ownerAccessToken });
    assert.equal(selfDelete.status, 400);
  });

  it('creates a second organization, enforces cross-tenant isolation, and switches back', async () => {
    const orgB = await api('POST', '/organizations', {
      token: ownerAccessToken,
      body: { name: `Beta Corp ${runId}` },
    });
    assert.equal(orgB.status, 201);
    orgBId = orgB.data.organization.id;
    createdOrgIds.push(orgBId);
    ownerAccessToken = orgB.data.accessToken;
    ownerCookie = orgB.cookie!;

    const orgBUsers = await api('GET', '/users', { token: ownerAccessToken });
    assert.equal(orgBUsers.status, 200);
    assert.equal(orgBUsers.data.items.length, 1);
    assert.equal(orgBUsers.data.items[0].id, ownerId);

    const crossTenantGet = await api('GET', `/users/${agentId}`, { token: ownerAccessToken });
    assert.equal(crossTenantGet.status, 404);

    const orgUpdated = await api('PATCH', '/organizations/current', {
      token: ownerAccessToken,
      body: { name: `Beta Corp Updated ${runId}` },
    });
    assert.equal(orgUpdated.status, 200);
    assert.equal(orgUpdated.data.organization.name, `Beta Corp Updated ${runId}`);

    const switched = await api('POST', `/organizations/${orgAId}/switch`, { token: ownerAccessToken });
    assert.equal(switched.status, 200);
    assert.equal(switched.data.organization.id, orgAId);
    ownerAccessToken = switched.data.accessToken;
    ownerCookie = switched.cookie!;
  });

  it('deletes a user from the organization and logs out cleanly', async () => {
    const deleted = await api('DELETE', `/users/${agentId}`, { token: ownerAccessToken });
    assert.equal(deleted.status, 204);

    const afterDelete = await api('GET', `/users/${agentId}`, { token: ownerAccessToken });
    assert.equal(afterDelete.status, 404);

    const logoutRes = await api('POST', '/auth/logout', { cookie: ownerCookie });
    assert.equal(logoutRes.status, 204);
  });
});
