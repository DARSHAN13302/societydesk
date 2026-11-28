import argon2 from 'argon2';
import request from 'supertest';
import type { Express } from 'express';
import { Role, UserStatus } from '@prisma/client';
import { prisma } from '../src/db';

export const PASSWORD = 'CorrectHorse!42';

export async function resetDb() {
  await prisma.auditLog.deleteMany();
  await prisma.user.deleteMany();
  await prisma.flat.deleteMany();
  await prisma.society.deleteMany();
  return prisma.society.create({ data: { name: 'Test Society', inviteCode: 'TEST-INVITE' } });
}

export async function createUser(
  societyId: string, email: string, role: Role = 'RESIDENT', status: UserStatus = 'ACTIVE',
) {
  return prisma.user.create({
    data: { societyId, email, name: email.split('@')[0], role, status,
            passwordHash: await argon2.hash(PASSWORD) },
  });
}

export async function loginAs(app: Express, email: string, password = PASSWORD) {
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/login').send({ email, password });
  return { agent, res };
}
