<script setup lang="ts">
import { ref, computed } from 'vue'
import BaseBottomSheet from '@/components/base/navigation/BaseBottomSheet.vue'
import BaseButton from '@/components/base/button/BaseButton.vue'
import type { ExportPeriod } from '@/services/csv.service'

export type ExportModuleKey = 'transactions' | 'transfers' | 'accounts' | 'categories' | 'goals' | 'loans'

interface Props {
  show: boolean
  loading?: boolean
}

withDefaults(defineProps<Props>(), {
  loading: false
})

const emit = defineEmits<{
  (e: 'update:show', val: boolean): void
  (
    e: 'export-selected',
    payload: {
      modules: ExportModuleKey[]
      period: ExportPeriod
      startDate?: string
      endDate?: string
    }
  ): void
}>()

// Default: all modules checked for convenience
const selectedModules = ref<ExportModuleKey[]>([
  'transactions',
  'transfers',
  'categories',
  'accounts',
  'goals',
  'loans'
])

const selectedPeriod = ref<ExportPeriod>('1_month')

// Default date values for custom range
const todayStr = new Date().toISOString().slice(0, 10)
const defaultPast = new Date()
defaultPast.setMonth(defaultPast.getMonth() - 1)
const defaultPastStr = defaultPast.toISOString().slice(0, 10)

const customStartDate = ref(defaultPastStr)
const customEndDate = ref(todayStr)

const periods: { id: ExportPeriod; label: string; icon: string }[] = [
  { id: '1_month', label: '1 Bulan', icon: 'fa-calendar-day' },
  { id: '3_months', label: '3 Bulan', icon: 'fa-calendar-week' },
  { id: 'custom', label: 'Pilih Tanggal', icon: 'fa-calendar-days' },
  { id: 'all', label: 'Semua', icon: 'fa-database' }
]

const modules: {
  key: ExportModuleKey
  label: string
  desc: string
  icon: string
  color: string
}[] = [
  {
    key: 'transactions',
    label: 'Transaksi Keuangan',
    desc: 'Berdasarkan filter periode yang dipilih',
    icon: 'fa-receipt',
    color: 'text-brand-500 bg-brand-50'
  },
  {
    key: 'transfers',
    label: 'Riwayat Transfer',
    desc: 'Mutasi antar dompet & transfer pihak ketiga',
    icon: 'fa-arrow-right-arrow-left',
    color: 'text-blue-500 bg-blue-50'
  },
  {
    key: 'categories',
    label: 'Kategori Transaksi',
    desc: 'Seluruh kategori pemasukan & pengeluaran',
    icon: 'fa-tags',
    color: 'text-emerald-500 bg-emerald-50'
  },
  {
    key: 'accounts',
    label: 'Akun / Dompet',
    desc: 'Daftar akun dan saldo berjalan',
    icon: 'fa-wallet',
    color: 'text-indigo-500 bg-indigo-50'
  },
  {
    key: 'goals',
    label: 'Target Impian (Goals)',
    desc: 'Daftar impian, progres tabungan & target',
    icon: 'fa-bullseye',
    color: 'text-purple-500 bg-purple-50'
  },
  {
    key: 'loans',
    label: 'Hutang & Piutang',
    desc: 'Catatan hutang piutang & status jatuh tempo',
    icon: 'fa-handshake',
    color: 'text-amber-500 bg-amber-50'
  }
]

const isAllSelected = computed(() => selectedModules.value.length === modules.length)

function toggleSelectAll() {
  if (isAllSelected.value) {
    selectedModules.value = []
  } else {
    selectedModules.value = modules.map((m) => m.key)
  }
}

function toggleModule(key: ExportModuleKey) {
  const index = selectedModules.value.indexOf(key)
  if (index > -1) {
    selectedModules.value.splice(index, 1)
  } else {
    selectedModules.value.push(key)
  }
}

function handleExportClick() {
  if (selectedModules.value.length === 0) return

  emit('export-selected', {
    modules: [...selectedModules.value],
    period: selectedPeriod.value,
    startDate: selectedPeriod.value === 'custom' ? customStartDate.value : undefined,
    endDate: selectedPeriod.value === 'custom' ? customEndDate.value : undefined
  })
}
</script>

<template>
  <BaseBottomSheet
    :show="show"
    title="Ekspor Data CSV"
    @update:show="$emit('update:show', $event)"
  >
    <div class="flex flex-col gap-4 py-2">
      <!-- Period Selector (Active especially when Transactions is checked) -->
      <div
        class="bg-slate-50 p-3.5 rounded-2xl border transition-colors"
        :class="
          selectedModules.includes('transactions')
            ? 'border-slate-200/80'
            : 'border-slate-100 opacity-60'
        "
      >
        <div class="flex items-center justify-between mb-2">
          <label class="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
            <i class="fa-solid fa-clock-rotate-left mr-1 text-brand-500"></i>
            Periode Data Transaksi
          </label>
          <span
            v-if="!selectedModules.includes('transactions')"
            class="text-[10px] text-slate-400 font-semibold"
          >
            (Transaksi tidak dipilih)
          </span>
        </div>

        <!-- Period Toggle Pills -->
        <div class="grid grid-cols-4 gap-1.5 p-1 bg-white rounded-xl border border-slate-200/60 shadow-xs">
          <button
            v-for="p in periods"
            :key="p.id"
            type="button"
            class="py-1.5 px-1 text-[11px] font-bold rounded-lg transition-all flex flex-col items-center justify-center gap-0.5"
            :class="
              selectedPeriod === p.id
                ? 'bg-brand-500 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100/80'
            "
            @click="selectedPeriod = p.id"
          >
            <i class="fa-solid text-[10px]" :class="p.icon"></i>
            <span>{{ p.label }}</span>
          </button>
        </div>

        <!-- Custom Date Range Inputs -->
        <div
          v-if="selectedPeriod === 'custom'"
          class="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-200/50"
        >
          <div>
            <span class="text-[10px] font-bold text-slate-500 block mb-1">Dari Tanggal</span>
            <input
              v-model="customStartDate"
              type="date"
              class="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <span class="text-[10px] font-bold text-slate-500 block mb-1">Sampai Tanggal</span>
            <input
              v-model="customEndDate"
              type="date"
              class="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-brand-500"
            />
          </div>
        </div>
      </div>

      <!-- Module Checklist Section -->
      <div>
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs font-bold text-slate-700">Pilih Modul yang Ingin Diekspor</span>
          <button
            type="button"
            class="text-[11px] font-bold text-brand-600 hover:text-brand-700 active:scale-95 transition-all"
            @click="toggleSelectAll"
          >
            {{ isAllSelected ? 'Hapus Semua' : 'Pilih Semua' }}
          </button>
        </div>

        <!-- Module Checklist Items -->
        <div class="flex flex-col gap-2">
          <div
            v-for="mod in modules"
            :key="mod.key"
            class="rounded-2xl p-3 border transition-all cursor-pointer select-none flex items-center justify-between"
            :class="
              selectedModules.includes(mod.key)
                ? 'bg-brand-50/25 border-brand-300 shadow-soft-sm'
                : 'bg-white border-slate-200/70 hover:border-slate-300'
            "
            @click="toggleModule(mod.key)"
          >
            <div class="flex items-center gap-3 min-w-0 pr-2">
              <div
                class="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold flex-shrink-0"
                :class="mod.color"
              >
                <i :class="mod.icon.startsWith('fa-') ? `fa-solid ${mod.icon}` : `fa-solid fa-${mod.icon}`"></i>
              </div>
              <div class="flex flex-col min-w-0">
                <span class="text-xs font-bold text-slate-800 truncate">{{ mod.label }}</span>
                <span class="text-[10px] text-slate-400 truncate">{{ mod.desc }}</span>
              </div>
            </div>

            <!-- Custom Rounded Checkbox -->
            <div
              class="w-6 h-6 rounded-lg flex items-center justify-center transition-all flex-shrink-0"
              :class="
                selectedModules.includes(mod.key)
                  ? 'bg-brand-500 text-white shadow-xs'
                  : 'border-2 border-slate-300 bg-white text-transparent'
              "
            >
              <i class="fa-solid fa-check text-[11px]"></i>
            </div>
          </div>
        </div>
      </div>

      <!-- Single Action Button -->
      <div class="pt-2">
        <BaseButton
          variant="primary"
          class="w-full"
          :loading="loading"
          :disabled="selectedModules.length === 0 || loading"
          @click="handleExportClick"
        >
          <i class="fa-solid fa-file-arrow-down mr-1.5"></i>
          <template v-if="selectedModules.length > 0">
            Ekspor ({{ selectedModules.length }}) Modul Terpilih
          </template>
          <template v-else>
            Pilih Minimal 1 Modul
          </template>
        </BaseButton>
      </div>
    </div>
  </BaseBottomSheet>
</template>
