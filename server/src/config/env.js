// The only file that reads process.env. Everything else imports the validated `env` object.
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { logger } from '../utils/logger.js';

const MIN_SECRET_LENGTH = 32;

const duration = z
  .string()
  .regex(/^\d+[smhd]$/, 'must be a number followed by s, m, h or d, for example 15m');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(8000),
    MONGODB_URI: z.string().min(1),
    MONGODB_DB_NAME: z.string().min(1),
    JWT_ACCESS_SECRET: z.string().min(1),
    JWT_REFRESH_SECRET: z.string().min(1),
    ACCESS_TOKEN_TTL: duration.default('15m'),
    REFRESH_TOKEN_TTL: duration.default('7d'),
    // "true" only when the client and the API are deployed on different sites.
    CROSS_SITE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    CLIENT_ORIGIN: z.url().transform((value) => new URL(value).origin),
  })
  .superRefine((values, context) => {
    if (values.NODE_ENV === 'test') return;
    for (const name of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
      if (values[name].length < MIN_SECRET_LENGTH) {
        context.addIssue({
          code: 'custom',
          path: [name],
          message: `must be at least ${MIN_SECRET_LENGTH} characters`,
        });
      }
    }
  });

/**
 * @param {Record<string, string | undefined>} source
 * @returns {{ env: object, problems: null } | { env: null, problems: string[] }}
 */
export function parseEnv(source) {
  // Render supplies the site's own address, which is also the client's when one service serves both.
  const result = envSchema.safeParse({
    ...source,
    CLIENT_ORIGIN: source.CLIENT_ORIGIN || source.RENDER_EXTERNAL_URL,
  });
  if (result.success) return { env: Object.freeze(result.data), problems: null };

  const problems = result.error.issues.map((issue) => {
    const name = issue.path.join('.');
    return source[name] === undefined ? `${name} is missing` : `${name}: ${issue.message}`;
  });
  return { env: null, problems };
}

function loadEnvFile() {
  try {
    // Built into Node, so no dotenv package. Variables already set in the shell win.
    process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
  } catch (error) {
    // No .env file is normal in production and CI.
    if (error.code !== 'ENOENT') throw error;
  }
}

loadEnvFile();
const parsed = parseEnv(process.env);

if (parsed.problems) {
  logger.error(`Cannot start. Fix these environment variables:\n  ${parsed.problems.join('\n  ')}`);
  process.exit(1);
}

export const env = parsed.env;
