import { STORES } from '@/config/database.config'

export interface SearchHistoryInterface {
  id?: number
  user_id: number
  module: 'transactions' | 'loans' | 'goals' | 'global'
  query: string
  created_at: number
}

export const SEARCH_HISTORY_STORE_META = {
  storeName: STORES.SEARCH_HISTORY,
  keyPath: 'id',
  autoIncrement: true,
  indexes: [
    { name: 'user_id', keyPath: 'user_id', options: { unique: false } },
    { name: 'module', keyPath: 'module', options: { unique: false } },
    { name: 'created_at', keyPath: 'created_at', options: { unique: false } }
  ]
} as const

export const DEFAULT_SEARCH_HISTORY_VALUES: Omit<SearchHistoryInterface, 'id' | 'created_at'> = {
  user_id: 0,
  module: 'global',
  query: ''
}
