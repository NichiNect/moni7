import { migrateV1 } from '../migrations/v1'
import { migrateV2 } from '../migrations/v2'

/**
 * Dispatches database schema upgrade operations based on previous database version.
 */
export const handleMigration = (
  db: IDBDatabase,
  transaction: IDBTransaction | null,
  oldVersion: number,
  newVersion: number | null
): void => {
  console.info(`IndexedDB migrating from version ${oldVersion} to ${newVersion}`)

  if (oldVersion < 1) {
    migrateV1(db)
  }

  if (oldVersion < 2) {
    migrateV2(db)
  }
}

export const runMigration = handleMigration

