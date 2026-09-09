<script setup lang="ts">
import { formatCurrency } from '@/helpers/currency.helper'
import moment from 'moment'
import 'moment/locale/id'

moment.locale('id')

defineProps<{
  totalBalance: number
  accountCount: number
}>()

const currentDate = computed(() => {
  return moment().format('dddd, D MMMM YYYY')
})
</script>

<template>
  <div class="bg-gradient-to-br from-brand-600 via-brand-500 to-indigo-600 rounded-3xl p-6 shadow-xl shadow-brand-500/20 text-white flex flex-col justify-between relative overflow-hidden transition-all duration-300">
    <!-- Decorative background glow and shapes -->
    <div class="absolute -right-8 -bottom-8 w-36 h-36 rounded-full bg-white/10 blur-xl pointer-events-none"></div>
    <div class="absolute right-10 -top-8 w-28 h-28 rounded-full bg-white/10 pointer-events-none"></div>
    <div class="absolute -left-6 bottom-4 w-20 h-20 rounded-full bg-brand-400/20 pointer-events-none"></div>

    <!-- Top Row: Date & Account Count Badge -->
    <div class="flex items-center justify-between z-10 mb-4">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-white text-sm shadow-inner">
          <i class="fa-solid fa-wallet"></i>
        </div>
        <div>
          <span class="text-[11px] font-semibold text-white/80 uppercase tracking-wider block">Total Saldo</span>
          <span class="text-[10px] text-white/60 font-medium capitalize block">{{ currentDate }}</span>
        </div>
      </div>

      <!-- Account Count Pill -->
      <NuxtLink
        to="/profile/settings/accounts"
        class="text-xs font-semibold text-white/90 hover:text-white bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-full transition-all duration-200 flex items-center gap-1.5 shadow-sm border border-white/10"
      >
        <span>{{ accountCount }} Sumber Dana</span>
        <i class="fa-solid fa-chevron-right text-[9px] opacity-70"></i>
      </NuxtLink>
    </div>

    <!-- Balance Section -->
    <div class="z-10 mt-1">
      <div class="flex items-baseline gap-1">
        <span class="text-3xl sm:text-4xl font-extrabold tracking-tight drop-shadow-sm">
          {{ formatCurrency(totalBalance) }}
        </span>
      </div>
      <div class="flex items-center gap-2 mt-1.5 text-white/75 text-xs font-medium">
        <span class="inline-flex items-center gap-1">
          <i class="fa-solid fa-shield-halved text-[10px] text-emerald-300"></i>
          Tersimpan aman di perangkat (Offline)
        </span>
      </div>
    </div>
  </div>
</template>
