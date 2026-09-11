<script setup lang="ts">
import type { SearchHistoryInterface } from '@/models/search-history.model'

withDefaults(
  defineProps<{
    history: SearchHistoryInterface[]
    title?: string
  }>(),
  {
    title: 'Pencarian Terakhir'
  }
)

const emit = defineEmits<{
  (e: 'select', query: string): void
  (e: 'delete', id: number): void
  (e: 'clear-all'): void
}>()
</script>

<template>
  <div v-if="history.length > 0" class="flex flex-col gap-2.5 py-2">
    <!-- Header -->
    <div class="flex items-center justify-between text-xs text-slate-500">
      <span class="font-semibold flex items-center gap-1.5 text-slate-700">
        <i class="fa-solid fa-clock-rotate-left text-brand-500 text-[11px]"></i>
        {{ title }}
      </span>
      <button
        type="button"
        class="text-[11px] font-medium text-slate-400 hover:text-rose-500 transition-colors"
        @click="emit('clear-all')"
      >
        Hapus Semua
      </button>
    </div>

    <!-- Chips Container -->
    <div class="flex flex-wrap gap-2">
      <div
        v-for="item in history"
        :key="item.id || item.query"
        class="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100/90 hover:bg-brand-50 border border-slate-200/60 hover:border-brand-200 text-xs text-slate-700 hover:text-brand-700 transition-all cursor-pointer"
        @click="emit('select', item.query)"
      >
        <span class="max-w-[160px] truncate font-medium">{{ item.query }}</span>
        <button
          v-if="item.id"
          type="button"
          class="w-4 h-4 flex items-center justify-center rounded-full text-slate-400 hover:text-rose-500 hover:bg-white/80 transition-colors text-[10px]"
          aria-label="Hapus kata kunci"
          @click.stop="emit('delete', item.id!)"
        >
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
    </div>
  </div>
</template>
