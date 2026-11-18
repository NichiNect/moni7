import { STORES } from '@/config/database.config'
import type { CategoryInterface, CategoryType } from '@/models/category.model'
import {
  addToStore,
  updateInStore,
  deleteFromStore,
  getByIdFromStore,
  getAllFromStore,
  openDatabase
} from '@/helpers/indexed-db.helper'
import { seedDefaultCategories, restoreDefaultCategoriesSeeder } from '@/database/seeders/default-category'

/**
 * Checks if a category name already exists for a user under the same category type and parent.
 */
export async function isCategoryNameDuplicate(
  userId: number,
  name: string,
  type: CategoryType,
  parentId?: number | null,
  excludeId?: number
): Promise<boolean> {
  const categories = await getCategories(userId, type)
  const normalizedName = name.trim().toLowerCase()
  const targetParentId = parentId && Number(parentId) > 0 ? Number(parentId) : null

  return categories.some((cat) => {
    if (excludeId && cat.id === excludeId) return false
    const catParentId = cat.parent_id && Number(cat.parent_id) > 0 ? Number(cat.parent_id) : null
    return (
      catParentId === targetParentId &&
      cat.name.trim().toLowerCase() === normalizedName
    )
  })
}

/**
 * Validates category data including parent hierarchy constraints.
 */
export async function validateCategoryData(data: {
  user_id: number
  name: string
  type: CategoryType
  parent_id?: number | null
  id?: number
}): Promise<void> {
  const trimmedName = data.name.trim()
  if (!trimmedName) {
    throw new Error('Nama kategori tidak boleh kosong')
  }

  const normalizedParentId = data.parent_id && Number(data.parent_id) > 0 ? Number(data.parent_id) : null

  // Validate parent hierarchy if parent_id is specified
  if (normalizedParentId) {
    if (data.id && normalizedParentId === data.id) {
      throw new Error('Kategori tidak boleh menjadi induk untuk dirinya sendiri')
    }

    const parent = await findCategoryById(normalizedParentId)
    if (!parent) {
      throw new Error(`Kategori induk dengan ID ${normalizedParentId} tidak ditemukan`)
    }

    if (parent.user_id !== data.user_id) {
      throw new Error('Kategori induk harus milik pengguna yang sama')
    }

    if (parent.type !== data.type) {
      throw new Error(
        `Tipe sub-kategori (${data.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}) harus sama dengan kategori induk (${parent.type === 'income' ? 'Pemasukan' : 'Pengeluaran'})`
      )
    }

    // Enforce 2-level hierarchy: Parent category cannot itself have a parent
    if (parent.parent_id) {
      throw new Error('Hierarki kategori dibatasi maksimal 2 tingkat. Sub-kategori tidak dapat memiliki sub-kategori lagi.')
    }
  }

  const isDuplicate = await isCategoryNameDuplicate(
    data.user_id,
    trimmedName,
    data.type,
    normalizedParentId,
    data.id
  )
  if (isDuplicate) {
    const parentLabel = normalizedParentId ? 'di dalam kategori induk yang sama' : ''
    throw new Error(`Kategori ${data.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} dengan nama "${trimmedName}" sudah ada ${parentLabel}`.trim())
  }
}

/**
 * Creates a new transaction category (parent or sub-category).
 */
export async function createCategory(
  data: Omit<CategoryInterface, 'id' | 'created_at' | 'updated_at'>
): Promise<CategoryInterface> {
  const normalizedParentId = data.parent_id && Number(data.parent_id) > 0 ? Number(data.parent_id) : null

  await validateCategoryData({
    ...data,
    parent_id: normalizedParentId
  })

  const now = Date.now()
  const categoryData: Omit<CategoryInterface, 'id'> = {
    ...data,
    name: data.name.trim(),
    parent_id: normalizedParentId,
    created_at: now,
    updated_at: now
  }

  const id = await addToStore<Omit<CategoryInterface, 'id'>>(STORES.CATEGORIES, categoryData)
  return { id, ...categoryData }
}

/**
 * Updates an existing category.
 */
export async function updateCategory(
  id: number,
  data: Partial<Omit<CategoryInterface, 'id' | 'user_id' | 'created_at'>>
): Promise<CategoryInterface> {
  const existing = await findCategoryById(id)
  if (!existing) {
    throw new Error(`Kategori dengan ID ${id} tidak ditemukan`)
  }

  const targetName = data.name !== undefined ? data.name.trim() : existing.name
  const targetType = data.type !== undefined ? data.type : existing.type
  const targetParentId =
    data.parent_id !== undefined
      ? (data.parent_id && Number(data.parent_id) > 0 ? Number(data.parent_id) : null)
      : (existing.parent_id && Number(existing.parent_id) > 0 ? Number(existing.parent_id) : null)

  // Check if changing to a sub-category while having existing children
  if (targetParentId && !existing.parent_id) {
    const children = await getSubcategories(id)
    if (children.length > 0) {
      throw new Error('Kategori ini memiliki sub-kategori, sehingga tidak dapat diubah menjadi sub-kategori lain.')
    }
  }

  await validateCategoryData({
    id,
    user_id: existing.user_id,
    name: targetName,
    type: targetType,
    parent_id: targetParentId
  })

  // If type of parent category is changed, also update all its children to keep hierarchy consistent
  if (existing.type !== targetType) {
    const children = await getSubcategories(id)
    for (const child of children) {
      if (child.id) {
        await updateInStore<CategoryInterface>(STORES.CATEGORIES, {
          ...child,
          type: targetType,
          updated_at: Date.now()
        })
      }
    }
  }

  const updatedCategory: CategoryInterface = {
    ...existing,
    ...data,
    name: targetName,
    type: targetType,
    parent_id: targetParentId,
    updated_at: Date.now()
  }

  await updateInStore<CategoryInterface>(STORES.CATEGORIES, updatedCategory)
  return updatedCategory
}

/**
 * Gets all direct sub-categories belonging to a parent category.
 */
export async function getSubcategories(parentId: number): Promise<CategoryInterface[]> {
  const range = IDBKeyRange.only(Number(parentId))
  const categories = await getAllFromStore<CategoryInterface>(STORES.CATEGORIES, 'parent_id', range)
  return categories.sort((a, b) => a.name.localeCompare(b.name))
}

export interface CategoryWithChildren extends CategoryInterface {
  children: CategoryInterface[]
}

/**
 * Returns grouped category tree (parent categories with their nested children array).
 */
export async function getCategoryHierarchy(
  userId: number,
  type?: CategoryType
): Promise<CategoryWithChildren[]> {
  const allCategories = await getCategories(userId, type)

  // Map parents
  const parents = allCategories.filter((c) => !c.parent_id)
  const children = allCategories.filter((c) => !!c.parent_id)

  const tree: CategoryWithChildren[] = parents.map((parent) => {
    const subcats = children
      .filter((child) => Number(child.parent_id) === parent.id)
      .sort((a, b) => a.name.localeCompare(b.name))

    return {
      ...parent,
      children: subcats
    }
  })

  // Handle any orphaned children (if parent was somehow deleted)
  const parentIds = new Set<number>(
    parents
      .map((p) => p.id)
      .filter((id): id is number => typeof id === 'number')
  )
  const orphaned = children.filter(
    (c) => c.parent_id && !parentIds.has(Number(c.parent_id))
  )
  for (const orphan of orphaned) {
    tree.push({
      ...orphan,
      children: []
    })
  }

  return tree.sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Deletes a category by ID.
 * Prevents deleting a parent category if it has active sub-categories.
 */
export async function deleteCategory(id: number): Promise<void> {
  const existing = await findCategoryById(id)
  if (!existing) {
    throw new Error(`Kategori dengan ID ${id} tidak ditemukan`)
  }

  // Prevent deleting parent category that still has sub-categories
  const children = await getSubcategories(id)
  if (children.length > 0) {
    throw new Error(`Kategori "${existing.name}" memiliki ${children.length} sub-kategori. Hapus atau pindahkan sub-kategori terlebih dahulu.`)
  }

  await deleteFromStore(STORES.CATEGORIES, id)
}

/**
 * Finds a category by ID.
 */
export async function findCategoryById(id: number): Promise<CategoryInterface | null> {
  return await getByIdFromStore<CategoryInterface>(STORES.CATEGORIES, id)
}

/**
 * Gets categories belonging to a user, optionally filtered by income/expense type, sorted alphabetically.
 */
export async function getCategories(
  userId: number,
  type?: CategoryType
): Promise<CategoryInterface[]> {
  const range = IDBKeyRange.only(userId)
  const categories = await getAllFromStore<CategoryInterface>(STORES.CATEGORIES, 'user_id', range)
  
  let filtered = categories
  if (type) {
    filtered = categories.filter((cat) => cat.type === type)
  }
  return filtered.sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Searches categories by name (case-insensitive) for a user, optionally filtered by type.
 */
export async function searchCategories(
  userId: number,
  query: string,
  type?: CategoryType
): Promise<CategoryInterface[]> {
  const categories = await getCategories(userId, type)
  const q = query.trim().toLowerCase()
  if (!q) return categories

  return categories.filter((cat) => cat.name.toLowerCase().includes(q))
}

/**
 * Seeds default categories for a user if none exist.
 */
export async function seedCategories(userId: number): Promise<number> {
  const db = await openDatabase()
  return await seedDefaultCategories(db, userId)
}

/**
 * Restores missing default categories for a user without overwriting or creating duplicate categories.
 */
export async function restoreDefaultCategories(userId: number): Promise<number> {
  const db = await openDatabase()
  return await restoreDefaultCategoriesSeeder(db, userId)
}
