/**
 * Automated Verification Script for Moni7 Hierarchical Categories (Parent & Child Categories).
 * Tests: Adding child categories, editing child categories, changing parent (reparenting),
 * promoting child to root, demoting root to child, 2-level hierarchy constraints,
 * duplicate detection across hierarchy, tree generation, and cascade updates.
 */

import assert from 'node:assert/strict'

console.log('\x1b[36m%s\x1b[0m', '══════════════════════════════════════════════════════════════════════')
console.log('\x1b[1m\x1b[32m%s\x1b[0m', ' 🧪 Running Moni7 Child Category Integrity Tests')
console.log('\x1b[36m%s\x1b[0m', '══════════════════════════════════════════════════════════════════════\n')

const tests = []
function test(name, fn) {
  tests.push({ name, fn })
}

// In-memory simulation of category store & service logic
class CategoryStoreMock {
  constructor() {
    this.categories = []
    this.nextId = 1
  }

  reset() {
    this.categories = []
    this.nextId = 1
  }

  async findById(id) {
    const numId = Number(id)
    return this.categories.find((c) => c.id === numId) || null
  }

  async getAll(userId, type) {
    let list = this.categories.filter((c) => c.user_id === userId)
    if (type) list = list.filter((c) => c.type === type)
    return list.sort((a, b) => a.name.localeCompare(b.name))
  }

  async getSubcategories(parentId) {
    const numId = Number(parentId)
    return this.categories
      .filter((c) => c.parent_id && Number(c.parent_id) === numId)
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  async isDuplicate(userId, name, type, parentId, excludeId) {
    const categories = await this.getAll(userId, type)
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

  async validateCategoryData(data) {
    const trimmedName = data.name.trim()
    if (!trimmedName) throw new Error('Nama kategori tidak boleh kosong')

    const normalizedParentId = data.parent_id && Number(data.parent_id) > 0 ? Number(data.parent_id) : null

    if (normalizedParentId) {
      if (data.id && normalizedParentId === data.id) {
        throw new Error('Kategori tidak boleh menjadi induk untuk dirinya sendiri')
      }

      const parent = await this.findById(normalizedParentId)
      if (!parent) {
        throw new Error(`Kategori induk dengan ID ${normalizedParentId} tidak ditemukan`)
      }

      if (parent.user_id !== data.user_id) {
        throw new Error('Kategori induk harus milik pengguna yang sama')
      }

      if (parent.type !== data.type) {
        throw new Error('Tipe sub-kategori harus sama dengan kategori induk')
      }

      if (parent.parent_id) {
        throw new Error('Hierarki kategori dibatasi maksimal 2 tingkat. Sub-kategori tidak dapat memiliki sub-kategori lagi.')
      }
    }

    const isDup = await this.isDuplicate(
      data.user_id,
      trimmedName,
      data.type,
      normalizedParentId,
      data.id
    )
    if (isDup) {
      throw new Error(`Kategori dengan nama "${trimmedName}" sudah ada`)
    }
  }

  async create(data) {
    const normalizedParentId = data.parent_id && Number(data.parent_id) > 0 ? Number(data.parent_id) : null

    await this.validateCategoryData({
      ...data,
      parent_id: normalizedParentId
    })

    const category = {
      id: this.nextId++,
      ...data,
      name: data.name.trim(),
      parent_id: normalizedParentId,
      created_at: Date.now(),
      updated_at: Date.now()
    }
    this.categories.push(category)
    return category
  }

  async update(id, data) {
    const existing = await this.findById(id)
    if (!existing) throw new Error(`Kategori dengan ID ${id} tidak ditemukan`)

    const targetName = data.name !== undefined ? data.name.trim() : existing.name
    const targetType = data.type !== undefined ? data.type : existing.type
    const targetParentId =
      data.parent_id !== undefined
        ? (data.parent_id && Number(data.parent_id) > 0 ? Number(data.parent_id) : null)
        : (existing.parent_id && Number(existing.parent_id) > 0 ? Number(existing.parent_id) : null)

    if (targetParentId && !existing.parent_id) {
      const children = await this.getSubcategories(id)
      if (children.length > 0) {
        throw new Error('Kategori ini memiliki sub-kategori, sehingga tidak dapat diubah menjadi sub-kategori lain.')
      }
    }

    await this.validateCategoryData({
      id,
      user_id: existing.user_id,
      name: targetName,
      type: targetType,
      parent_id: targetParentId
    })

    if (existing.type !== targetType) {
      const children = await this.getSubcategories(id)
      for (const child of children) {
        child.type = targetType
        child.updated_at = Date.now()
      }
    }

    const updated = {
      ...existing,
      ...data,
      name: targetName,
      type: targetType,
      parent_id: targetParentId,
      updated_at: Date.now()
    }
    const idx = this.categories.findIndex((c) => c.id === id)
    this.categories[idx] = updated
    return updated
  }

  async delete(id) {
    const existing = await this.findById(id)
    if (!existing) throw new Error(`Kategori dengan ID ${id} tidak ditemukan`)

    const children = await this.getSubcategories(id)
    if (children.length > 0) {
      throw new Error(`Kategori memiliki ${children.length} sub-kategori. Hapus atau pindahkan sub-kategori terlebih dahulu.`)
    }

    this.categories = this.categories.filter((c) => c.id !== id)
  }

  async getCategoryHierarchy(userId, type) {
    const all = await this.getAll(userId, type)
    const parents = all.filter((c) => !c.parent_id)
    const children = all.filter((c) => !!c.parent_id)

    const tree = parents.map((parent) => {
      const subcats = children
        .filter((c) => Number(c.parent_id) === parent.id)
        .sort((a, b) => a.name.localeCompare(b.name))
      return {
        ...parent,
        children: subcats
      }
    })

    const parentIds = new Set(parents.map((p) => p.id))
    const orphaned = children.filter((c) => c.parent_id && !parentIds.has(Number(c.parent_id)))
    for (const orphan of orphaned) {
      tree.push({ ...orphan, children: [] })
    }

    return tree.sort((a, b) => a.name.localeCompare(b.name))
  }
}

const store = new CategoryStoreMock()

// ----------------------------------------------------------------------------
// Test 1: Adding Child Categories
// ----------------------------------------------------------------------------
test('Child Category Creation: Successfully create parent and child categories with parent_id linkage', async () => {
  store.reset()

  // 1. Create root category
  const parent = await store.create({
    user_id: 1,
    name: 'Transportasi',
    type: 'expense',
    icon: 'fa-bus',
    color: '#3b82f6',
    parent_id: null
  })
  assert.equal(parent.id, 1)
  assert.equal(parent.parent_id, null)

  // 2. Create child categories with number parent_id and string parent_id
  const child1 = await store.create({
    user_id: 1,
    name: 'Bensin & BBM',
    type: 'expense',
    icon: 'fa-gas-pump',
    color: '#3b82f6',
    parent_id: parent.id
  })
  assert.equal(child1.id, 2)
  assert.equal(child1.parent_id, 1)

  // Test string "1" coercion to number 1
  const child2 = await store.create({
    user_id: 1,
    name: 'Ojek Online',
    type: 'expense',
    icon: 'fa-motorcycle',
    color: '#3b82f6',
    parent_id: '1'
  })
  assert.equal(child2.id, 3)
  assert.equal(child2.parent_id, 1, 'String parent_id must be cleanly converted to integer 1')

  const children = await store.getSubcategories(1)
  assert.equal(children.length, 2)
  assert.equal(children[0].name, 'Bensin & BBM')
  assert.equal(children[1].name, 'Ojek Online')
})

// ----------------------------------------------------------------------------
// Test 2: Editing Child Categories
// ----------------------------------------------------------------------------
test('Child Category Editing: Edit name, icon, and color of child category without breaking parent linkage', async () => {
  const updatedChild = await store.update(2, {
    name: 'Pertamax Turbo & Solar',
    icon: 'fa-oil-can',
    color: '#10b981'
  })
  assert.equal(updatedChild.id, 2)
  assert.equal(updatedChild.name, 'Pertamax Turbo & Solar')
  assert.equal(updatedChild.icon, 'fa-oil-can')
  assert.equal(updatedChild.color, '#10b981')
  assert.equal(updatedChild.parent_id, 1, 'Parent linkage must remain intact')

  // Verify parent still has 2 subcategories
  const children = await store.getSubcategories(1)
  assert.equal(children.length, 2)
})

// ----------------------------------------------------------------------------
// Test 3: Reparenting Child Categories
// ----------------------------------------------------------------------------
test('Child Category Reparenting: Move child category to a different parent category', async () => {
  // Create a second root category
  const parent2 = await store.create({
    user_id: 1,
    name: 'Operasional Kantor',
    type: 'expense',
    icon: 'fa-briefcase',
    color: '#6366f1',
    parent_id: null
  })
  assert.equal(parent2.id, 4)

  // Move child 2 (Ojek Online) from Transportasi (1) to Operasional Kantor (4)
  const reparented = await store.update(3, {
    parent_id: 4
  })
  assert.equal(reparented.parent_id, 4)

  // Verify old parent now only has 1 child
  const childrenOld = await store.getSubcategories(1)
  assert.equal(childrenOld.length, 1)
  assert.equal(childrenOld[0].name, 'Pertamax Turbo & Solar')

  // Verify new parent has 1 child
  const childrenNew = await store.getSubcategories(4)
  assert.equal(childrenNew.length, 1)
  assert.equal(childrenNew[0].name, 'Ojek Online')
})

// ----------------------------------------------------------------------------
// Test 4: Promoting Child Category to Root Category
// ----------------------------------------------------------------------------
test('Promote Child to Root: Setting parent_id to null converts child category to independent root category', async () => {
  const promoted = await store.update(3, {
    parent_id: null
  })
  assert.equal(promoted.id, 3)
  assert.equal(promoted.parent_id, null)

  // Operasional Kantor should now have 0 children
  const childrenNew = await store.getSubcategories(4)
  assert.equal(childrenNew.length, 0)

  // Tree should show Ojek Online as a root category
  const tree = await store.getCategoryHierarchy(1)
  const ojekRoot = tree.find((t) => t.id === 3)
  assert.ok(ojekRoot)
  assert.equal(ojekRoot.parent_id, null)
})

// ----------------------------------------------------------------------------
// Test 5: Demoting Root Category to Child Category
// ----------------------------------------------------------------------------
test('Demote Root to Child: A root category without children can become a child of another parent', async () => {
  // Ojek Online (id 3) is currently root without children. Make it child of Transportasi (1)
  const demoted = await store.update(3, {
    parent_id: 1
  })
  assert.equal(demoted.parent_id, 1)

  const children = await store.getSubcategories(1)
  assert.equal(children.length, 2)
})

// ----------------------------------------------------------------------------
// Test 6: Enforcing 2-Level Max Hierarchy
// ----------------------------------------------------------------------------
test('Hierarchy Constraint: A parent with children cannot be demoted to a child (prevents 3 levels)', async () => {
  // Transportasi (1) has children (2 and 3). Attempting to make it a child of Operasional Kantor (4) must fail
  await assert.rejects(
    async () => {
      await store.update(1, { parent_id: 4 })
    },
    /Kategori ini memiliki sub-kategori/
  )
})

test('Hierarchy Constraint: A child category cannot become a parent to another category', async () => {
  // Category 2 is already a child of 1. Attempting to create a child under 2 must fail
  await assert.rejects(
    async () => {
      await store.create({
        user_id: 1,
        name: 'Pertamax 92',
        type: 'expense',
        icon: 'fa-tag',
        color: '#3b82f6',
        parent_id: 2
      })
    },
    /Hierarki kategori dibatasi maksimal 2 tingkat/
  )
})

// ----------------------------------------------------------------------------
// Test 7: Duplicate Name Validation
// ----------------------------------------------------------------------------
test('Duplicate Rules: Duplicate name is prevented within the same parent, but allowed across different parents', async () => {
  // Child under parent 1 with name "Pertamax Turbo & Solar" already exists
  await assert.rejects(
    async () => {
      await store.create({
        user_id: 1,
        name: 'Pertamax Turbo & Solar',
        type: 'expense',
        icon: 'fa-tag',
        color: '#3b82f6',
        parent_id: 1
      })
    },
    /sudah ada/
  )

  // However, same name under parent 4 is ALLOWED
  const allowed = await store.create({
    user_id: 1,
    name: 'Pertamax Turbo & Solar',
    type: 'expense',
    icon: 'fa-tag',
    color: '#3b82f6',
    parent_id: 4
  })
  assert.ok(allowed.id)
})

// ----------------------------------------------------------------------------
// Test 8: Cascade Type Update
// ----------------------------------------------------------------------------
test('Cascade Type: Changing parent category type automatically syncs all its children types', async () => {
  // Operasional Kantor (id 4) has 1 child (id 5: Pertamax Turbo & Solar) of type 'expense'
  const parent = await store.findById(4)
  assert.equal(parent.type, 'expense')

  const childBefore = await store.findById(5)
  assert.equal(childBefore.type, 'expense')

  // Change parent type to 'income'
  await store.update(4, { type: 'income' })

  const parentAfter = await store.findById(4)
  assert.equal(parentAfter.type, 'income')

  const childAfter = await store.findById(5)
  assert.equal(childAfter.type, 'income', 'Child category type must cascade to income')
})

// ----------------------------------------------------------------------------
// Test 9: Deletion Rules
// ----------------------------------------------------------------------------
test('Deletion: Child category can be deleted; Parent with children cannot be deleted', async () => {
  // Parent 1 has children -> deletion must be rejected
  await assert.rejects(
    async () => {
      await store.delete(1)
    },
    /memiliki.*sub-kategori/
  )

  // Delete child 2
  await store.delete(2)
  const child2 = await store.findById(2)
  assert.equal(child2, null)

  // Parent 1 still has child 3, still cannot be deleted
  await assert.rejects(
    async () => {
      await store.delete(1)
    },
    /memiliki.*sub-kategori/
  )

  // Delete child 3
  await store.delete(3)
  const child3 = await store.findById(3)
  assert.equal(child3, null)

  // Now Parent 1 has no children -> can be deleted cleanly!
  await store.delete(1)
  const parent1 = await store.findById(1)
  assert.equal(parent1, null)
})

async function run() {
  let passedCount = 0
  for (const { name, fn } of tests) {
    try {
      await fn()
      console.log(` \x1b[32m✔\x1b[0m ${name}`)
      passedCount++
    } catch (err) {
      console.error(` \x1b[31m✖\x1b[0m ${name}`)
      console.error(err)
      process.exit(1)
    }
  }

  console.log('\n\x1b[32m%s\x1b[0m', ` 🎉 All ${passedCount} Child Category tests PASSED successfully!`)
  console.log('\x1b[36m%s\x1b[0m', '══════════════════════════════════════════════════════════════════════\n')
}

run()
