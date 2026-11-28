import type { NextFunction, Request, Response } from 'express';
import type { Role, User } from '@prisma/client';
import { prisma } from '../db';
import { problem } from '../http';
import { audit } from './audit';

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const id = req.session.userId;
  if (!id) return problem(res, 401, 'Authentication required');
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user || user.status !== 'ACTIVE') {
    req.session.destroy(() => problem(res, 401, 'Authentication required'));
    return;
  }
  res.locals.user = user; // always fresh from the database, never trusted from the client
  next();
}

export function requireRole(...roles: Role[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const user = res.locals.user as User | undefined;
    if (!user || !roles.includes(user.role)) {
      await audit({ societyId: user?.societyId, actorId: user?.id, action: 'access.denied',
                    entity: req.method + ' ' + req.baseUrl + req.path, ip: req.ip });
      return problem(res, 403, 'Forbidden');
    }
    next();
  };
}
