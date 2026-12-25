import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    setupFiles: ['./tests/setup.js'],
    // The first run downloads a MongoDB binary.
    hookTimeout: 180_000,
    testTimeout: 15_000,
    env: {
      NODE_ENV: 'test',
      // One cache folder, whether the tests are started from here or from the repository root.
      MONGOMS_DOWNLOAD_DIR: fileURLToPath(
        new URL('./node_modules/.cache/mongodb-memory-server', import.meta.url),
      ),
      MONGODB_URI: 'mongodb://unused-in-tests',
      MONGODB_DB_NAME: 'applytrail-test',
      JWT_ACCESS_SECRET: 'test-access-secret',
      JWT_REFRESH_SECRET: 'test-refresh-secret',
      CLIENT_ORIGIN: 'http://localhost:5174',
    },
  },
});
