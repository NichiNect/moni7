<script setup lang="ts">
import { highlightKeyword } from '@/helpers/search.helper'

defineProps<{
  suggestions: string[]
  query: string
}>()

const emit = defineEmits<{
  (e: 'select', suggestion: string): void
}>()
</script>

<template>
  <div v-if="suggestions.length > 0" class="flex flex-col bg-white rounded-2xl border border-slate-200/80 shadow-soft-md overflow-hidden my-2">
    <div class="px-3.5 py-2 text-[11px] font-semibold text-slate-400 bg-slate-50 border-b border-slate-100 flex items-center gap-1.5">
      <i class="fa-solid fa-lightbulb text-amber-500 text-[10px]"></i>
      Saran Pencarian
    </div>
    <ul class="divide-y divide-slate-100 max-h-56 overflow-y-auto no-scrollbar">
      <li
        v-for="(suggestion, idx) in suggestions"
        :key="idx"
        class="px-3.5 py-2.5 flex items-center justify-between text-xs text-slate-700 hover:bg-brand-50/70 hover:text-brand-700 transition-colors cursor-pointer group"
        @click="emit('select', suggestion)"
      >
        <div class="flex items-center gap-2.5 min-w-0">
          <i class="fa-solid fa-magnifying-glass text-slate-400 group-hover:text-brand-500 text-[11px] flex-shrink-0"></i>
          <!-- eslint-disable-next-line vue/no-v-html -->
          <span class="truncate" v-html="highlightKeyword(suggestion, query)"></span>
        </div>
        <i class="fa-solid fa-arrow-right text-[10px] text-slate-300 group-hover:text-brand-400 group-hover:translate-x-0.5 transition-all"></i>
      </li>
    </ul>
  </div>
</template>
