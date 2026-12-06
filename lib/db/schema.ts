import { jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import type { OnboardingAnswers } from '@/lib/onboarding-types'

export const onboardingProfiles = pgTable('onboarding_profiles', {
  userId: text('user_id').primaryKey(),
  answers: jsonb('answers').$type<OnboardingAnswers>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
})

export const authAccounts = pgTable('auth_accounts', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
})

export const authSessions = pgTable('auth_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  accountId: text('account_id').notNull().references(() => authAccounts.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
})
