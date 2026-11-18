export const DB_NAME = 'moni7_db'
export const DB_VERSION = 4

export const STORES = {
  USERS: 'users',
  ACCOUNTS: 'accounts',
  CATEGORIES: 'categories',
  TRANSACTIONS: 'transactions',
  TRANSFERS: 'transfers',
  GOALS: 'goals',
  LOANS: 'loans',
  LOAN_PAYMENTS: 'loan_payments',
  SEARCH_HISTORY: 'search_history'
} as const

export type StoreName = (typeof STORES)[keyof typeof STORES]
