import { prisma } from '../db';

export async function audit(entry: {
  societyId?: string | null; actorId?: string | null; action: string;
  entity?: string; entityId?: string; ip?: string;
}) {
  await prisma.auditLog.create({ data: entry });
}
