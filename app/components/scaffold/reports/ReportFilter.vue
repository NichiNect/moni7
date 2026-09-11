<script setup lang="ts">
import moment from 'moment'
import type { AccountInterface } from '@/models/account.model'
import type { CategoryInterface } from '@/models/category.model'

export type ReportPeriod = 'this_month' | 'last_month' | 'last_3_months' | 'last_6_months' | 'this_year' | 'custom'

interface PeriodOption {
  value: ReportPeriod
  label: string
  icon: string
}

const periodOptions: PeriodOption[] = [
  { value: 'this_month', label: 'Bulan Ini', icon: 'fa-calendar-day' },
  { value: 'last_month', label: 'Bulan Lalu', icon: 'fa-calendar-minus' },
  { value: 'last_3_months', label: '3 Bulan', icon: 'fa-calendar-week' },
  { value: 'last_6_months', label: '6 Bulan', icon: 'fa-calendar' },
  { value: 'this_year', label: 'Tahun Ini', icon: 'fa-calendar-days' }
]

interface Props {
  modelValue: ReportPeriod
  selectedAccountId?: number
  selectedCategoryId?: number
  accounts?: AccountInterface[]
  categories?: CategoryInterface[]
}

const props = withDefaults(defineProps<Props>(), {
  selectedAccountId: undefined,
  selectedCategoryId: undefined,
  accounts: () => [],
  categories: () => []
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: ReportPeriod): void
  (e: 'date-range-change', start: number, end: number): void
  (e: 'update:selectedAccountId', accountId?: number): void
  (e: 'update:selectedCategoryId', categoryId?: number): void
}>()

// Custom date range refs
const customStart = ref(moment().startOf('month').format('YYYY-MM-DD'))
const customEnd = ref(moment().format('YYYY-MM-DD'))
const showCustomPicker = ref(false)
const showAdvancedFilters = ref(false)

/**
 * Compute date range label text for the selected period
 */
const dateRangeLabel = computed(() => {
  const range = getDateRange(props.modelValue)
  if (!range) return ''
  const startStr = moment(range.start).format('DD MMM YYYY')
  const endStr = moment(range.end).format('DD MMM YYYY')
  return `${startStr} — ${endStr}`
})

/**
 * Get date range from the period
 */
function getDateRange(period: ReportPeriod): { start: number; end: number } | null {
  const now = moment()
  switch (period) {
    case 'this_month':
      return { start: now.clone().startOf('month').valueOf(), end: now.clone().endOf('month').valueOf() }
    case 'last_month':
      return {
        start: now.clone().subtract(1, 'month').startOf('month').valueOf(),
        end: now.clone().subtract(1, 'month').endOf('month').valueOf()
      }
    case 'last_3_months':
      return {
        start: now.clone().subtract(2, 'months').startOf('month').valueOf(),
        end: now.clone().endOf('month').valueOf()
      }
    case 'last_6_months':
      return {
        start: now.clone().subtract(5, 'months').startOf('month').valueOf(),
        end: now.clone().endOf('month').valueOf()
      }
    case 'this_year':
      return { start: now.clone().startOf('year').valueOf(), end: now.clone().endOf('year').valueOf() }
    case 'custom':
      if (customStart.value && customEnd.value) {
        return {
          start: moment(customStart.value).startOf('day').valueOf(),
          end: moment(customEnd.value).endOf('day').valueOf()
        }
      }
      return null
  }
}

function selectPeriod(period: ReportPeriod) {
  emit('update:modelValue', period)
  if (period === 'custom') {
    showCustomPicker.value = !showCustomPicker.value
    if (customStart.value && customEnd.value) {
      const range = getDateRange('custom')
      if (range) {
        emit('date-range-change', range.start, range.end)
      }
    }
    return
  }
  showCustomPicker.value = false
  const range = getDateRange(period)
  if (range) {
    emit('date-range-change', range.start, range.end)
  }
}

function applyCustomRange() {
  if (!customStart.value || !customEnd.value) return
  const range = getDateRange('custom')
  if (range) {
    emit('date-range-change', range.start, range.end)
  }
}

function handleAccountChange(event: Event) {
  const val = (event.target as HTMLSelectElement).value
  emit('update:selectedAccountId', val ? Number(val) : undefined)
}

function handleCategoryChange(event: Event) {
  const val = (event.target as HTMLSelectElement).value
  emit('update:selectedCategoryId', val ? Number(val) : undefined)
}

const hasActiveFilter = computed(() => {
  return props.selectedAccountId !== undefined || props.selectedCategoryId !== undefined
})

function resetFilters() {
  emit('update:selectedAccountId', undefined)
  emit('update:selectedCategoryId', undefined)
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <!-- Row 1: Period Pills Carousel (Bulan Ini, Bulan Lalu, 3 Bulan, 6 Bulan, Tahun Ini) & Filter Akun -->
    <div class="flex items-center gap-2">
      <div class="flex-1 flex items-center gap-1 overflow-x-auto pb-1 scrollbar-hide py-0.5">
        <button
          v-for="opt in periodOptions"
          :key="opt.value"
          type="button"
          class="report-filter-pill shrink-0"
          :class="{ active: modelValue === opt.value }"
          @click="selectPeriod(opt.value)"
        >
          <i :class="`fa-solid ${opt.icon}`" class="text-[10px]"></i>
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- Row 2: Date Range Detail (Left) + Custom Button (Right) -->
    <div class="flex items-center justify-between gap-2 px-1">
      <div v-if="dateRangeLabel" class="flex items-center gap-1.5 text-xs text-slate-600 font-semibold truncate">
        <i class="fa-solid fa-clock text-brand-500 text-[11px] shrink-0"></i>
        <span class="truncate">{{ dateRangeLabel }}</span>
        <span v-if="hasActiveFilter" class="text-brand-700 font-bold bg-brand-100 px-2 py-0.2 rounded-full text-[9px] shrink-0">
          Filter
        </span>
      </div>
      <div v-else></div>

      <!-- Custom Date Range Toggle Button -->
      <button
        type="button"
        class="report-filter-pill shrink-0 text-xs"
        :class="modelValue === 'custom' ? 'active' : 'text-slate-600 border-slate-200'"
        @click="selectPeriod('custom')"
      >
        <i class="fa-solid fa-calendar-days text-[11px]"></i>
        <span>Custom</span>
        <i
          class="fa-solid text-[9px] transition-transform duration-200"
          :class="showCustomPicker ? 'fa-chevron-up' : 'fa-chevron-down'"
        ></i>
      </button>
    </div>

    <!-- Custom Date Picker (only shown when custom is selected) -->
    <div
      v-if="showCustomPicker"
      class="bg-white rounded-3xl p-4 shadow-soft-md border border-brand-100 flex flex-col gap-3.5 animate-slide-down"
    >
      <div class="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div class="flex items-center gap-2">
          <div class="w-7 h-7 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center text-xs">
            <i class="fa-solid fa-calendar-week"></i>
          </div>
          <span class="text-xs font-bold text-slate-800">Tentukan Rentang Tanggal</span>
        </div>
        <span class="text-[10px] text-brand-600 font-semibold bg-brand-50 px-2 py-0.5 rounded-full">
          Filter Kustom
        </span>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div class="flex flex-col gap-1.5">
          <label class="text-[10px] text-slate-500 font-bold uppercase tracking-wider flex items-center gap-1">
            <i class="fa-solid fa-calendar-arrow-down text-emerald-500 text-[10px]"></i>
            Dari Tanggal
          </label>
          <input
            v-model="customStart"
            type="date"
            class="w-full px-3 py-2 text-xs font-semibold text-slate-800 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-brand-200 focus:border-brand-400 outline-none transition-all cursor-pointer"
            @change="applyCustomRange"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label class="text-[10px] text-slate-500 font-bold uppercase tracking-wider flex items-center gap-1">
            <i class="fa-solid fa-calendar-arrow-up text-rose-500 text-[10px]"></i>
            Sampai Tanggal
          </label>
          <input
            v-model="customEnd"
            type="date"
            :min="customStart"
            class="w-full px-3 py-2 text-xs font-semibold text-slate-800 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-brand-200 focus:border-brand-400 outline-none transition-all cursor-pointer"
            @change="applyCustomRange"
          />
        </div>
      </div>

      <div class="flex items-center gap-2 pt-0.5">
        <button
          type="button"
          class="flex-1 py-2.5 text-xs font-bold text-white bg-brand-500 rounded-xl hover:bg-brand-600 active:scale-[0.98] transition-all shadow-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
          :disabled="!customStart || !customEnd"
          @click="applyCustomRange"
        >
          <i class="fa-solid fa-check text-xs"></i>
          <span>Terapkan Rentang</span>
        </button>
      </div>
    </div>

    <!-- Account & Category Advanced Filter Dropdowns -->
    <div
      v-if="showAdvancedFilters"
      class="bg-white rounded-2xl p-4 shadow-soft-sm border border-slate-100/80 flex flex-col gap-3 animate-slide-down"
    >
      <div class="flex items-center justify-between border-b border-slate-50 pb-2">
        <span class="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <i class="fa-solid fa-filter text-brand-500 text-[11px]"></i>
          Filter Akun & Kategori
        </span>
        <button
          v-if="hasActiveFilter"
          type="button"
          class="text-[10px] font-bold text-rose-500 hover:text-rose-600 transition-colors"
          @click="resetFilters"
        >
          Reset Filter
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <!-- Account Dropdown -->
        <div class="flex flex-col gap-1">
          <label class="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">Sumber Akun</label>
          <select
            :value="selectedAccountId ?? ''"
            class="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50/50 text-slate-700 font-medium focus:ring-2 focus:ring-brand-200 focus:border-brand-400 outline-none transition-all"
            @change="handleAccountChange"
          >
            <option value="">Semua Akun / Dompet</option>
            <option v-for="acc in accounts" :key="acc.id" :value="acc.id">
              {{ acc.name }}
            </option>
          </select>
        </div>

        <!-- Category Dropdown -->
        <div class="flex flex-col gap-1">
          <label class="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">Kategori</label>
          <select
            :value="selectedCategoryId ?? ''"
            class="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50/50 text-slate-700 font-medium focus:ring-2 focus:ring-brand-200 focus:border-brand-400 outline-none transition-all"
            @change="handleCategoryChange"
          >
            <option value="">Semua Kategori</option>
            <option v-for="cat in categories" :key="cat.id" :value="cat.id">
              {{ cat.name }} ({{ cat.type === 'income' ? 'Pemasukan' : 'Pengeluaran' }})
            </option>
          </select>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.report-filter-pill {
  @apply flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap
    bg-white text-slate-500 border border-slate-100 shadow-sm
    hover:text-slate-700 hover:border-slate-200
    active:scale-[0.97] transition-all duration-200;
}

.report-filter-pill.active {
  @apply bg-brand-500 text-white border-brand-500 shadow-md;
}

.scrollbar-hide {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.scrollbar-hide::-webkit-scrollbar {
  display: none;
}

@keyframes slide-down {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.animate-slide-down {
  animation: slide-down 0.25s ease-out;
}
</style>
