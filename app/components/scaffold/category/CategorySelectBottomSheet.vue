<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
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
    // Ambil 30 transaksi terakhir untuk mencari category_id unik
    const recentTx = await getTransactions(activeUser.value.id, { limit: 30 })
    
    // Urutkan dan ambil category_id yang unik sesuai urutan transaksi terbaru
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

// Emit event when tab is changed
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

// Search filtered categories
const filteredCategories = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  if (!query) return tabCategories.value
  return tabCategories.value.filter((c) => c.name.toLowerCase().includes(query))
})

// Recent categories: urutkan berdasarkan yang ada di IndexedDB, fallback ke kategori tab jika belum ada transaksi
const recentCategories = computed(() => {
  if (recentCategoryIds.value.length > 0) {
    const list: CategoryInterface[] = []
    // Masukkan kategori berdasarkan urutan recentCategoryIds yang cocok dengan tipe tab aktif
    for (const id of recentCategoryIds.value) {
      const found = tabCategories.value.find((c) => c.id === id)
      if (found && !list.some((item) => item.id === found.id)) {
        list.push(found)
      }
      if (list.length >= 8) break
    }
    if (list.length > 0) return list
  }

  // Fallback jika user belum memiliki riwayat transaksi: ambil 5 kategori teratas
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

      <!-- Daftar Kategori -->
      <div class="flex flex-col gap-2 pt-1">
        <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          Daftar Kategori
        </span>

        <!-- Empty State -->
        <div v-if="filteredCategories.length === 0" class="py-8 text-center flex flex-col items-center justify-center gap-2">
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

        <!-- Category Item Rows -->
        <div v-else class="flex flex-col gap-1.5">
          <button
            v-for="cat in filteredCategories"
            :key="cat.id"
            type="button"
            class="flex items-center justify-between p-3 rounded-2xl hover:bg-slate-50 active:bg-slate-100/80 transition-all text-left group"
            :class="cat.id === modelValue ? 'bg-brand-50/60 ring-1 ring-brand-500/20' : ''"
            @click="handleSelect(cat)"
          >
            <div class="flex items-center gap-3.5 min-w-0">
              <!-- Icon Circle -->
              <div
                class="w-10 h-10 rounded-2xl flex items-center justify-center text-sm shrink-0 transition-transform group-hover:scale-105"
                :style="{
                  backgroundColor: (cat.color || '#3b82f6') + '18',
                  color: cat.color || '#3b82f6'
                }"
              >
                <i :class="`fa-solid ${cat.icon}`"></i>
              </div>

              <!-- Name -->
              <div class="flex flex-col min-w-0">
                <span
                  class="text-sm font-bold truncate"
                  :class="cat.id === modelValue ? 'text-brand-600' : 'text-slate-800'"
                >
                  {{ cat.name }}
                </span>
                <span class="text-[10px] text-slate-400 font-medium">
                  {{ cat.type === 'income' ? 'Pemasukan' : 'Pengeluaran' }}
                </span>
              </div>
            </div>

            <!-- Checkmark if selected -->
            <div
              v-if="cat.id === modelValue"
              class="w-6 h-6 rounded-full bg-brand-500 text-white flex items-center justify-center text-[10px] shrink-0 shadow-sm"
            >
              <i class="fa-solid fa-check"></i>
            </div>
            <div
              v-else
              class="w-6 h-6 flex items-center justify-center text-slate-300 group-hover:text-slate-400 text-xs shrink-0"
            >
              <i class="fa-solid fa-chevron-right"></i>
            </div>
          </button>
        </div>
      </div>
    </div>
  </BaseBottomSheet>
</template>
