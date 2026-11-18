<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import BaseInput from '~/components/base/input/BaseInput.vue'
import BaseButton from '~/components/base/button/BaseButton.vue'
import CategoryIconPicker from '~/components/scaffold/category/CategoryIconPicker.vue'
import CategoryColorPicker from '~/components/scaffold/category/CategoryColorPicker.vue'
import CategoryTypeBadge from '~/components/scaffold/category/CategoryTypeBadge.vue'
import { CATEGORY_FORM_DEFAULTS } from '@/constants/category.constants'
import type { CategoryInterface, CategoryType } from '@/models/category.model'

export interface CategoryFormData {
  name: string
  type: CategoryType
  icon: string
  color: string
  parent_id?: number | null
}

const props = withDefaults(defineProps<{
  initialData?: Partial<CategoryFormData>
  parentCategories?: CategoryInterface[]
  submitText?: string
  loading?: boolean
  currentCategoryId?: number
  hasChildren?: boolean
}>(), {
  initialData: () => ({}),
  parentCategories: () => [],
  submitText: 'Simpan Kategori',
  loading: false,
  currentCategoryId: undefined,
  hasChildren: false
})

const emit = defineEmits<{
  (e: 'submit', data: CategoryFormData): void
}>()

const name = ref(props.initialData.name ?? CATEGORY_FORM_DEFAULTS.name)
const type = ref<CategoryType>(props.initialData.type ?? CATEGORY_FORM_DEFAULTS.type)
const icon = ref(props.initialData.icon ?? CATEGORY_FORM_DEFAULTS.icon)
const color = ref(props.initialData.color ?? CATEGORY_FORM_DEFAULTS.color)
const parentId = ref<number | null>(
  props.initialData.parent_id !== undefined && props.initialData.parent_id !== null && Number(props.initialData.parent_id) > 0
    ? Number(props.initialData.parent_id)
    : null
)
const error = ref('')

watch(() => props.initialData, (newVal) => {
  if (newVal.name !== undefined) name.value = newVal.name
  if (newVal.type !== undefined) type.value = newVal.type
  if (newVal.icon !== undefined) icon.value = newVal.icon
  if (newVal.color !== undefined) color.value = newVal.color
  if (newVal.parent_id !== undefined) {
    parentId.value =
      newVal.parent_id !== null && Number(newVal.parent_id) > 0
        ? Number(newVal.parent_id)
        : null
  }
}, { deep: true })

// Only show parent candidates matching current type and not self
const availableParents = computed(() => {
  return props.parentCategories.filter((p) => {
    if (p.type !== type.value) return false
    if (props.currentCategoryId && p.id === props.currentCategoryId) return false
    // A parent candidate cannot itself be a subcategory (enforcing 2-level max)
    if (p.parent_id) return false
    return true
  })
})

// If user switches category type, reset parent if invalid
watch(type, (newType) => {
  if (parentId.value) {
    const numId = Number(parentId.value)
    const parent = props.parentCategories.find((p) => p.id === numId)
    if (parent && parent.type !== newType) {
      parentId.value = null
    }
  }
})

const inheritFromParent = () => {
  if (!parentId.value) return
  const numId = Number(parentId.value)
  const parent = props.parentCategories.find((p) => p.id === numId)
  if (parent) {
    icon.value = parent.icon
    color.value = parent.color
  }
}

const parentObj = computed(() => {
  if (!parentId.value) return null
  const numId = Number(parentId.value)
  return props.parentCategories.find((p) => p.id === numId) || null
})

const handleSubmit = () => {
  const trimmedName = name.value.trim()
  if (!trimmedName) {
    error.value = 'Nama kategori harus diisi'
    return
  }
  if (trimmedName.length > 50) {
    error.value = 'Nama kategori tidak boleh lebih dari 50 karakter'
    return
  }

  const resolvedParentId =
    parentId.value !== null && parentId.value !== undefined && Number(parentId.value) > 0
      ? Number(parentId.value)
      : null

  error.value = ''
  emit('submit', {
    name: trimmedName,
    type: type.value,
    icon: icon.value,
    color: color.value,
    parent_id: resolvedParentId
  })
}
</script>

<template>
  <form class="flex flex-col gap-6" @submit.prevent="handleSubmit">
    <!-- Category Type Selector -->
    <div class="flex flex-col gap-2">
      <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Tipe Kategori</span>
      <div class="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-2xl">
        <button
          type="button"
          class="py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2"
          :class="type === 'expense' ? 'bg-white text-rose-500 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
          @click="type = 'expense'"
        >
          <i class="fa-solid fa-arrow-up-from-bracket text-xs"></i>
          Pengeluaran
        </button>
        <button
          type="button"
          class="py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2"
          :class="type === 'income' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
          @click="type = 'income'"
        >
          <i class="fa-solid fa-arrow-down-to-bracket text-xs"></i>
          Pemasukan
        </button>
      </div>
    </div>

    <!-- Category Name -->
    <BaseInput
      id="category-name"
      v-model="name"
      label="Nama Kategori"
      placeholder="Masukkan nama kategori (misal: Makanan, Gaji)"
      :error="error"
      required
    />

    <!-- Parent Category Selector -->
    <div v-if="!hasChildren" class="flex flex-col gap-1.5">
      <div class="flex items-center justify-between px-0.5">
        <label class="text-xs font-bold text-slate-400 uppercase tracking-wider select-none">
          Kategori Induk <span class="text-slate-400 font-normal lowercase">(opsional)</span>
        </label>
        <button
          v-if="parentId"
          type="button"
          class="text-[11px] text-slate-400 hover:text-rose-500 font-medium transition-colors"
          @click="parentId = null"
        >
          Hapus Induk (Jadikan Utama)
        </button>
      </div>

      <select
        v-model="parentId"
        class="w-full border border-slate-100 hover:border-slate-200 focus:border-brand-500 focus:ring-brand-100 focus:ring-2 p-3.5 rounded-2xl text-sm font-semibold text-slate-700 bg-slate-50/50 hover:bg-slate-100/30 transition-all focus:outline-none focus:bg-white cursor-pointer"
      >
        <option :value="null">-- Kategori Utama (Tanpa Induk) --</option>
        <option
          v-for="parent in availableParents"
          :key="parent.id"
          :value="parent.id"
        >
          📁 {{ parent.name }}
        </option>
      </select>

      <div v-if="parentId" class="flex items-center justify-between mt-1 px-1 flex-wrap gap-2">
        <span class="text-[11px] text-slate-500">
          Akan menjadi sub-kategori dari <strong class="text-slate-700">{{ parentObj?.name }}</strong>
        </span>
        <button
          type="button"
          class="text-[11px] text-brand-600 font-semibold hover:underline inline-flex items-center gap-1"
          @click="inheritFromParent"
        >
          <i class="fa-solid fa-wand-magic-sparkles text-[10px]"></i>
          Samakan Icon & Warna
        </button>
      </div>
    </div>

    <div
      v-else
      class="p-3 bg-amber-50 rounded-2xl border border-amber-200/60 text-xs text-amber-700 flex items-center gap-2"
    >
      <i class="fa-solid fa-circle-info text-sm"></i>
      <span>Kategori ini memiliki sub-kategori aktif, sehingga berstatus sebagai Kategori Utama.</span>
    </div>

    <!-- Icon Selector -->
    <div class="flex flex-col gap-2">
      <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Ikon</span>
      <CategoryIconPicker
        v-model="icon"
        :selected-color="color"
        :category-type="type"
      />
    </div>

    <!-- Color Selector -->
    <div class="flex flex-col gap-2">
      <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Warna</span>
      <CategoryColorPicker v-model="color" />
    </div>

    <!-- Live Preview -->
    <div class="flex flex-col gap-2">
      <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Pratinjau</span>
      <div class="bg-white rounded-2xl p-4 border border-slate-100/80 flex items-center gap-3.5">
        <div
          class="w-12 h-12 rounded-2xl flex items-center justify-center text-lg shrink-0"
          :style="{ backgroundColor: color + '18', color: color }"
        >
          <i :class="`fa-solid ${icon}`"></i>
        </div>
        <div class="flex flex-col min-w-0">
          <div class="flex items-center gap-2">
            <span class="text-sm font-bold text-slate-800 truncate">{{ name || 'Nama Kategori' }}</span>
            <CategoryTypeBadge :type="type" />
          </div>
          <span class="text-xs text-slate-400 font-medium mt-0.5">
            <span v-if="parentObj" class="text-brand-600 font-semibold">Sub dari {{ parentObj.name }} • </span>
            {{ type === 'income' ? 'Pemasukan' : 'Pengeluaran' }}
          </span>
        </div>
      </div>
    </div>

    <!-- Submit Button -->
    <BaseButton
      type="submit"
      variant="primary"
      size="md"
      full-width
      :loading="loading"
    >
      {{ submitText }}
    </BaseButton>
  </form>
</template>
