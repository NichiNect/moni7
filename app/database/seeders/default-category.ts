import type { CategoryInterface } from '@/models/category.model'
import { STORES } from '@/config/database.config'

export interface DefaultSubcategoryDefinition {
  name: string
  icon: string
  color?: string
}

export interface DefaultCategoryDefinition {
  name: string
  type: 'income' | 'expense'
  icon: string
  color: string
  subcategories?: DefaultSubcategoryDefinition[]
}

export const DEFAULT_CATEGORY_DEFINITIONS: DefaultCategoryDefinition[] = [
  // Income
  {
    name: 'Gaji',
    type: 'income',
    icon: 'fa-hand-holding-dollar',
    color: '#10b981',
    subcategories: [
      { name: 'Gaji Pokok', icon: 'fa-money-bill-wave' },
      { name: 'Tunjangan', icon: 'fa-file-invoice' },
      { name: 'Bonus & Lembur', icon: 'fa-business-time' }
    ]
  },
  {
    name: 'Investasi',
    type: 'income',
    icon: 'fa-chart-line',
    color: '#8b5cf6',
    subcategories: [
      { name: 'Dividen', icon: 'fa-chart-pie' },
      { name: 'Bunga Rekening', icon: 'fa-percent' },
      { name: 'Capital Gain', icon: 'fa-arrow-trend-up' }
    ]
  },
  {
    name: 'Hadiah & Bonus',
    type: 'income',
    icon: 'fa-gift',
    color: '#ec4899',
    subcategories: [
      { name: 'Hadiah', icon: 'fa-gift' },
      { name: 'Cashback & Reward', icon: 'fa-coins' }
    ]
  },
  {
    name: 'Pendapatan Lain',
    type: 'income',
    icon: 'fa-wallet',
    color: '#06b6d4',
    subcategories: [
      { name: 'Penjualan Barang', icon: 'fa-shop' },
      { name: 'Freelance & Sampingan', icon: 'fa-laptop-code' }
    ]
  },

  // Expense
  {
    name: 'Makanan',
    type: 'expense',
    icon: 'fa-utensils',
    color: '#f97316',
    subcategories: [
      { name: 'Sarapan / Makan Siang', icon: 'fa-bowl-rice' },
      { name: 'Restoran & Cafe', icon: 'fa-mug-hot' },
      { name: 'Camilan & Kopi', icon: 'fa-cookie-bite' }
    ]
  },
  {
    name: 'Transportasi',
    type: 'expense',
    icon: 'fa-bus',
    color: '#3b82f6',
    subcategories: [
      { name: 'Bensin & BBM', icon: 'fa-gas-pump' },
      { name: 'Ojek & Taksi Online', icon: 'fa-motorcycle' },
      { name: 'Perawatan & Servis Motor/Mobil', icon: 'fa-wrench' },
      { name: 'Parkir & Tol', icon: 'fa-square-parking' }
    ]
  },
  {
    name: 'Belanja',
    type: 'expense',
    icon: 'fa-cart-shopping',
    color: '#ec4899',
    subcategories: [
      { name: 'Kebutuhan Harian / Bulanan', icon: 'fa-basket-shopping' },
      { name: 'Pakaian & Fashion', icon: 'fa-shirt' },
      { name: 'Elektronik & Gadget', icon: 'fa-laptop' }
    ]
  },
  {
    name: 'Tagihan',
    type: 'expense',
    icon: 'fa-file-invoice-dollar',
    color: '#6366f1',
    subcategories: [
      { name: 'Listrik & Air', icon: 'fa-bolt' },
      { name: 'Internet & Pulsa', icon: 'fa-wifi' },
      { name: 'Langganan Aplikasi', icon: 'fa-tv' }
    ]
  },
  {
    name: 'Kesehatan',
    type: 'expense',
    icon: 'fa-heart-pulse',
    color: '#ef4444',
    subcategories: [
      { name: 'Obat & Vitamin', icon: 'fa-pills' },
      { name: 'Dokter & RS', icon: 'fa-hospital' },
      { name: 'Asuransi', icon: 'fa-shield-heart' }
    ]
  },
  {
    name: 'Pendidikan',
    type: 'expense',
    icon: 'fa-graduation-cap',
    color: '#0ea5e9',
    subcategories: [
      { name: 'Buku & Kursus', icon: 'fa-book' },
      { name: 'SPP / Pendidikan Formal', icon: 'fa-school' }
    ]
  },
  {
    name: 'Hiburan',
    type: 'expense',
    icon: 'fa-film',
    color: '#8b5cf6',
    subcategories: [
      { name: 'Bioskop & Nonton', icon: 'fa-ticket' },
      { name: 'Hobi & Game', icon: 'fa-gamepad' },
      { name: 'Liburan & Traveling', icon: 'fa-plane' }
    ]
  }
]

export const getDefaultCategoriesData = (userId: number): Array<Omit<CategoryInterface, 'id'>> => {
  const now = Date.now()
  return DEFAULT_CATEGORY_DEFINITIONS.map((def) => ({
    user_id: userId,
    type: def.type,
    name: def.name,
    icon: def.icon,
    color: def.color,
    parent_id: null,
    created_at: now,
    updated_at: now
  }))
}

/**
 * Seeds default categories (parents and sub-categories) for a user if no categories exist for that user.
 */
export const seedDefaultCategories = (db: IDBDatabase, userId: number): Promise<number> => {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.CATEGORIES, 'readwrite')
    const store = tx.objectStore(STORES.CATEGORIES)
    const index = store.index('user_id')

    const countReq = index.count(IDBKeyRange.only(userId))
    countReq.onsuccess = () => {
      if (countReq.result > 0) {
        // Categories already seeded for this user
        resolve(0)
        return
      }

      const now = Date.now()
      let inserted = 0

      for (const def of DEFAULT_CATEGORY_DEFINITIONS) {
        const parentData: Omit<CategoryInterface, 'id'> = {
          user_id: userId,
          type: def.type,
          name: def.name,
          icon: def.icon,
          color: def.color,
          parent_id: null,
          created_at: now,
          updated_at: now
        }
        const parentReq = store.add(parentData)
        inserted++

        if (def.subcategories && def.subcategories.length > 0) {
          parentReq.onsuccess = () => {
            const parentId = parentReq.result as number
            for (const sub of def.subcategories!) {
              const subData: Omit<CategoryInterface, 'id'> = {
                user_id: userId,
                type: def.type,
                name: sub.name,
                icon: sub.icon || def.icon,
                color: sub.color || def.color,
                parent_id: parentId,
                created_at: now,
                updated_at: now
              }
              store.add(subData)
              inserted++
            }
          }
        }
      }

      tx.oncomplete = () => resolve(inserted)
      tx.onerror = () => reject(new Error(`Failed to seed categories: ${tx.error?.message}`))
    }

    countReq.onerror = () => reject(new Error(`Failed to count categories: ${countReq.error?.message}`))
  })
}

/**
 * Restores missing default categories and sub-categories for a user without overwriting or duplicating existing ones.
 */
export const restoreDefaultCategoriesSeeder = (db: IDBDatabase, userId: number): Promise<number> => {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.CATEGORIES, 'readwrite')
    const store = tx.objectStore(STORES.CATEGORIES)
    const index = store.index('user_id')

    const getReq = index.getAll(IDBKeyRange.only(userId))
    getReq.onsuccess = () => {
      const existing = (getReq.result as CategoryInterface[]) || []
      const now = Date.now()
      let inserted = 0

      for (const def of DEFAULT_CATEGORY_DEFINITIONS) {
        // Find existing parent category
        const parent = existing.find(
          (c) => !c.parent_id && c.type === def.type && c.name.toLowerCase() === def.name.toLowerCase()
        )

        const parentId: number | undefined = parent?.id

        if (!parent) {
          const parentData: Omit<CategoryInterface, 'id'> = {
            user_id: userId,
            type: def.type,
            name: def.name,
            icon: def.icon,
            color: def.color,
            parent_id: null,
            created_at: now,
            updated_at: now
          }
          const addReq = store.add(parentData)
          inserted++

          if (def.subcategories && def.subcategories.length > 0) {
            addReq.onsuccess = () => {
              const newParentId = addReq.result as number
              for (const sub of def.subcategories!) {
                const subData: Omit<CategoryInterface, 'id'> = {
                  user_id: userId,
                  type: def.type,
                  name: sub.name,
                  icon: sub.icon || def.icon,
                  color: sub.color || def.color,
                  parent_id: newParentId,
                  created_at: now,
                  updated_at: now
                }
                store.add(subData)
                inserted++
              }
            }
          }
        } else if (parentId && def.subcategories && def.subcategories.length > 0) {
          // Parent exists, restore any missing sub-categories
          for (const sub of def.subcategories) {
            const subExists = existing.some(
              (c) => c.parent_id === parentId && c.type === def.type && c.name.toLowerCase() === sub.name.toLowerCase()
            )
            if (!subExists) {
              const subData: Omit<CategoryInterface, 'id'> = {
                user_id: userId,
                type: def.type,
                name: sub.name,
                icon: sub.icon || def.icon,
                color: sub.color || def.color,
                parent_id: parentId,
                created_at: now,
                updated_at: now
              }
              store.add(subData)
              inserted++
            }
          }
        }
      }

      tx.oncomplete = () => resolve(inserted)
      tx.onerror = () => reject(new Error(`Failed to restore categories: ${tx.error?.message}`))
    }

    getReq.onerror = () => reject(new Error(`Failed to fetch categories: ${getReq.error?.message}`))
  })
}
