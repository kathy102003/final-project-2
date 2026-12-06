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

function getPool(connectionString: string) {
  const caCertificate = process.env.DATABASE_CA_CERT?.replace(/\\n/g, '\n')
  if (!caCertificate) return new Pool({ connectionString })

  // When supplying a CA explicitly, remove connection-string SSL flags that
  // would otherwise override node-postgres's verified TLS configuration.
  const parsedUrl = new URL(connectionString)
  for (const option of ['sslmode', 'sslrootcert', 'sslcert', 'sslkey']) {
    parsedUrl.searchParams.delete(option)
  }

  return new Pool({
    connectionString: parsedUrl.toString(),
    ssl: { ca: caCertificate, rejectUnauthorized: true },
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

  const pool = globalForDb.onboardingPool ?? getPool(connectionString)
  globalForDb.onboardingPool = pool
  globalForDb.onboardingDb = createDatabase(pool)

  return globalForDb.onboardingDb
}
