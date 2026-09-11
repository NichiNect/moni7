import { createStore } from '@/helpers/indexed-db.helper'
import { SEARCH_HISTORY_STORE_META } from '@/models/search-history.model'

/**
 * Migration Version 2: Schema enhancement adding search_history object store.
 */
export const migrateV2 = (db: IDBDatabase): void => {
  if (!db.objectStoreNames.contains(SEARCH_HISTORY_STORE_META.storeName)) {
    createStore(db, SEARCH_HISTORY_STORE_META)
  }
}
