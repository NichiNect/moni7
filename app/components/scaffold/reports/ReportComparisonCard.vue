<script setup lang="ts">
import type { MonthlyComparisonData } from '@/services/transaction.service'
import { formatCurrency } from '@/helpers/currency.helper'
import moment from 'moment'
import 'moment/locale/id'

moment.locale('id')

const props = defineProps<{
  comparison: MonthlyComparisonData
}>()

const currentMonthName = computed(() => moment().format('MMMM'))
const previousMonthName = computed(() => moment().subtract(1, 'month').format('MMMM'))

const currentNet = computed(() => props.comparison.currentMonthIncome - props.comparison.currentMonthExpense)
const previousNet = computed(() => props.comparison.previousMonthIncome - props.comparison.previousMonthExpense)
const netDiff = computed(() => currentNet.value - previousNet.value)
const isNetBetter = computed(() => currentNet.value >= previousNet.value)
</script>

<template>
  <div class="bg-white rounded-3xl p-5 shadow-soft-sm border border-slate-100/80 flex flex-col gap-3.5">
    <!-- Header -->
    <div class="flex items-center justify-between border-b border-slate-50 pb-3">
      <div class="flex items-center gap-2.5">
        <div class="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xs">
          <i class="fa-solid fa-chart-line"></i>
        </div>
        <div>
          <h3 class="text-sm font-bold text-slate-800">Komparasi Performa Bulanan</h3>
          <span class="text-[10px] text-slate-400 font-medium block">
            {{ currentMonthName }} vs {{ previousMonthName }}
          </span>
        </div>
      </div>
      <span class="text-[10px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
        Bulan ke Bulan
      </span>
    </div>

    <!-- Rows List: Pemasukan, Pengeluaran, Selisih Bersih -->
    <div class="flex flex-col gap-2.5">
      <!-- 1. Pemasukan Row -->
      <div class="p-3 rounded-2xl bg-slate-50/70 border border-slate-100/80 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-9 h-9 rounded-xl bg-emerald-100/70 text-emerald-700 flex items-center justify-center text-xs shrink-0">
            <i class="fa-solid fa-arrow-down-long"></i>
          </div>
          <div class="flex flex-col min-w-0">
            <span class="text-xs font-bold text-slate-700">Pemasukan</span>
            <span class="text-[10px] text-slate-400 truncate">
              Lalu: {{ formatCurrency(comparison.previousMonthIncome) }}
            </span>
          </div>
        </div>

        <div class="flex flex-col items-end shrink-0">
          <span class="text-sm font-black text-slate-900">
            {{ formatCurrency(comparison.currentMonthIncome) }}
          </span>
          <span
            class="text-[10px] font-bold flex items-center gap-1 mt-0.5"
            :class="comparison.incomeDiff >= 0 ? 'text-emerald-600' : 'text-rose-600'"
          >
            <i :class="comparison.incomeDiff >= 0 ? 'fa-solid fa-arrow-up' : 'fa-solid fa-arrow-down'"></i>
            <span>{{ comparison.incomeDiff >= 0 ? '+' : '' }}{{ comparison.incomeDiffPercentage }}% ({{ formatCurrency(comparison.incomeDiff) }})</span>
          </span>
        </div>
      </div>

      <!-- 2. Pengeluaran Row -->
      <div class="p-3 rounded-2xl bg-slate-50/70 border border-slate-100/80 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-9 h-9 rounded-xl bg-rose-100/70 text-rose-700 flex items-center justify-center text-xs shrink-0">
            <i class="fa-solid fa-arrow-up-long"></i>
          </div>
          <div class="flex flex-col min-w-0">
            <span class="text-xs font-bold text-slate-700">Pengeluaran</span>
            <span class="text-[10px] text-slate-400 truncate">
              Lalu: {{ formatCurrency(comparison.previousMonthExpense) }}
            </span>
          </div>
        </div>

        <div class="flex flex-col items-end shrink-0">
          <span class="text-sm font-black text-slate-900">
            {{ formatCurrency(comparison.currentMonthExpense) }}
          </span>
          <span
            class="text-[10px] font-bold flex items-center gap-1 mt-0.5"
            :class="comparison.expenseDiff <= 0 ? 'text-emerald-600' : 'text-rose-600'"
          >
            <i :class="comparison.expenseDiff <= 0 ? 'fa-solid fa-arrow-down' : 'fa-solid fa-arrow-up'"></i>
            <span>{{ comparison.expenseDiff >= 0 ? '+' : '' }}{{ comparison.expenseDiffPercentage }}% ({{ formatCurrency(comparison.expenseDiff) }})</span>
          </span>
        </div>
      </div>

      <!-- 3. Selisih Bersih Row -->
      <div
        class="p-3 rounded-2xl border flex items-center justify-between gap-3"
        :class="isNetBetter ? 'bg-emerald-50/40 border-emerald-100/80' : 'bg-rose-50/40 border-rose-100/80'"
      >
        <div class="flex items-center gap-2.5 min-w-0">
          <div
            class="w-9 h-9 rounded-xl flex items-center justify-center text-xs shrink-0"
            :class="isNetBetter ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'"
          >
            <i :class="isNetBetter ? 'fa-solid fa-scale-balanced' : 'fa-solid fa-triangle-exclamation'"></i>
          </div>
          <div class="flex flex-col min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="text-xs font-bold text-slate-800">Selisih Bersih</span>
              <span
                class="text-[9px] font-extrabold px-1.5 py-0.2 rounded"
                :class="isNetBetter ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'"
              >
                {{ isNetBetter ? 'Membaik' : 'Menurun' }}
              </span>
            </div>
            <span class="text-[10px] text-slate-400 truncate">
              Lalu: {{ formatCurrency(previousNet) }}
            </span>
          </div>
        </div>

        <div class="flex flex-col items-end shrink-0">
          <span
            class="text-sm font-black"
            :class="currentNet >= 0 ? 'text-emerald-700' : 'text-rose-700'"
          >
            {{ formatCurrency(currentNet) }}
          </span>
          <span
            class="text-[10px] font-bold mt-0.5"
            :class="netDiff >= 0 ? 'text-emerald-600' : 'text-rose-600'"
          >
            {{ netDiff >= 0 ? '+' : '' }}{{ formatCurrency(netDiff) }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
