<script setup lang="ts">
defineProps<{
  totalAccounts: number
  totalTransactions: number
  activeGoals: number
  activeLoans: number
}>()
</script>

<template>
  <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
    <!-- Accounts Stat -->
    <NuxtLink
      to="/profile/settings/accounts"
      class="bg-white p-3.5 rounded-2xl border border-slate-100/80 shadow-soft-xs hover:border-brand-200 hover:shadow-soft-sm transition-all duration-200 flex flex-col justify-between group"
    >
      <div class="flex items-center justify-between mb-2">
        <span class="text-[11px] font-semibold text-slate-500 group-hover:text-brand-600 transition-colors">Akun & Dompet</span>
        <div class="w-7 h-7 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xs group-hover:scale-110 transition-transform">
          <i class="fa-solid fa-wallet"></i>
        </div>
      </div>
      <div class="flex items-baseline gap-1">
        <span class="text-xl font-black text-slate-800 tracking-tight">{{ totalAccounts }}</span>
        <span class="text-[10px] text-slate-400 font-medium">terdaftar</span>
      </div>
    </NuxtLink>

    <!-- Transactions Stat -->
    <NuxtLink
      to="/transactions"
      class="bg-white p-3.5 rounded-2xl border border-slate-100/80 shadow-soft-xs hover:border-brand-200 hover:shadow-soft-sm transition-all duration-200 flex flex-col justify-between group"
    >
      <div class="flex items-center justify-between mb-2">
        <span class="text-[11px] font-semibold text-slate-500 group-hover:text-brand-600 transition-colors">Total Catatan</span>
        <div class="w-7 h-7 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xs group-hover:scale-110 transition-transform">
          <i class="fa-solid fa-receipt"></i>
        </div>
      </div>
      <div class="flex items-baseline gap-1">
        <span class="text-xl font-black text-slate-800 tracking-tight">{{ totalTransactions }}</span>
        <span class="text-[10px] text-slate-400 font-medium">transaksi</span>
      </div>
    </NuxtLink>

    <!-- Active Goals Stat -->
    <NuxtLink
      to="/goals"
      class="bg-white p-3.5 rounded-2xl border border-slate-100/80 shadow-soft-xs hover:border-brand-200 hover:shadow-soft-sm transition-all duration-200 flex flex-col justify-between group"
    >
      <div class="flex items-center justify-between mb-2">
        <span class="text-[11px] font-semibold text-slate-500 group-hover:text-brand-600 transition-colors">Target Aktif</span>
        <div class="w-7 h-7 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xs group-hover:scale-110 transition-transform">
          <i class="fa-solid fa-bullseye"></i>
        </div>
      </div>
      <div class="flex items-baseline gap-1">
        <span class="text-xl font-black text-slate-800 tracking-tight">{{ activeGoals }}</span>
        <span class="text-[10px] text-slate-400 font-medium">impian</span>
      </div>
    </NuxtLink>

    <!-- Active Loans Stat -->
    <NuxtLink
      to="/loans"
      class="bg-white p-3.5 rounded-2xl border border-slate-100/80 shadow-soft-xs hover:border-brand-200 hover:shadow-soft-sm transition-all duration-200 flex flex-col justify-between group"
    >
      <div class="flex items-center justify-between mb-2">
        <span class="text-[11px] font-semibold text-slate-500 group-hover:text-brand-600 transition-colors">Hutang / Piutang</span>
        <div class="w-7 h-7 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xs group-hover:scale-110 transition-transform">
          <i class="fa-solid fa-handshake"></i>
        </div>
      </div>
      <div class="flex items-baseline gap-1">
        <span class="text-xl font-black text-slate-800 tracking-tight">{{ activeLoans }}</span>
        <span class="text-[10px] text-slate-400 font-medium">berjalan</span>
      </div>
    </NuxtLink>
  </div>
</template>
