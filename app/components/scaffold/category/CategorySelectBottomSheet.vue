<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import type { CategoryInterface, CategoryType } from '@/models/category.model'
import BaseBottomSheet from '~/components/base/navigation/BaseBottomSheet.vue'
import { getTransactions } from '@/services/transaction.service'
import { useActiveUser } from '@/composables/useActiveUser'

const props = withDefaults(defineProps<{
  show: boolean
  modelValue?: number
  categories: CategoryInterface[]
  defaultType?: CategoryType
  allowSwitchType?: boolean
}>(), {
  modelValue: undefined,
  defaultType: 'expense',
  allowSwitchType: false
})

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'update:modelValue', id: number): void
  (e: 'select', category: CategoryInterface): void
  (e: 'switch-type', type: CategoryType): void
}>()

const router = useRouter()
const { activeUser } = useActiveUser()
const activeTab = ref<CategoryType>(props.defaultType)
const searchQuery = ref('')
const recentCategoryIds = ref<number[]>([])

// Fetch recent category IDs from actual user transactions in IndexedDB
const loadRecentCategories = async () => {
  if (!activeUser.value?.id) return

  try {
    const recentTx = await getTransactions(activeUser.value.id, { limit: 30 })
    const uniqueIds: number[] = []
    for (const tx of recentTx) {
      if (tx.category_id && !uniqueIds.includes(tx.category_id)) {
        uniqueIds.push(tx.category_id)
      }
    }
    recentCategoryIds.value = uniqueIds
  } catch (err) {
    console.error('Failed to load recent transaction categories:', err)
  }
}

// Reset tab & reload recent categories when sheet opens
watch(() => props.show, (isOpen) => {
  if (isOpen) {
    activeTab.value = props.defaultType
    searchQuery.value = ''
    loadRecentCategories()
  }
})

// Sync activeTab when defaultType changes from parent
watch(() => props.defaultType, (newType) => {
  if (newType) {
    activeTab.value = newType
  }
})

const setTab = (tab: CategoryType) => {
  activeTab.value = tab
  emit('switch-type', tab)
}

onMounted(() => {
  loadRecentCategories()
})

// Categories filtered by active tab
const tabCategories = computed(() => {
  return props.categories.filter((c) => c.type === activeTab.value)
})

interface CategoryGroup {
  parent: CategoryInterface
  children: CategoryInterface[]
}

// Group categories into parent + nested sub-categories
const hierarchicalGroups = computed<CategoryGroup[]>(() => {
  const query = searchQuery.value.trim().toLowerCase()
  const cats = tabCategories.value

  const parents = cats.filter((c) => !c.parent_id)
  const children = cats.filter((c) => !!c.parent_id)

  if (!query) {
    return parents
      .map((p) => ({
        parent: p,
        children: children
          .filter((c) => c.parent_id === p.id)
          .sort((a, b) => a.name.localeCompare(b.name))
      }))
      .sort((a, b) => a.parent.name.localeCompare(b.parent.name))
  }

  // If search query is present, check parent or child matches
  const groups: CategoryGroup[] = []
  for (const p of parents) {
    const parentMatches = p.name.toLowerCase().includes(query)
    const matchingChildren = children.filter(
      (c) => c.parent_id === p.id && c.name.toLowerCase().includes(query)
    )

    if (parentMatches || matchingChildren.length > 0) {
      groups.push({
        parent: p,
        children: parentMatches
          ? children.filter((c) => c.parent_id === p.id)
          : matchingChildren
      })
    }
  }

  return groups.sort((a, b) => a.parent.name.localeCompare(b.parent.name))
})

const recentCategories = computed(() => {
  if (recentCategoryIds.value.length > 0) {
    const list: CategoryInterface[] = []
    for (const id of recentCategoryIds.value) {
      const found = tabCategories.value.find((c) => c.id === id)
      if (found && !list.some((item) => item.id === found.id)) {
        list.push(found)
      }
      if (list.length >= 8) break
    }
    if (list.length > 0) return list
  }

  return tabCategories.value.slice(0, 6)
})

const handleSelect = (category: CategoryInterface) => {
  if (!category.id) return
  emit('update:modelValue', category.id)
  emit('select', category)
  emit('update:show', false)
}

const navigateToManageCategories = () => {
  emit('update:show', false)
  router.push('/profile/settings/categories')
}
</script>

<template>
  <BaseBottomSheet
    :show="show"
    :show-close-button="true"
    @update:show="$emit('update:show', $event)"
  >
    <!-- Custom Header Slot -->
    <template #header>
      <div class="flex items-center justify-between pr-2">
        <h2 class="text-base font-extrabold text-slate-800">Pilih Kategori</h2>
        <button
          type="button"
          class="text-xs font-bold text-brand-500 hover:text-brand-600 active:scale-95 transition-all"
          @click="navigateToManageCategories"
        >
          Atur Kategori
        </button>
      </div>
    </template>

    <div class="flex flex-col gap-4 pb-2">
      <!-- Tabs (Pengeluaran | Pemasukan) -->
      <div v-if="allowSwitchType" class="flex border-b border-slate-100">
        <button
          type="button"
          class="flex-1 pb-2.5 text-xs font-bold text-center border-b-2 transition-all cursor-pointer"
          :class="activeTab === 'expense' ? 'border-brand-500 text-brand-500' : 'border-transparent text-slate-400 hover:text-slate-600'"
          @click="setTab('expense')"
        >
          Pengeluaran
        </button>
        <button
          type="button"
          class="flex-1 pb-2.5 text-xs font-bold text-center border-b-2 transition-all cursor-pointer"
          :class="activeTab === 'income' ? 'border-brand-500 text-brand-500' : 'border-transparent text-slate-400 hover:text-slate-600'"
          @click="setTab('income')"
        >
          Pemasukan
        </button>
      </div>

      <!-- Search Bar -->
      <div class="relative flex items-center">
        <span class="absolute left-3.5 text-slate-400 text-xs">
          <i class="fa-solid fa-magnifying-glass"></i>
        </span>
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Cari kategori..."
          class="w-full pl-9 pr-8 py-2.5 bg-slate-50 border border-slate-200/80 rounded-2xl text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/10 transition-all"
        />
        <button
          v-if="searchQuery"
          type="button"
          class="absolute right-3 w-4 h-4 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-600 flex items-center justify-center text-[9px] transition-colors"
          @click="searchQuery = ''"
        >
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <!-- Terakhir Digunakan (Quick Select Horizontal Row) -->
      <div v-if="!searchQuery && recentCategories.length > 0" class="flex flex-col gap-2 pt-1">
        <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-0.5">
          Terakhir Digunakan
        </span>
        <div class="flex items-center gap-4 overflow-x-auto no-scrollbar py-1 px-1 overscroll-x-contain scroll-smooth">
          <button
            v-for="cat in recentCategories"
            :key="cat.id"
            type="button"
            class="flex flex-col items-center gap-1.5 shrink-0 group focus:outline-none cursor-pointer"
            @click="handleSelect(cat)"
          >
            <!-- Compact Circle Icon (w-10 h-10) -->
            <div
              class="w-10 h-10 rounded-full flex items-center justify-center text-sm transition-all duration-200 group-hover:scale-110 group-active:scale-95 shadow-sm"
              :class="cat.id === modelValue ? 'ring-2 ring-brand-500 ring-offset-2' : ''"
              :style="{
                backgroundColor: (cat.color || '#3b82f6') + '20',
                color: cat.color || '#3b82f6'
              }"
            >
              <i :class="`fa-solid ${cat.icon}`"></i>
            </div>
            <span class="text-[10px] font-semibold text-slate-600 truncate max-w-[58px] text-center tracking-tight">
              {{ cat.name }}
            </span>
          </button>
        </div>
      </div>

      <!-- Daftar Kategori Hierarki -->
      <div class="flex flex-col gap-2 pt-1">
        <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          Daftar Kategori
        </span>

        <!-- Empty State -->
        <div v-if="hierarchicalGroups.length === 0" class="py-8 text-center flex flex-col items-center justify-center gap-2">
          <div class="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 text-base">
            <i class="fa-solid fa-folder-open"></i>
          </div>
          <p class="text-xs font-semibold text-slate-500">Kategori tidak ditemukan</p>
          <button
            type="button"
            class="text-xs font-bold text-brand-500 hover:text-brand-600 mt-1"
            @click="navigateToManageCategories"
          >
            + Tambah Kategori Baru
          </button>
        </div>

        <!-- Hierarchical Category Groups -->
        <div v-else class="flex flex-col gap-2">
          <div
            v-for="group in hierarchicalGroups"
            :key="group.parent.id"
            class="bg-slate-50/50 rounded-2xl border border-slate-100 overflow-hidden"
          >
            <!-- Parent Category Header / Clickable Item -->
            <button
              type="button"
              class="w-full flex items-center justify-between p-3 hover:bg-slate-100/60 active:bg-slate-100 transition-all text-left cursor-pointer"
              :class="group.parent.id === modelValue ? 'bg-brand-50/70 ring-1 ring-brand-500/20' : ''"
              @click="handleSelect(group.parent)"
            >
              <div class="flex items-center gap-3 min-w-0">
                <div
                  class="w-9 h-9 rounded-xl flex items-center justify-center text-sm shrink-0 shadow-sm"
                  :style="{
                    backgroundColor: (group.parent.color || '#3b82f6') + '20',
                    color: group.parent.color || '#3b82f6'
                  }"
                >
                  <i :class="`fa-solid ${group.parent.icon}`"></i>
                </div>
                <div class="flex flex-col min-w-0">
                  <span
                    class="text-sm font-bold truncate"
                    :class="group.parent.id === modelValue ? 'text-brand-600' : 'text-slate-800'"
                  >
                    {{ group.parent.name }}
                  </span>
                  <span v-if="group.children.length > 0" class="text-[10px] text-slate-400 font-medium">
                    {{ group.children.length }} sub-kategori • Klik untuk memilih induk
                  </span>
                </div>
              </div>

              <div
                v-if="group.parent.id === modelValue"
                class="w-5 h-5 rounded-full bg-brand-500 text-white flex items-center justify-center text-[9px] shrink-0 shadow-sm"
              >
                <i class="fa-solid fa-check"></i>
              </div>
              <div
                v-else-if="group.children.length > 0"
                class="text-slate-300 text-xs shrink-0 pr-1"
              >
                <i class="fa-solid fa-chevron-down text-[10px]"></i>
              </div>
            </button>

            <!-- Nested Subcategories -->
            <div
              v-if="group.children.length > 0"
              class="bg-white border-t border-slate-100/70 px-2 py-1.5 flex flex-col gap-1"
            >
              <button
                v-for="sub in group.children"
                :key="sub.id"
                type="button"
                class="flex items-center justify-between py-2 px-2.5 rounded-xl hover:bg-slate-50 transition-all text-left cursor-pointer"
                :class="sub.id === modelValue ? 'bg-brand-50/60 ring-1 ring-brand-500/20' : ''"
                @click="handleSelect(sub)"
              >
                <div class="flex items-center gap-2.5 min-w-0 ml-4">
                  <div
                    class="w-6 h-6 rounded-lg flex items-center justify-center text-[10px] shrink-0"
                    :style="{
                      backgroundColor: (sub.color || group.parent.color || '#3b82f6') + '20',
                      color: sub.color || group.parent.color || '#3b82f6'
                    }"
                  >
                    <i :class="`fa-solid ${sub.icon || group.parent.icon}`"></i>
                  </div>
                  <span
                    class="text-xs font-semibold truncate"
                    :class="sub.id === modelValue ? 'text-brand-600 font-bold' : 'text-slate-700'"
                  >
                    {{ sub.name }}
                  </span>
                </div>

                <div
                  v-if="sub.id === modelValue"
                  class="w-4 h-4 rounded-full bg-brand-500 text-white flex items-center justify-center text-[8px] shrink-0 shadow-sm"
                >
                  <i class="fa-solid fa-check"></i>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </BaseBottomSheet>
</template>
