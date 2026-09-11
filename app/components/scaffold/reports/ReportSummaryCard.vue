<script setup lang="ts">
import { formatCurrency } from '@/helpers/currency.helper'

interface Props {
  totalIncome: number
  totalExpense: number
  netBalance: number
  totalTransactionCount: number
  periodLabel: string
}

defineProps<Props>()
</script>

<template>
  <div class="bg-white rounded-3xl p-5 shadow-soft-sm border border-slate-200/80 flex flex-col gap-4">
    <!-- Period Label -->
    <div class="flex items-center justify-between border-b border-slate-100 pb-3">
      <div class="flex items-center gap-2">
        <div class="w-6 h-6 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center text-xs">
          <i class="fa-solid fa-calendar-day"></i>
        </div>
        <span class="text-xs text-slate-700 font-bold">Ringkasan Periode</span>
      </div>
      <span class="text-[11px] text-slate-600 font-semibold bg-slate-100 px-2.5 py-0.5 rounded-full">{{ periodLabel }}</span>
    </div>

    <!-- Summary Rows -->
    <div class="flex flex-col gap-3">
      <!-- Income -->
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center text-xs">
            <i class="fa-solid fa-arrow-trend-up"></i>
          </div>
          <span class="text-xs text-slate-700 font-semibold">Pemasukan</span>
        </div>
        <span class="text-sm font-black text-emerald-600">{{ formatCurrency(totalIncome) }}</span>
      </div>

      <!-- Expense -->
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center text-xs">
            <i class="fa-solid fa-arrow-trend-down"></i>
          </div>
          <span class="text-xs text-slate-700 font-semibold">Pengeluaran</span>
        </div>
        <span class="text-sm font-black text-rose-600">{{ formatCurrency(totalExpense) }}</span>
      </div>

      <!-- Net Balance Divider -->
      <div class="border-t border-slate-100 pt-3 flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div
            class="w-8 h-8 rounded-xl flex items-center justify-center text-xs"
            :class="netBalance >= 0 ? 'bg-brand-100 text-brand-700' : 'bg-rose-100 text-rose-700'"
          >
            <i :class="netBalance >= 0 ? 'fa-solid fa-scale-balanced' : 'fa-solid fa-triangle-exclamation'"></i>
          </div>
          <span class="text-xs text-slate-900 font-bold">Selisih</span>
        </div>
        <span
          class="text-base font-black"
          :class="netBalance >= 0 ? 'text-brand-600' : 'text-rose-600'"
        >
          {{ netBalance >= 0 ? '' : '-' }}{{ formatCurrency(Math.abs(netBalance)) }}
        </span>
      </div>

      <!-- Transaction Count -->
      <div class="flex items-center justify-between pt-1 border-t border-slate-50">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center text-xs">
            <i class="fa-solid fa-receipt"></i>
          </div>
          <span class="text-xs text-slate-600 font-semibold">Total Transaksi</span>
        </div>
        <span class="text-xs font-black text-slate-800">{{ totalTransactionCount }} transaksi</span>
      </div>
    </div>
  </div>
</template>
