import request from 'supertest';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import type { Society } from '@prisma/client';
import { buildApp } from '../src/app';
import { prisma } from '../src/db';
import { PASSWORD, resetDb, createUser, loginAs } from './helpers';

const app = buildApp();
const reg = (body: object) => request(app).post('/api/v1/auth/register').send(body);

describe('authentication', () => {
  let society: Society;
  beforeEach(async () => { society = await resetDb(); });
  afterAll(async () => { await prisma.$disconnect(); });

  it('TC-AUTH-001: registration creates a PENDING user who cannot log in yet', async () => {
    const r = await reg({ email: 'asha@x.com', name: 'Asha', password: PASSWORD, inviteCode: 'TEST-INVITE' });
    expect(r.status).toBe(202);
    const user = await prisma.user.findUnique({ where: { email: 'asha@x.com' } });
    expect(user?.status).toBe('PENDING');
    expect(user?.passwordHash).not.toContain(PASSWORD);
    const { res } = await loginAs(app, 'asha@x.com');
    expect(res.status).toBe(401);
  });

  it('TC-AUTH-002: duplicate email gives the same response and no second account', async () => {
    await createUser(society.id, 'asha@x.com');
    const r = await reg({ email: 'asha@x.com', name: 'Other', password: PASSWORD, inviteCode: 'TEST-INVITE' });
    expect(r.status).toBe(202);
    expect(await prisma.user.count({ where: { email: 'asha@x.com' } })).toBe(1);
  });

  it('rejects weak passwords and ignores unknown invite codes without revealing which', async () => {
    const weak = await reg({ email: 'a@x.com', name: 'A', password: 'short', inviteCode: 'TEST-INVITE' });
    expect(weak.status).toBe(400);
    const bad = await reg({ email: 'b@x.com', name: 'B', password: PASSWORD, inviteCode: 'WRONG-CODE' });
    expect(bad.status).toBe(202);
    expect(await prisma.user.count({ where: { email: 'b@x.com' } })).toBe(0);
  });

  it('TC-AUTH-003: five wrong passwords lock the account, even for the right password', async () => {
    await createUser(society.id, 'ravi@x.com');
    for (let i = 0; i < 5; i++) {
      expect((await loginAs(app, 'ravi@x.com', 'wrong-password-123')).res.status).toBe(401);
    }
    expect((await loginAs(app, 'ravi@x.com')).res.status).toBe(401);
    const user = await prisma.user.findUnique({ where: { email: 'ravi@x.com' } });
    expect(user?.lockedUntil).not.toBeNull();
  });

  it('successful login returns the user, never the password hash, and is audited', async () => {
    await createUser(society.id, 'asha@x.com');
    const { res } = await loginAs(app, 'asha@x.com');
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    expect(await prisma.auditLog.count({ where: { action: 'auth.login' } })).toBe(1);
  });

  it('TC-AUTH-005: logout invalidates the session', async () => {
    await createUser(society.id, 'asha@x.com');
    const { agent } = await loginAs(app, 'asha@x.com');
    expect((await agent.get('/api/v1/auth/me')).status).toBe(200);
    expect((await agent.post('/api/v1/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/v1/auth/me')).status).toBe(401);
  });

  it('concurrent duplicate registrations create exactly one account and never error', async () => {
    const body = { email: 'race@x.com', name: 'Race', password: PASSWORD, inviteCode: 'TEST-INVITE' };
    const [a, b] = await Promise.all([reg(body), reg(body)]);
    expect([a.status, b.status]).toEqual([202, 202]);
    expect(await prisma.user.count({ where: { email: 'race@x.com' } })).toBe(1);
  });

  it('malformed JSON returns 400, not 500', async () => {
    const r = await request(app).post('/api/v1/auth/login')
      .set('Content-Type', 'application/json').send('{bad json');
    expect(r.status).toBe(400);
  });

  it('sets hardened cookie and security headers', async () => {
    await createUser(society.id, 'asha@x.com');
    const { res } = await loginAs(app, 'asha@x.com');
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
