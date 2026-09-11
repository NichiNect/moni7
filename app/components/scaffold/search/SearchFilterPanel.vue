<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import BaseBottomSheet from '~/components/base/navigation/BaseBottomSheet.vue'
import BaseButton from '~/components/base/button/BaseButton.vue'
import BaseInput from '~/components/base/input/BaseInput.vue'
import type { AccountInterface } from '@/models/account.model'
import type { CategoryInterface } from '@/models/category.model'
import moment from 'moment'

export interface AdvancedFilterState {
  type?: string
  accountId?: number
  categoryId?: number
  status?: string
  startDate?: number
  endDate?: number
  minAmount?: number
  maxAmount?: number
}

const props = withDefaults(
  defineProps<{
    show: boolean
    modelValue: AdvancedFilterState
    accounts?: AccountInterface[]
    categories?: CategoryInterface[]
    statusOptions?: { label: string; value: string }[]
    showDateRange?: boolean
    showAmountRange?: boolean
    showTypeFilter?: boolean
    showCategoryFilter?: boolean
    showAccountFilter?: boolean
    showStatusFilter?: boolean
    typeOptions?: { label: string; value: string }[]
    title?: string
  }>(),
  {
    accounts: () => [],
    categories: () => [],
    statusOptions: () => [],
    showDateRange: true,
    showAmountRange: true,
    showTypeFilter: true,
    showCategoryFilter: true,
    showAccountFilter: true,
    showStatusFilter: false,
    typeOptions: () => [
      { label: 'Semua', value: '' },
      { label: 'Pemasukan', value: 'income' },
      { label: 'Pengeluaran', value: 'expense' }
    ],
    title: 'Filter Lanjutan'
  }
)

const emit = defineEmits<{
  (e: 'update:show', val: boolean): void
  (e: 'update:modelValue', val: AdvancedFilterState): void
  (e: 'apply', val: AdvancedFilterState): void
  (e: 'reset'): void
}>()

// Internal copy of filter state while bottom sheet is open
const localFilter = ref<AdvancedFilterState>({ ...props.modelValue })

// Form string helpers for inputs
const startDateStr = ref('')
const endDateStr = ref('')
const minAmountStr = ref('')
const maxAmountStr = ref('')

const syncFromModel = () => {
  localFilter.value = { ...props.modelValue }
  startDateStr.value = props.modelValue.startDate
    ? moment(props.modelValue.startDate).format('YYYY-MM-DD')
    : ''
  endDateStr.value = props.modelValue.endDate
    ? moment(props.modelValue.endDate).format('YYYY-MM-DD')
    : ''
  minAmountStr.value = props.modelValue.minAmount !== undefined ? String(props.modelValue.minAmount) : ''
  maxAmountStr.value = props.modelValue.maxAmount !== undefined ? String(props.modelValue.maxAmount) : ''
}

watch(() => props.show, (isOpen) => {
  if (isOpen) {
    syncFromModel()
  }
})

const filteredCategories = computed(() => {
  if (!localFilter.value.type) return props.categories
  return props.categories.filter((cat) => cat.type === localFilter.value.type)
})

const handleStartDateChange = (val: string) => {
  startDateStr.value = val
  localFilter.value.startDate = val ? moment(val).startOf('day').valueOf() : undefined
}

const handleEndDateChange = (val: string) => {
  endDateStr.value = val
  localFilter.value.endDate = val ? moment(val).endOf('day').valueOf() : undefined
}

const handleMinAmountChange = (val: string) => {
  minAmountStr.value = val
  const num = parseInt(val.replace(/\D/g, ''), 10)
  localFilter.value.minAmount = isNaN(num) ? undefined : num
}

const handleMaxAmountChange = (val: string) => {
  maxAmountStr.value = val
  const num = parseInt(val.replace(/\D/g, ''), 10)
  localFilter.value.maxAmount = isNaN(num) ? undefined : num
}

const handleApply = () => {
  emit('update:modelValue', { ...localFilter.value })
  emit('apply', { ...localFilter.value })
  emit('update:show', false)
}

const handleReset = () => {
  localFilter.value = {}
  startDateStr.value = ''
  endDateStr.value = ''
  minAmountStr.value = ''
  maxAmountStr.value = ''
  emit('update:modelValue', {})
  emit('reset')
  emit('update:show', false)
}
</script>

<template>
  <BaseBottomSheet
    :show="show"
    :title="title"
    @update:show="emit('update:show', $event)"
  >
    <div class="flex flex-col gap-4 text-left max-h-[75vh] overflow-y-auto no-scrollbar pb-6 px-1">
      <!-- 1. Type Filter Buttons -->
      <div v-if="showTypeFilter && typeOptions.length > 0" class="flex flex-col gap-1.5">
        <label class="text-xs font-semibold text-slate-700">Tipe Transaksi</label>
        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="opt in typeOptions"
            :key="opt.value"
            type="button"
            class="py-2 px-3 text-xs font-semibold rounded-xl border transition-all text-center truncate"
            :class="[
              (localFilter.type || '') === opt.value
                ? 'bg-brand-500 text-white border-brand-500 shadow-sm'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            ]"
            @click="localFilter.type = opt.value || undefined"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <!-- 2. Status Filter (for Loans) -->
      <div v-if="showStatusFilter && statusOptions.length > 0" class="flex flex-col gap-1.5">
        <label class="text-xs font-semibold text-slate-700">Status</label>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="opt in statusOptions"
            :key="opt.value"
            type="button"
            class="py-1.5 px-3 text-xs font-semibold rounded-xl border transition-all text-center"
            :class="[
              (localFilter.status || '') === opt.value
                ? 'bg-brand-500 text-white border-brand-500 shadow-sm'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            ]"
            @click="localFilter.status = opt.value || undefined"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <!-- 3. Account Filter -->
      <div v-if="showAccountFilter && accounts.length > 0" class="flex flex-col gap-1.5">
        <label class="text-xs font-semibold text-slate-700">Akun / Dompet</label>
        <select
          :value="localFilter.accountId || ''"
          class="w-full px-3.5 py-2.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-100 focus:border-brand-500 transition-all"
          @change="(e) => localFilter.accountId = (e.target as HTMLSelectElement).value ? Number((e.target as HTMLSelectElement).value) : undefined"
        >
          <option value="">Semua Akun / Dompet</option>
          <option v-for="acc in accounts" :key="acc.id" :value="acc.id">
            {{ acc.name }}
          </option>
        </select>
      </div>

      <!-- 4. Category Filter -->
      <div v-if="showCategoryFilter && categories.length > 0" class="flex flex-col gap-1.5">
        <label class="text-xs font-semibold text-slate-700">Kategori</label>
        <select
          :value="localFilter.categoryId || ''"
          class="w-full px-3.5 py-2.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-100 focus:border-brand-500 transition-all"
          @change="(e) => localFilter.categoryId = (e.target as HTMLSelectElement).value ? Number((e.target as HTMLSelectElement).value) : undefined"
        >
          <option value="">Semua Kategori</option>
          <option v-for="cat in filteredCategories" :key="cat.id" :value="cat.id">
            {{ cat.name }} ({{ cat.type === 'income' ? 'Pemasukan' : 'Pengeluaran' }})
          </option>
        </select>
      </div>

      <!-- 5. Date Range Filter -->
      <div v-if="showDateRange" class="flex flex-col gap-1.5">
        <label class="text-xs font-semibold text-slate-700">Rentang Tanggal</label>
        <div class="grid grid-cols-2 gap-2">
          <BaseInput
            id="filter-start-date"
            type="date"
            placeholder="Dari"
            :model-value="startDateStr"
            @update:model-value="handleStartDateChange"
          />
          <BaseInput
            id="filter-end-date"
            type="date"
            placeholder="Sampai"
            :model-value="endDateStr"
            @update:model-value="handleEndDateChange"
          />
        </div>
      </div>

      <!-- 6. Amount Range Filter -->
      <div v-if="showAmountRange" class="flex flex-col gap-1.5">
        <label class="text-xs font-semibold text-slate-700">Rentang Nominal (Rp)</label>
        <div class="grid grid-cols-2 gap-2">
          <BaseInput
            id="filter-min-amount"
            type="number"
            placeholder="Min Rp"
            :model-value="minAmountStr"
            @update:model-value="handleMinAmountChange"
          />
          <BaseInput
            id="filter-max-amount"
            type="number"
            placeholder="Max Rp"
            :model-value="maxAmountStr"
            @update:model-value="handleMaxAmountChange"
          />
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 mt-2">
        <BaseButton
          variant="outline"
          size="md"
          @click="handleReset"
        >
          Reset Filter
        </BaseButton>
        <BaseButton
          variant="primary"
          size="md"
          @click="handleApply"
        >
          Terapkan
        </BaseButton>
      </div>
    </div>
  </BaseBottomSheet>
</template>
