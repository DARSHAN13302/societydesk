import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    fileParallelism: false, // tests share one database
    env: {
      NODE_ENV: 'test',
      SESSION_SECRET: 'test-secret-test-secret-test-secret-1234',
      AUTH_RATE_MAX: '1000',
      API_RATE_MAX: '10000',
      DATABASE_URL: process.env.DATABASE_URL ??
        'postgresql://societydesk:societydesk@localhost:5432/societydesk_test',
    },
    coverage: { provider: 'v8', include: ['src/**'] },
  },
});
