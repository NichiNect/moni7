<script setup lang="ts">
import type { AccountInterface } from '@/models/account.model'
import { formatCurrency } from '@/helpers/currency.helper'

const props = defineProps<{
  accounts: AccountInterface[]
}>()

const sortedAccounts = computed(() => {
  return [...props.accounts]
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 4)
})

const hasMoreAccounts = computed(() => props.accounts.length > 4)
</script>

<template>
  <div class="flex flex-col gap-3">
    <!-- Header -->
    <div class="flex justify-between items-center px-1">
      <div class="flex items-center gap-2">
        <h3 class="text-sm font-bold text-slate-800">Daftar Akun & Dompet</h3>
        <span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
          {{ accounts.length }}
        </span>
      </div>

      <NuxtLink
        v-if="hasMoreAccounts"
        to="/profile/settings/accounts"
        class="text-xs font-bold text-brand-500 hover:text-brand-600 transition-colors flex items-center gap-1"
      >
        <span>Lihat Semua</span>
        <i class="fa-solid fa-chevron-right text-[10px]"></i>
      </NuxtLink>
    </div>

    <!-- Empty State -->
    <div
      v-if="accounts.length === 0"
      class="bg-white rounded-3xl p-6 text-center border border-dashed border-slate-200"
    >
      <p class="text-xs text-slate-400 mb-2">Belum ada akun atau dompet yang dibuat</p>
      <NuxtLink
        to="/profile/settings/accounts/create"
        class="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700 bg-brand-50 px-3 py-1.5 rounded-xl transition-colors"
      >
        <i class="fa-solid fa-plus text-[11px]"></i>
        <span>Tambah Akun Baru</span>
      </NuxtLink>
    </div>

    <!-- 4 Account Cards Grid -->
    <div v-else class="grid grid-cols-2 gap-3">
      <NuxtLink
        v-for="account in sortedAccounts"
        :key="account.id"
        :to="`/profile/settings/accounts/${account.id}`"
        class="bg-white p-3.5 rounded-2xl border border-slate-100/80 shadow-soft-xs hover:border-brand-200 hover:shadow-soft-sm transition-all duration-200 flex flex-col justify-between group"
      >
        <div class="flex items-center gap-2.5 mb-2">
          <!-- Icon with dynamic color -->
          <div
            class="w-9 h-9 rounded-xl flex items-center justify-center text-sm shrink-0 group-hover:scale-105 transition-transform"
            :style="{
              backgroundColor: (account.color || '#3b82f6') + '15',
              color: account.color || '#3b82f6'
            }"
          >
            <i :class="`fa-solid ${account.icon || 'fa-wallet'}`"></i>
          </div>

          <div class="min-w-0 flex-1">
            <span class="text-xs font-bold text-slate-800 truncate block group-hover:text-brand-600 transition-colors">
              {{ account.name }}
            </span>
            <span class="text-[10px] text-slate-400 capitalize block">
              {{ account.type || 'Tunai' }}
            </span>
          </div>
        </div>

        <div class="mt-1">
          <span class="text-sm font-extrabold text-slate-900 block truncate">
            {{ formatCurrency(account.balance) }}
          </span>
        </div>
      </NuxtLink>
    </div>
  </div>
</template>
