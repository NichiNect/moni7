<script setup lang="ts">
import type { MonthlyComparisonData } from '@/services/transaction.service'
import { formatCurrency } from '@/helpers/currency.helper'
import moment from 'moment'
import 'moment/locale/id'

moment.locale('id')

defineProps<{
  comparison: MonthlyComparisonData
}>()

const currentMonthName = computed(() => moment().format('MMMM'))
const previousMonthName = computed(() => moment().subtract(1, 'month').format('MMMM'))
</script>

<template>
  <div class="bg-white rounded-3xl p-5 shadow-soft-sm border border-slate-100/80 flex flex-col gap-4">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xs">
          <i class="fa-solid fa-chart-simple"></i>
        </div>
        <div>
          <h3 class="text-sm font-bold text-slate-800">Komparasi Bulanan</h3>
          <span class="text-[10px] text-slate-400 font-medium block">
            {{ currentMonthName }} vs {{ previousMonthName }}
          </span>
        </div>
      </div>

      <NuxtLink
        to="/reports"
        class="text-xs font-bold text-brand-500 hover:text-brand-600 transition-colors flex items-center gap-1"
      >
        <span>Laporan</span>
        <i class="fa-solid fa-chevron-right text-[10px]"></i>
      </NuxtLink>
    </div>

    <!-- 2 Comparison Cards: Income vs Expense -->
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <!-- Income Comparison Card -->
      <div class="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100 flex flex-col justify-between gap-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-semibold text-slate-600">Pemasukan</span>
          <!-- Trend Badge: Increase -> Green, Decrease -> Red -->
          <span
            class="text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1"
            :class="comparison.incomeDiff >= 0 ? 'bg-emerald-100/80 text-emerald-700' : 'bg-rose-100/80 text-rose-700'"
          >
            <i :class="comparison.incomeDiff >= 0 ? 'fa-solid fa-arrow-trend-up' : 'fa-solid fa-arrow-trend-down'"></i>
            <span>{{ comparison.incomeDiff >= 0 ? '+' : '' }}{{ comparison.incomeDiffPercentage }}%</span>
          </span>
        </div>

        <div>
          <div class="text-base font-extrabold text-slate-900">
            {{ formatCurrency(comparison.currentMonthIncome) }}
          </div>
          <div class="text-[11px] text-slate-400 flex items-center justify-between mt-0.5">
            <span>Bln lalu: {{ formatCurrency(comparison.previousMonthIncome) }}</span>
            <span
              class="font-semibold"
              :class="comparison.incomeDiff >= 0 ? 'text-emerald-600' : 'text-rose-600'"
            >
              {{ comparison.incomeDiff >= 0 ? '+' : '' }}{{ formatCurrency(comparison.incomeDiff) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Expense Comparison Card -->
      <div class="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100 flex flex-col justify-between gap-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-semibold text-slate-600">Pengeluaran</span>
          <!-- Trend Badge: Increase -> Green, Decrease -> Red -->
          <span
            class="text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1"
            :class="comparison.expenseDiff >= 0 ? 'bg-emerald-100/80 text-emerald-700' : 'bg-rose-100/80 text-rose-700'"
          >
            <i :class="comparison.expenseDiff >= 0 ? 'fa-solid fa-arrow-trend-up' : 'fa-solid fa-arrow-trend-down'"></i>
            <span>{{ comparison.expenseDiff >= 0 ? '+' : '' }}{{ comparison.expenseDiffPercentage }}%</span>
          </span>
        </div>

        <div>
          <div class="text-base font-extrabold text-slate-900">
            {{ formatCurrency(comparison.currentMonthExpense) }}
          </div>
          <div class="text-[11px] text-slate-400 flex items-center justify-between mt-0.5">
            <span>Bln lalu: {{ formatCurrency(comparison.previousMonthExpense) }}</span>
            <span
              class="font-semibold"
              :class="comparison.expenseDiff >= 0 ? 'text-emerald-600' : 'text-rose-600'"
            >
              {{ comparison.expenseDiff >= 0 ? '+' : '' }}{{ formatCurrency(comparison.expenseDiff) }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
