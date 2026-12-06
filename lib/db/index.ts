import 'server-only'
import { Pool } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import * as schema from './schema'

function createDatabase(pool: Pool) {
  return drizzle(pool, { schema })
}

type Database = ReturnType<typeof createDatabase>

const globalForDb = globalThis as typeof globalThis & {
  onboardingPool?: Pool
  onboardingDb?: Database
}

function createPool(connectionString: string): Pool {
  const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, '\n')
  if (!ca) return new Pool({ connectionString })

  // pg's connection-string SSL parameters can override the explicit SSL config.
  const url = new URL(connectionString)
  for (const key of ['sslmode', 'sslrootcert', 'sslcert', 'sslkey']) {
    url.searchParams.delete(key)
  }

  return new Pool({
    connectionString: url.toString(),
    ssl: { ca, rejectUnauthorized: true },
  })
}

export function getDb(): Database {
  if (globalForDb.onboardingDb) {
    return globalForDb.onboardingDb
  }

  const connectionString = process.env.DATABASE_URL

  if (!connectionString) {
    throw new Error('DATABASE_URL is required to save onboarding profiles.')
  }

  const pool = globalForDb.onboardingPool ?? createPool(connectionString)
  globalForDb.onboardingPool = pool
  globalForDb.onboardingDb = createDatabase(pool)

  return globalForDb.onboardingDb
}
