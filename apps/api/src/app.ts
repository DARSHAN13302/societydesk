import express from 'express';
import helmet from 'helmet';
import session from 'express-session';
import rateLimit from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
import { config } from './config';
import { prisma } from './db';
import { problem } from './http';
import { originCheck } from './common/origin';
import { logger } from './logger';
import { authRouter } from './modules/auth/routes';
import { usersRouter } from './modules/users/routes';

export function buildApp(store?: session.Store) {
  if (config.NODE_ENV === 'production' && !store) {
    throw new Error('A persistent session store (Redis) is required in production');
  }
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.locals.requestId = randomUUID();
    res.setHeader('X-Request-Id', res.locals.requestId);
    next();
  });
  app.use(helmet());
  app.use(express.json({ limit: '100kb' }));
  app.use(session({
    name: 'sd.sid', secret: config.SESSION_SECRET, store, resave: false, saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'strict', secure: config.NODE_ENV === 'production',
              maxAge: 8 * 60 * 60 * 1000 },
  }));
  app.use(originCheck);

  app.get('/health', (_req, res) => { res.json({ status: 'ok' }); });
  app.get('/ready', async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ready' });
  });

  const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: config.API_RATE_MAX,
                                 standardHeaders: true, legacyHeaders: false });
  app.use('/api', apiLimiter);

  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: config.AUTH_RATE_MAX,
                                  standardHeaders: true, legacyHeaders: false });
  app.use('/api/v1/auth', authLimiter, authRouter);
  app.use('/api/v1/users', usersRouter);

  app.use((_req, res) => problem(res, 404, 'Not found'));
  app.use((err: Error & { status?: number; statusCode?: number }, _req: express.Request,
           res: express.Response, _next: express.NextFunction) => {
    // Keep the four-argument Express error-handler signature; the final parameter
    // is intentionally unused because this handler sends the terminal response.
    void _next;
    const status = err.status ?? err.statusCode ?? 500;
    if (status >= 400 && status < 500) { // e.g. malformed JSON or oversized body: client error, not 500
      return problem(res, status, status === 413 ? 'Payload too large' : 'Bad request');
    }
    logger.error({ requestId: res.locals.requestId, err: err.message }, 'unhandled error');
    problem(res, 500, 'Internal server error');
  });
  return app;
}
