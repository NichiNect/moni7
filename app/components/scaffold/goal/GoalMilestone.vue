<script setup lang="ts">
import type { GoalMilestoneItem } from '@/models/goal.model'
import { formatCurrency } from '@/helpers/currency.helper'

interface Props {
  milestones: GoalMilestoneItem[]
  color?: string
}

withDefaults(defineProps<Props>(), {
  color: '#3b82f6'
})
</script>

<template>
  <div class="bg-white rounded-3xl p-5 shadow-soft-sm border border-slate-100/50 flex flex-col gap-3.5">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <div class="w-7 h-7 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center text-xs">
          <i class="fa-solid fa-medal"></i>
        </div>
        <span class="text-xs font-bold text-slate-800">Tahapan Milestone</span>
      </div>
      <span class="text-[10px] text-slate-400 font-medium">Dihitung otomatis</span>
    </div>

    <!-- Milestones 4-step Grid -->
    <div class="grid grid-cols-4 gap-2 pt-1">
      <div
        v-for="item in milestones"
        :key="item.percentage"
        class="flex flex-col items-center text-center p-2.5 rounded-2xl border transition-all duration-200"
        :class="[
          item.reached
            ? 'bg-slate-50/80 border-slate-200/80 shadow-xs'
            : 'bg-white border-dashed border-slate-200/60 opacity-60'
        ]"
      >
        <!-- Icon badge -->
        <div
          class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold mb-1.5 transition-all shadow-xs"
          :style="{
            backgroundColor: item.reached ? (color || '#10b981') : '#f1f5f9',
            color: item.reached ? '#ffffff' : '#94a3b8'
          }"
        >
          <i v-if="item.reached" class="fa-solid fa-check text-[11px]"></i>
          <span v-else class="text-[10px]">{{ item.label }}</span>
        </div>

        <span
          class="text-xs font-extrabold leading-tight"
          :class="item.reached ? 'text-slate-800' : 'text-slate-400'"
        >
          {{ item.label }}
        </span>

        <span class="text-[9px] text-slate-400 font-medium truncate w-full mt-0.5">
          {{ formatCurrency(item.amount) }}
        </span>
      </div>
    </div>
  </div>
</template>
