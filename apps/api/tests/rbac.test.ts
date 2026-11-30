import request from 'supertest';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import type { Society } from '@prisma/client';
import { buildApp } from '../src/app';
import { prisma } from '../src/db';
import { PASSWORD, resetDb, createUser, loginAs } from './helpers';

const app = buildApp();

describe('role-based access control', () => {
  let society: Society;
  beforeEach(async () => { society = await resetDb(); });
  afterAll(async () => { await prisma.$disconnect(); });

  it('unauthenticated requests are rejected (401)', async () => {
    expect((await request(app).get('/api/v1/users/pending')).status).toBe(401);
  });

  it('TC-RBAC-002: a resident cannot use committee endpoints (403) and the attempt is audited', async () => {
    await createUser(society.id, 'res@x.com', 'RESIDENT');
    const { agent } = await loginAs(app, 'res@x.com');
    expect((await agent.get('/api/v1/users/pending')).status).toBe(403);
    expect(await prisma.auditLog.count({ where: { action: 'access.denied' } })).toBe(1);
  });

  it('committee approves a pending resident, who can then log in', async () => {
    await createUser(society.id, 'sec@x.com', 'COMMITTEE');
    const pending = await createUser(society.id, 'new@x.com', 'RESIDENT', 'PENDING');
    const { agent } = await loginAs(app, 'sec@x.com');
    const list = await agent.get('/api/v1/users/pending');
    expect(list.status).toBe(200);
    expect(list.body.map((u: { email: string }) => u.email)).toEqual(['new@x.com']);
    expect((await agent.post(`/api/v1/users/${pending.id}/approve`)).status).toBe(204);
    expect((await loginAs(app, 'new@x.com')).res.status).toBe(200);
  });

  it('committee cannot see or approve users of another society (404)', async () => {
    const other = await prisma.society.create({ data: { name: 'Other', inviteCode: 'OTHER-INVITE' } });
    const foreign = await createUser(other.id, 'foreign@x.com', 'RESIDENT', 'PENDING');
    await createUser(society.id, 'sec@x.com', 'COMMITTEE');
    const { agent } = await loginAs(app, 'sec@x.com');
    expect((await agent.get('/api/v1/users/pending')).body).toEqual([]);
    expect((await agent.post(`/api/v1/users/${foreign.id}/approve`)).status).toBe(404);
  });

  it('TC-RBAC-003: a registration body cannot choose its own role or status', async () => {
    await request(app).post('/api/v1/auth/register').send({
      email: 'evil@x.com', name: 'Evil', password: PASSWORD, inviteCode: 'TEST-INVITE',
      role: 'ADMIN', status: 'ACTIVE',
    });
    const user = await prisma.user.findUnique({ where: { email: 'evil@x.com' } });
    expect(user?.role).toBe('RESIDENT');
    expect(user?.status).toBe('PENDING');
  });

  it('a foreign Origin header on a state-changing request is refused (403)', async () => {
    const r = await request(app).post('/api/v1/auth/logout').set('Origin', 'https://evil.example');
    expect(r.status).toBe(403);
  });
});
