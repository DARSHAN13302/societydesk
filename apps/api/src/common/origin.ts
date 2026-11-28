import type { NextFunction, Request, Response } from 'express';
import { config } from '../config';
import { problem } from '../http';

const allowed = config.ALLOWED_ORIGINS.split(',').map((o) => o.trim());

// Defence in depth with SameSite=Strict cookies; a CSRF token is added in v0.2
export function originCheck(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin && !allowed.includes(origin)) return problem(res, 403, 'Origin not allowed');
  next();
}
