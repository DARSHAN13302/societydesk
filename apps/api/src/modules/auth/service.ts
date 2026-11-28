import argon2 from 'argon2';
import { Prisma } from '@prisma/client';
import { prisma } from '../../db';
import { audit } from '../../common/audit';

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
let dummyHash: string | undefined;
const getDummy = async () => (dummyHash ??= await argon2.hash('not-a-real-password'));

export async function registerUser(
  input: { email: string; name: string; password: string; inviteCode: string }, ip?: string,
) {
  const email = input.email.toLowerCase();
  // Always hash first so every outcome takes similar time (no account-enumeration timing signal)
  const passwordHash = await argon2.hash(input.password); // Argon2id by default
  const society = await prisma.society.findUnique({ where: { inviteCode: input.inviteCode } });
  if (!society) {
    await audit({ action: 'auth.register.rejected', ip }); // same outward response either way
    return;
  }
  try {
    const user = await prisma.user.create({
      data: { email, name: input.name, societyId: society.id, passwordHash },
    });
    await audit({ societyId: society.id, actorId: user.id, action: 'auth.register',
                  entity: 'User', entityId: user.id, ip });
  } catch (e) {
    // unique(email) violated, including two simultaneous registrations: not an error for the caller
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      await audit({ societyId: society.id, action: 'auth.register.rejected', ip });
      return;
    }
    throw e;
  }
}

export async function authenticate(emailRaw: string, password: string, ip?: string) {
  const user = await prisma.user.findUnique({ where: { email: emailRaw.toLowerCase() } });
  if (!user) {
    await argon2.verify(await getDummy(), password); // keep timing similar for unknown emails
    await audit({ action: 'auth.login.failed', ip });
    return null;
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await audit({ societyId: user.societyId, actorId: user.id, action: 'auth.login.locked', ip });
    return null;
  }
  const ok = await argon2.verify(user.passwordHash, password);
  if (!ok) {
    const fails = user.failedLogins + 1;
    await prisma.user.update({ where: { id: user.id }, data: {
      failedLogins: fails, lockedUntil: fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MS) : null } });
    await audit({ societyId: user.societyId, actorId: user.id, action: 'auth.login.failed', ip });
    return null;
  }
  if (user.status !== 'ACTIVE') {
    await audit({ societyId: user.societyId, actorId: user.id, action: 'auth.login.inactive', ip });
    return null;
  }
  await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  await audit({ societyId: user.societyId, actorId: user.id, action: 'auth.login', ip });
  return user;
}
