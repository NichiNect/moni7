<script setup lang="ts">
import type { GoalContributionItem } from '@/models/goal.model'
import { formatCurrency } from '@/helpers/currency.helper'
import moment from 'moment'

defineProps<{
  contributions: GoalContributionItem[]
  color?: string
}>()
</script>

<template>
  <div class="bg-white rounded-3xl p-5 shadow-soft-sm border border-slate-100/50 flex flex-col gap-3.5">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <div class="w-7 h-7 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xs">
          <i class="fa-solid fa-clock-rotate-left"></i>
        </div>
        <span class="text-xs font-bold text-slate-800">Riwayat Setoran Tabungan</span>
      </div>
      <span class="text-[10px] text-slate-400 font-medium">
        {{ contributions.length }} Catatan
      </span>
    </div>

    <!-- Empty State for contributions -->
    <div
      v-if="contributions.length === 0"
      class="py-6 text-center flex flex-col items-center gap-1.5 text-slate-400"
    >
      <i class="fa-solid fa-receipt text-slate-300 text-2xl"></i>
      <span class="text-xs font-semibold text-slate-500">Belum ada riwayat setoran</span>
      <span class="text-[10px] text-slate-400">Tekan "Tambah Kontribusi" untuk mulai mencatat tabungan</span>
    </div>

    <!-- List of contributions (Newest first) -->
    <div v-else class="flex flex-col divide-y divide-slate-100">
      <div
        v-for="item in contributions"
        :key="item.id"
        class="py-2.5 flex items-center justify-between gap-2 first:pt-1 last:pb-1"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="w-8 h-8 rounded-xl flex items-center justify-center text-xs text-white shadow-xs flex-shrink-0"
            :style="{ backgroundColor: color || '#10b981' }"
          >
            <i class="fa-solid fa-plus text-[10px]"></i>
          </div>

          <div class="flex flex-col min-w-0">
            <span class="text-xs font-bold text-slate-800 truncate">
              {{ item.note || 'Setoran Tabungan' }}
            </span>
            <span class="text-[10px] text-slate-400 font-medium">
              {{ moment(item.date).format('DD MMMM YYYY, HH:mm') }}
            </span>
          </div>
        </div>

        <div class="flex flex-col items-end flex-shrink-0">
          <span class="text-xs font-extrabold text-emerald-600">
            +{{ formatCurrency(item.amount) }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
