<script setup lang="ts">
import type { CategoryInterface } from '@/models/category.model'
import { createCategory, getCategories } from '@/services/category.service'
import { useActiveUser } from '@/composables/useActiveUser'
import { useToast } from '@/composables/useToast'
import CategoryForm from '@/components/scaffold/category/CategoryForm.vue'
import type { CategoryFormData } from '@/components/scaffold/category/CategoryForm.vue'
import BaseLoading from '@/components/base/feedback/BaseLoading.vue'

const route = useRoute()
const router = useRouter()
const { activeUser } = useActiveUser()
const { showToast } = useToast()

const saving = ref(false)
const loading = ref(true)
const parentCategories = ref<CategoryInterface[]>([])
const initialData = ref<Partial<CategoryFormData>>({})

const loadParents = async () => {
  if (!activeUser.value?.id) return

  loading.value = true
  try {
    const all = await getCategories(activeUser.value.id)
    // Only root categories (parent_id is null) can be parents
    parentCategories.value = all.filter((c) => !c.parent_id)

    const queryParentId = route.query.parent_id ? Number(route.query.parent_id) : null
    const queryType = (route.query.type as 'income' | 'expense') || undefined

    if (queryParentId) {
      const parent = parentCategories.value.find((p) => p.id === queryParentId)
      if (parent) {
        initialData.value = {
          parent_id: parent.id,
          type: parent.type,
          icon: parent.icon,
          color: parent.color
        }
      }
    } else if (queryType) {
      initialData.value = {
        type: queryType
      }
    }
  } catch (err: unknown) {
    console.error('Failed to load parent categories:', err)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadParents()
})

const handleCreateCategory = async (data: CategoryFormData) => {
  if (!activeUser.value?.id) {
    showToast('Pengguna aktif tidak ditemukan', 'error')
    return
  }

  saving.value = true
  try {
    const newCategory = await createCategory({
      user_id: activeUser.value.id,
      name: data.name,
      type: data.type,
      icon: data.icon,
      color: data.color,
      parent_id: data.parent_id ?? null
    })
    showToast(`Kategori "${newCategory.name}" berhasil dibuat`, 'success')
    router.push('/profile/settings/categories')
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal membuat kategori'
    showToast(msg, 'error')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="px-6 py-4 flex flex-col gap-6">
    <div v-if="loading" class="py-8">
      <BaseLoading type="skeleton" :skeleton-rows="4" />
    </div>

    <div v-else class="bg-white rounded-3xl p-6 shadow-soft-sm border border-slate-100/50">
      <CategoryForm
        :initial-data="initialData"
        :parent-categories="parentCategories"
        submit-text="Simpan Kategori Baru"
        :loading="saving"
        @submit="handleCreateCategory"
      />
    </div>
  </div>
</template>
