// One-time production bootstrap: creates the first society and an admin account.
// Run from your own computer with the production DATABASE_URL set temporarily.
// Required env: ALLOW_BOOTSTRAP=yes, SOCIETY_NAME, INVITE_CODE (16+ random characters),
//               ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD (12+ characters).
import argon2 from 'argon2';
import { prisma } from '../src/db';

async function main() {
  const need = (k: string) => {
    const v = process.env[k];
    if (!v) throw new Error(`Missing ${k}`);
    return v;
  };
  if (process.env.ALLOW_BOOTSTRAP !== 'yes') throw new Error('Set ALLOW_BOOTSTRAP=yes to confirm');
  const inviteCode = need('INVITE_CODE');
  const password = need('ADMIN_PASSWORD');
  if (inviteCode.length < 16) throw new Error('INVITE_CODE must be at least 16 characters');
  if (password.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters');
  if ((await prisma.society.count()) > 0) throw new Error('A society already exists; refusing to continue');

  const society = await prisma.society.create({ data: { name: need('SOCIETY_NAME'), inviteCode } });
  await prisma.user.create({
    data: { email: need('ADMIN_EMAIL').toLowerCase(), name: need('ADMIN_NAME'), role: 'ADMIN',
            status: 'ACTIVE', societyId: society.id, passwordHash: await argon2.hash(password) },
  });
  console.log('Bootstrap complete. Remove the secrets from your shell history and environment.');
}

main().catch((e) => { console.error(e.message); process.exit(1); }).finally(() => prisma.$disconnect());
