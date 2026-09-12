<script setup lang="ts">
import { computed } from 'vue'
import type { LoanSummaryData } from '@/services/loan.service'
import { formatCurrency } from '@/helpers/currency.helper'

const props = defineProps<{
  summary: LoanSummaryData
}>()

const netBalanceLabel = computed(() => {
  if (props.summary.netBalance > 0) {
    return `+${formatCurrency(props.summary.netBalance)}`
  }
  if (props.summary.netBalance < 0) {
    return `-${formatCurrency(Math.abs(props.summary.netBalance))}`
  }
  return formatCurrency(0)
})

const netBalanceClass = computed(() => {
  if (props.summary.netBalance > 0) return 'text-emerald-600 font-bold'
  if (props.summary.netBalance < 0) return 'text-amber-600 font-bold'
  return 'text-slate-500 font-medium'
})
</script>

<template>
  <div class="bg-white rounded-3xl p-5 shadow-soft-sm border border-slate-100/80 flex flex-col gap-3.5">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <div class="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xs">
          <i class="fa-solid fa-handshake"></i>
        </div>
        <div>
          <h3 class="text-sm font-bold text-slate-800">Hutang & Piutang</h3>
          <span class="text-[10px] text-slate-400 font-medium block">
            <template v-if="summary.activeCount > 0">
              Posisi Bersih: <span :class="netBalanceClass">{{ netBalanceLabel }}</span> &bull; {{ summary.activeCount }} aktif
            </template>
            <template v-else>
              Semua catatan telah lunas
            </template>
          </span>
        </div>
      </div>

      <NuxtLink
        to="/loans"
        class="text-xs font-bold text-brand-500 hover:text-brand-600 transition-colors flex items-center gap-1"
      >
        <span>Kelola</span>
        <i class="fa-solid fa-chevron-right text-[10px]"></i>
      </NuxtLink>
    </div>

    <!-- 2 Sub-Cards: Piutang vs Hutang -->
    <div class="grid grid-cols-2 gap-3">
      <!-- Piutang Card (Receivable / Asset) -->
      <NuxtLink
        to="/loans?type=receivable"
        class="p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-100/70 flex flex-col justify-between gap-1.5 hover:border-emerald-200 transition-colors cursor-pointer"
      >
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
            <i class="fa-solid fa-arrow-down-left text-[11px] text-emerald-600"></i>
            Piutang
          </span>
          <span
            v-if="summary.receivableCount > 0"
            class="text-[9px] font-extrabold px-1.5 py-0.5 rounded-md bg-emerald-100/80 text-emerald-700"
          >
            {{ summary.receivableCount }} Kontak
          </span>
        </div>

        <div>
          <div class="text-sm sm:text-base font-extrabold text-slate-900 truncate">
            {{ formatCurrency(summary.totalReceivable) }}
          </div>
          <span class="text-[10px] text-slate-400 font-medium block mt-0.5">
            {{ summary.receivableCount > 0 ? 'Uang di orang lain' : 'Tidak ada tagihan' }}
          </span>
        </div>
      </NuxtLink>

      <!-- Hutang Card (Debt / Liability) -->
      <NuxtLink
        to="/loans?type=debt"
        class="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-100/70 flex flex-col justify-between gap-1.5 hover:border-amber-200 transition-colors cursor-pointer"
      >
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-amber-800 flex items-center gap-1.5">
            <i class="fa-solid fa-arrow-up-right text-[11px] text-amber-600"></i>
            Hutang
          </span>
          <span
            v-if="summary.debtCount > 0"
            class="text-[9px] font-extrabold px-1.5 py-0.5 rounded-md bg-amber-100/80 text-amber-700"
          >
            {{ summary.debtCount }} Tagihan
          </span>
        </div>

        <div>
          <div class="text-sm sm:text-base font-extrabold text-slate-900 truncate">
            {{ formatCurrency(summary.totalDebt) }}
          </div>
          <span class="text-[10px] text-slate-400 font-medium block mt-0.5">
            {{ summary.debtCount > 0 ? 'Kewajiban dibayar' : 'Bebas hutang 🎉' }}
          </span>
        </div>
      </NuxtLink>
    </div>

    <!-- Smart Alert Banner if Overdue items exist -->
    <NuxtLink
      v-if="summary.overdueCount > 0"
      to="/loans?status=overdue"
      class="bg-rose-50 border border-rose-200/80 rounded-xl px-3 py-2 flex items-center justify-between text-xs text-rose-700 hover:bg-rose-100/60 transition-colors"
    >
      <div class="flex items-center gap-2">
        <i class="fa-solid fa-circle-exclamation text-rose-500 text-xs flex-shrink-0"></i>
        <span class="font-medium">
          <strong>{{ summary.overdueCount }} catatan</strong> melewati tanggal jatuh tempo!
        </span>
      </div>
      <span class="text-[11px] font-bold text-rose-600 flex items-center gap-1">
        Periksa
        <i class="fa-solid fa-chevron-right text-[9px]"></i>
      </span>
    </NuxtLink>
  </div>
</template>
