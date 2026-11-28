import { createClient } from 'redis';
import { RedisStore } from 'connect-redis';
import { buildApp } from './app';
import { config } from './config';
import { logger } from './logger';

async function main() {
  const client = createClient({ url: config.REDIS_URL });
  client.on('error', (e) => logger.error({ err: e.message }, 'redis error'));
  await client.connect();
  const app = buildApp(new RedisStore({ client, prefix: 'sd:sess:' }));
  app.listen(config.PORT, () => logger.info({ port: config.PORT }, 'API listening'));
}

main().catch((e) => { logger.error({ err: String(e) }, 'fatal'); process.exit(1); });
