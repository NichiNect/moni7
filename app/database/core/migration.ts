import { migrateV1 } from '../migrations/v1'
import { migrateV2 } from '../migrations/v2'
import { migrateV3 } from '../migrations/v3'
import { migrateV4 } from '../migrations/v4'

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

  if (oldVersion < 3) {
    migrateV3(db, transaction)
  }

  if (oldVersion < 4) {
    migrateV4(db)
  }
}

export const runMigration = handleMigration
