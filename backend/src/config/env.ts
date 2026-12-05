import { z } from 'zod'
import { loadEnvironment } from './load-env.js'

const dailyAiLimit = z.union([
  z.coerce.number().int().positive(),
  z.literal('unlimited').transform(() => null),
])

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(7000),
  FRONTEND_URL: z.url({ protocol: /^https?$/ }).default('http://localhost:5173'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  AWS_ENDPOINT_URL_S3: z.url({ protocol: /^https$/ }),
  AWS_REGION: z.string().min(1),
  AWS_ACCESS_KEY_ID: z.string().min(1),
  AWS_SECRET_ACCESS_KEY: z.string().min(1),
  AWS_SESSION_TOKEN: z.string().min(1).optional(),
  NEON_STORAGE_BUCKET: z.string().min(1).default('uploads'),
  CLERK_PUBLISHABLE_KEY: z.string().min(1).optional(),
  CLERK_SECRET_KEY: z.string().min(1).optional(),
  CLERK_WEBHOOK_SIGNING_SECRET: z.string().min(1).optional(),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().regex(/^[a-z0-9.-]+$/).default('gemini-3.8-flash'),
  DAILY_USER_AI_LIMIT: dailyAiLimit.default(4),
  DAILY_PROJECT_AI_LIMIT: dailyAiLimit.default(20),
})

export function readEnvironment() {
  loadEnvironment()
  const result = envSchema.safeParse(process.env)
  if (!result.success) {
    const fields = result.error.issues.map(({ path }) => path.join('.'))
    throw new Error('Missing or invalid backend configuration: ' + fields.join(', '))
  }

  const env = result.data
  if (Boolean(env.CLERK_PUBLISHABLE_KEY) !== Boolean(env.CLERK_SECRET_KEY)) {
    throw new Error('Set both CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY for the protected API.')
  }

  return env
}

export type Environment = ReturnType<typeof readEnvironment>
