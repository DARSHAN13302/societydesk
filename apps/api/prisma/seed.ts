import argon2 from 'argon2';
import { prisma } from '../src/db';

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed demo data in production');
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password) throw new Error('Set SEED_ADMIN_PASSWORD first');
  const society = await prisma.society.upsert({
    where: { inviteCode: 'DEMO-INVITE' }, update: {},
    create: { name: 'Demo Heights', inviteCode: 'DEMO-INVITE' },
  });
  await prisma.user.upsert({
    where: { email: 'admin@demo.local' }, update: {},
    create: { email: 'admin@demo.local', name: 'Demo Admin', role: 'ADMIN', status: 'ACTIVE',
              societyId: society.id, passwordHash: await argon2.hash(password) },
  });
}

main().finally(() => prisma.$disconnect());
