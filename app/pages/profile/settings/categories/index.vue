<script setup lang="ts">
import type { CategoryInterface } from '@/models/category.model'
import { getCategoryHierarchy, deleteCategory, restoreDefaultCategories } from '@/services/category.service'
import type { CategoryWithChildren } from '@/services/category.service'
import { useActiveUser } from '@/composables/useActiveUser'
import { useToast } from '@/composables/useToast'
import BaseInput from '@/components/base/input/BaseInput.vue'
import BaseButton from '@/components/base/button/BaseButton.vue'
import BaseDialog from '@/components/base/feedback/BaseDialog.vue'
import BaseLoading from '@/components/base/feedback/BaseLoading.vue'
import CategoryList from '@/components/scaffold/category/CategoryList.vue'

const router = useRouter()
const { activeUser } = useActiveUser()
const { showToast } = useToast()

const categories = ref<CategoryWithChildren[]>([])
const loading = ref(true)
const searchQuery = ref('')

const categoryToDelete = ref<CategoryWithChildren | CategoryInterface | null>(null)
const showDeleteDialog = ref(false)

const loadCategories = async () => {
  if (!activeUser.value?.id) return

  loading.value = true
  try {
    const tree = await getCategoryHierarchy(activeUser.value.id)
    const q = searchQuery.value.trim().toLowerCase()

    if (!q) {
      categories.value = tree
    } else {
      const filtered: CategoryWithChildren[] = []
      for (const parent of tree) {
        const parentMatches = parent.name.toLowerCase().includes(q)
        const matchingChildren = (parent.children || []).filter((child) =>
          child.name.toLowerCase().includes(q)
        )

        if (parentMatches) {
          filtered.push(parent)
        } else if (matchingChildren.length > 0) {
          filtered.push({
            ...parent,
            children: matchingChildren
          })
        }
      }
      categories.value = filtered
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memuat kategori'
    showToast(msg, 'error')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadCategories()
})

// Debounced search
let searchTimeout: ReturnType<typeof globalThis.setTimeout> | null = null
watch(searchQuery, () => {
  if (searchTimeout) globalThis.clearTimeout(searchTimeout)
  searchTimeout = globalThis.setTimeout(() => {
    loadCategories()
  }, 300)
})

const handleEditCategory = (category: CategoryInterface) => {
  if (category.id) {
    router.push(`/profile/settings/categories/${category.id}`)
  }
}

const handleCreateSubcategory = (parent: CategoryInterface) => {
  if (parent.id) {
    router.push(`/profile/settings/categories/create?parent_id=${parent.id}&type=${parent.type}`)
  }
}

const handleConfirmDelete = (category: CategoryInterface) => {
  categoryToDelete.value = category
  showDeleteDialog.value = true
}

const executeDelete = async () => {
  if (!categoryToDelete.value?.id) return

  try {
    const name = categoryToDelete.value.name
    await deleteCategory(categoryToDelete.value.id)
    showToast(`Kategori "${name}" berhasil dihapus`, 'success')
    await loadCategories()
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menghapus kategori'
    showToast(msg, 'error')
  } finally {
    categoryToDelete.value = null
  }
}

const navigateToCreate = () => {
  router.push('/profile/settings/categories/create')
}
</script>

<template>
  <div class="px-6 py-4 flex flex-col gap-6">
    <!-- Header + Action Buttons -->
    <div class="flex justify-between items-center gap-2">
      <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Daftar Kategori</span>
      <div class="flex items-center gap-2">
        <BaseButton
          variant="primary"
          size="sm"
          @click="navigateToCreate"
        >
          <template #leftIcon>
            <i class="fa-solid fa-plus text-xs"></i>
          </template>
          Tambah Kategori
        </BaseButton>
      </div>
    </div>

    <!-- Search Input -->
    <BaseInput
      id="search-categories"
      v-model="searchQuery"
      placeholder="Cari kategori atau sub-kategori..."
    />

    <!-- Loading State -->
    <div v-if="loading" class="py-8">
      <BaseLoading type="skeleton" :skeleton-rows="3" />
    </div>

    <!-- Category List -->
    <CategoryList
      v-else
      :categories="categories"
      @edit="handleEditCategory"
      @delete="handleConfirmDelete"
      @create="navigateToCreate"
      @create-sub="handleCreateSubcategory"
    />

    <!-- Delete Confirmation Dialog -->
    <BaseDialog
      v-model:show="showDeleteDialog"
      title="Hapus Kategori?"
      :description="`Apakah Anda yakin ingin menghapus kategori '${categoryToDelete?.name}'?`"
      type="danger"
      confirm-text="Hapus"
      cancel-text="Batal"
      @confirm="executeDelete"
    />
  </div>
</template>
