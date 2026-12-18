import { Router } from 'express';
import type { User } from '@prisma/client';
import { prisma } from '../../db';
import { problem } from '../../http';
import { audit } from '../../common/audit';
import { requireAuth, requireRole } from '../../common/auth';

export const usersRouter = Router();
usersRouter.use(requireAuth);

usersRouter.get('/pending', requireRole('COMMITTEE', 'ADMIN'), async (_req, res) => {
  const me = res.locals.user as User;
  const users = await prisma.user.findMany({
    where: { societyId: me.societyId, status: 'PENDING' }, // tenant filter on every query
    select: { id: true, name: true, email: true, createdAt: true },
  });
  res.json(users);
});

usersRouter.post('/:id/approve', requireRole('COMMITTEE', 'ADMIN'), async (req, res) => {
  const me = res.locals.user as User;
  const rawId = req.params.id;
  const targetId = Array.isArray(rawId) ? rawId[0] : rawId;
  if (typeof targetId !== 'string' || targetId.length === 0) {
    return problem(res, 400, 'Invalid user ID');
  }
  const target = await prisma.user.findFirst({ where: { id: targetId, societyId: me.societyId } });
  if (!target) return problem(res, 404, 'Not found'); // 404, not 403: do not reveal other societies
  await prisma.user.update({ where: { id: target.id }, data: { status: 'ACTIVE' } });
  await audit({ societyId: me.societyId, actorId: me.id, action: 'user.approve',
                entity: 'User', entityId: target.id, ip: req.ip });
  res.status(204).end();
});
