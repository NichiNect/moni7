<script setup lang="ts">
import type { GoalStatisticsInfo } from '@/models/goal.model'
import { formatCurrency } from '@/helpers/currency.helper'

defineProps<{
  stats: GoalStatisticsInfo
}>()
</script>

<template>
  <div class="bg-white rounded-3xl p-5 shadow-soft-sm border border-slate-100/50 flex flex-col gap-3.5">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <div class="w-7 h-7 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-xs">
          <i class="fa-solid fa-chart-pie"></i>
        </div>
        <span class="text-xs font-bold text-slate-800">Statistik Tabungan</span>
      </div>
      <span class="text-[10px] text-slate-400 font-medium">
        {{ stats.contributionCount }}x Setoran
      </span>
    </div>

    <!-- 2x2 Stats Grid -->
    <div class="grid grid-cols-2 gap-2.5">
      <!-- Rata-rata Kontribusi -->
      <div class="bg-slate-50/80 rounded-2xl p-3 border border-slate-100 flex flex-col gap-0.5">
        <span class="text-[10px] text-slate-400 font-medium">Rata-rata Setor</span>
        <span class="text-xs font-extrabold text-slate-800">
          {{ formatCurrency(stats.averageContribution) }}
        </span>
      </div>

      <!-- Setoran Terbesar -->
      <div class="bg-slate-50/80 rounded-2xl p-3 border border-slate-100 flex flex-col gap-0.5">
        <span class="text-[10px] text-slate-400 font-medium">Setoran Terbesar</span>
        <span class="text-xs font-extrabold text-emerald-600">
          {{ formatCurrency(stats.largestContribution) }}
        </span>
      </div>

      <!-- Sisa yang Dibutuhkan -->
      <div class="bg-slate-50/80 rounded-2xl p-3 border border-slate-100 flex flex-col gap-0.5">
        <span class="text-[10px] text-slate-400 font-medium">Sisa Dibutuhkan</span>
        <span class="text-xs font-extrabold text-slate-700">
          {{ formatCurrency(stats.remainingAmount) }}
        </span>
      </div>

      <!-- Sisa Waktu / Status -->
      <div class="bg-slate-50/80 rounded-2xl p-3 border border-slate-100 flex flex-col gap-0.5">
        <span class="text-[10px] text-slate-400 font-medium">Sisa Waktu</span>
        <span
          v-if="stats.isCompleted"
          class="text-xs font-extrabold text-emerald-600 flex items-center gap-1"
        >
          <i class="fa-solid fa-circle-check text-[10px]"></i>
          Tercapai
        </span>
        <span
          v-else-if="stats.daysRemaining !== null"
          class="text-xs font-extrabold"
          :class="stats.daysRemaining <= 7 ? 'text-amber-600' : 'text-slate-800'"
        >
          {{ stats.daysRemaining }} Hari lagi
        </span>
        <span v-else class="text-xs font-extrabold text-slate-400">
          Tanpa batas
        </span>
      </div>
    </div>
  </div>
</template>
