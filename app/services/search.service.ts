import { STORES } from '@/config/database.config'
import type { SearchHistoryInterface } from '@/models/search-history.model'
import {
  addToStore,
  updateInStore,
  deleteFromStore,
  getAllFromStore
} from '@/helpers/indexed-db.helper'
import { normalizeKeyword } from '@/helpers/search.helper'

const MAX_HISTORY_ITEMS = 10
const LOCAL_STORAGE_KEY_PREFIX = 'moni7_search_history_'

/**
 * Fallback to localStorage when IndexedDB is not ready or fails.
 */
function getLocalFallback(userId: number, module: string): SearchHistoryInterface[] {
  if (typeof window === 'undefined' || !window.localStorage) return []
  try {
    const raw = window.localStorage.getItem(`${LOCAL_STORAGE_KEY_PREFIX}${userId}_${module}`)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function saveLocalFallback(userId: number, module: string, list: SearchHistoryInterface[]) {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(`${LOCAL_STORAGE_KEY_PREFIX}${userId}_${module}`, JSON.stringify(list))
  } catch {
    // Ignore quota errors
  }
}

/**
 * Saves a search keyword to search history.
 * - Deduplicates keyword (case-insensitive)
 * - Updates timestamp to latest
 * - Limits to 10 entries per user & module
 */
export async function saveSearchHistory(
  userId: number,
  module: 'transactions' | 'loans' | 'goals' | 'global',
  query: string
): Promise<void> {
  const trimmed = query.trim()
  if (!trimmed || trimmed.length < 2) return

  const now = Date.now()

  try {
    const range = IDBKeyRange.only(userId)
    const allUserHistory = await getAllFromStore<SearchHistoryInterface>(
      STORES.SEARCH_HISTORY,
      'user_id',
      range
    )

    const moduleHistory = allUserHistory.filter((h) => h.module === module)
    const existing = moduleHistory.find(
      (h) => normalizeKeyword(h.query) === normalizeKeyword(trimmed)
    )

    if (existing && existing.id) {
      // Update existing entry timestamp to latest
      await updateInStore<SearchHistoryInterface>(STORES.SEARCH_HISTORY, {
        ...existing,
        query: trimmed, // keep latest casing
        created_at: now
      })
    } else {
      // If reached limit, prune oldest entries
      if (moduleHistory.length >= MAX_HISTORY_ITEMS) {
        moduleHistory.sort((a, b) => a.created_at - b.created_at)
        const itemsToDelete = moduleHistory.slice(0, moduleHistory.length - MAX_HISTORY_ITEMS + 1)
        for (const item of itemsToDelete) {
          if (item.id) {
            await deleteFromStore(STORES.SEARCH_HISTORY, item.id)
          }
        }
      }

      await addToStore<Omit<SearchHistoryInterface, 'id'>>(STORES.SEARCH_HISTORY, {
        user_id: userId,
        module,
        query: trimmed,
        created_at: now
      })
    }
  } catch (err) {
    console.warn('IndexedDB search history save fallback:', err)
    // Fallback to localStorage
    const list = getLocalFallback(userId, module)
    const filtered = list.filter((item) => normalizeKeyword(item.query) !== normalizeKeyword(trimmed))
    filtered.unshift({
      id: now,
      user_id: userId,
      module,
      query: trimmed,
      created_at: now
    })
    saveLocalFallback(userId, module, filtered.slice(0, MAX_HISTORY_ITEMS))
  }
}

/**
 * Retrieves search history for a user and module sorted newest first.
 */
export async function getSearchHistory(
  userId: number,
  module: 'transactions' | 'loans' | 'goals' | 'global' = 'global'
): Promise<SearchHistoryInterface[]> {
  try {
    const range = IDBKeyRange.only(userId)
    const all = await getAllFromStore<SearchHistoryInterface>(
      STORES.SEARCH_HISTORY,
      'user_id',
      range
    )
    const filtered = all.filter((h) => h.module === module)
    filtered.sort((a, b) => b.created_at - a.created_at)
    return filtered.slice(0, MAX_HISTORY_ITEMS)
  } catch {
    return getLocalFallback(userId, module)
  }
}

/**
 * Deletes a single search history item by ID.
 */
export async function deleteSearchHistoryItem(id: number): Promise<void> {
  try {
    await deleteFromStore(STORES.SEARCH_HISTORY, id)
  } catch (err) {
    console.warn('Failed to delete search history item:', err)
  }
}

/**
 * Clears all search history for a user and module.
 */
export async function clearSearchHistory(
  userId: number,
  module: 'transactions' | 'loans' | 'goals' | 'global' = 'global'
): Promise<void> {
  try {
    const history = await getSearchHistory(userId, module)
    for (const item of history) {
      if (item.id) {
        await deleteFromStore(STORES.SEARCH_HISTORY, item.id)
      }
    }
  } catch {
    // Ignore error
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(`${LOCAL_STORAGE_KEY_PREFIX}${userId}_${module}`)
  }
}

/**
 * Generates dynamic search suggestions by combining past history and existing module data.
 */
export async function getSearchSuggestions(
  userId: number,
  module: 'transactions' | 'loans' | 'goals' | 'global',
  query: string
): Promise<string[]> {
  const normalizedQuery = normalizeKeyword(query)
  if (!normalizedQuery || normalizedQuery.length < 2) return []

  const suggestionSet = new Set<string>()

  // 1. Matches from search history
  const history = await getSearchHistory(userId, module)
  for (const h of history) {
    if (normalizeKeyword(h.query).includes(normalizedQuery)) {
      suggestionSet.add(h.query)
    }
  }

  // 2. Matches from actual domain data
  try {
    if (module === 'transactions' || module === 'global') {
      const { getCategories } = await import('./category.service')
      const categories = await getCategories(userId)
      for (const cat of categories) {
        if (normalizeKeyword(cat.name).includes(normalizedQuery)) {
          suggestionSet.add(cat.name)
        }
      }

      const { getAccounts } = await import('./account.service')
      const accounts = await getAccounts(userId)
      for (const acc of accounts) {
        if (normalizeKeyword(acc.name).includes(normalizedQuery)) {
          suggestionSet.add(acc.name)
        }
      }

      const { getTransactions } = await import('./transaction.service')
      const txs = await getTransactions(userId, { limit: 50 })
      for (const t of txs) {
        if (normalizeKeyword(t.description).includes(normalizedQuery)) {
          suggestionSet.add(t.description)
        }
      }
    } else if (module === 'loans') {
      const { getLoans } = await import('./loan.service')
      const loans = await getLoans(userId)
      for (const l of loans) {
        if (normalizeKeyword(l.name).includes(normalizedQuery)) {
          suggestionSet.add(l.name)
        }
      }
    } else if (module === 'goals') {
      const { getGoals } = await import('./goal.service')
      const goals = await getGoals(userId)
      for (const g of goals) {
        if (normalizeKeyword(g.title).includes(normalizedQuery)) {
          suggestionSet.add(g.title)
        }
      }
    }
  } catch (err) {
    console.warn('Error fetching search suggestion candidates:', err)
  }

  return Array.from(suggestionSet).slice(0, 6)
}
