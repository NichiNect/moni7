import { STORES } from '@/config/database.config'

/**
 * Migration Version 4: Adds transfers object store for internal & external balance transfers.
 */
export const migrateV4 = (db: IDBDatabase): void => {
  if (!db.objectStoreNames.contains(STORES.TRANSFERS)) {
    const store = db.createObjectStore(STORES.TRANSFERS, {
      keyPath: 'id',
      autoIncrement: true
    })

    store.createIndex('user_id', 'user_id', { unique: false })
    store.createIndex('from_account_id', 'from_account_id', { unique: false })
    store.createIndex('to_account_id', 'to_account_id', { unique: false })
    store.createIndex('transfer_date', 'transfer_date', { unique: false })
  }
}
