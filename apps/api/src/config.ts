import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:3001'),
  AUTH_RATE_MAX: z.coerce.number().default(50), // per IP per 15 min; shared Wi-Fi/NAT means many residents share one IP
  API_RATE_MAX: z.coerce.number().default(600), // per IP per 15 min for all /api routes
});

export const config = schema.parse(process.env); // fails fast on bad configuration
