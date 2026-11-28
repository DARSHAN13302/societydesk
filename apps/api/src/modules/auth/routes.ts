import { Router } from 'express';
import { z } from 'zod';
import { problem } from '../../http';
import { requireAuth } from '../../common/auth';
import { authenticate, registerUser } from './service';

const registerSchema = z.object({
  email: z.string().email().max(254),
  name: z.string().trim().min(1).max(100),
  password: z.string().min(12).max(128),
  inviteCode: z.string().min(4).max(64),
}); // unknown keys such as role or status are stripped by zod
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1).max(128) });

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return problem(res, 400, 'Invalid input',
      parsed.error.issues.map((i) => i.path.join('.') + ': ' + i.message).join('; '));
  }
  await registerUser(parsed.data, req.ip);
  res.status(202).json({ message: 'If the details are valid, your registration awaits committee approval.' });
});

authRouter.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return problem(res, 400, 'Invalid input');
  const user = await authenticate(parsed.data.email, parsed.data.password, req.ip);
  if (!user) return problem(res, 401, 'Invalid credentials');
  req.session.regenerate((err) => { // new session id on login prevents session fixation
    if (err) return problem(res, 500, 'Session error');
    req.session.userId = user.id;
    req.session.save(() => res.json({ id: user.id, name: user.name, role: user.role }));
  });
});

authRouter.post('/logout', (req, res) => {
  req.session.destroy(() => { res.clearCookie('sd.sid'); res.status(204).end(); });
});

authRouter.get('/me', requireAuth, (_req, res) => {
  const u = res.locals.user;
  res.json({ id: u.id, name: u.name, email: u.email, role: u.role });
});
