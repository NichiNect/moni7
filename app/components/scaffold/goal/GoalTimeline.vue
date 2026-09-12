<script setup lang="ts">
import type { GoalTimelineEvent } from '@/models/goal.model'
import moment from 'moment'

defineProps<{
  timeline: GoalTimelineEvent[]
  color?: string
}>()
</script>

<template>
  <div class="bg-white rounded-3xl p-5 shadow-soft-sm border border-slate-100/50 flex flex-col gap-3.5">
    <div class="flex items-center gap-2">
      <div class="w-7 h-7 rounded-xl bg-blue-50 text-blue-500 flex items-center justify-center text-xs">
        <i class="fa-solid fa-timeline"></i>
      </div>
      <span class="text-xs font-bold text-slate-800">Timeline Target</span>
    </div>

    <!-- Timeline List -->
    <div class="relative pl-5 flex flex-col gap-4 border-l-2 border-slate-100 ml-2 py-1">
      <div
        v-for="(event, idx) in timeline"
        :key="idx"
        class="relative flex flex-col gap-0.5"
      >
        <!-- Dot / Icon Indicator on vertical line -->
        <div
          class="absolute -left-[27px] top-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[9px] text-white shadow-xs"
          :style="{
            backgroundColor: event.type === 'completed' ? '#10b981' : (color || '#3b82f6')
          }"
        >
          <i :class="`fa-solid ${event.icon}`"></i>
        </div>

        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold text-slate-800">{{ event.title }}</span>
          <span class="text-[10px] text-slate-400 font-medium">
            {{ moment(event.date).format('DD MMM YYYY, HH:mm') }}
          </span>
        </div>

        <p class="text-[11px] text-slate-500 font-medium leading-relaxed">
          {{ event.description }}
        </p>
      </div>
    </div>
  </div>
</template>
