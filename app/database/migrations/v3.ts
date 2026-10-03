import { STORES } from '@/config/database.config'

/**
 * Migration Version 3: Adds parent_id index to categories object store for hierarchical support.
 */
export const migrateV3 = (db: IDBDatabase, transaction: IDBTransaction | null): void => {
  if (db.objectStoreNames.contains(STORES.CATEGORIES) && transaction) {
    const store = transaction.objectStore(STORES.CATEGORIES)
    if (!store.indexNames.contains('parent_id')) {
      store.createIndex('parent_id', 'parent_id', { unique: false })
    }
  }
}
