<script setup lang="ts">
import { formatCurrency } from '@/helpers/currency.helper'
import type { TransferReportSummary } from '@/services/transfer.service'

interface Props {
  summary: TransferReportSummary
}

defineProps<Props>()
</script>

<template>
  <div class="bg-white rounded-3xl p-5 shadow-soft-sm border border-slate-200/80 flex flex-col gap-4">
    <!-- Header -->
    <div class="flex items-center justify-between border-b border-slate-100 pb-3">
      <div class="flex items-center gap-2">
        <div class="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center text-xs">
          <i class="fa-solid fa-arrow-right-arrow-left"></i>
        </div>
        <span class="text-xs text-slate-700 font-bold">Ringkasan Mutasi & Transfer</span>
      </div>
      <span class="text-[11px] font-semibold bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full">
        {{ summary.totalCount }} transfer
      </span>
    </div>

    <!-- Metrics Grid -->
    <div class="flex flex-col gap-3">
      <!-- Mutasi Antar Dompet -->
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xs">
            <i class="fa-solid fa-arrows-rotate"></i>
          </div>
          <div class="flex flex-col">
            <span class="text-xs text-slate-700 font-semibold">Mutasi Antar Dompet</span>
            <span class="text-[10px] text-slate-400 font-medium">{{ summary.internalCount }} kali pindah dana</span>
          </div>
        </div>
        <span class="text-sm font-black text-indigo-600">
          {{ formatCurrency(summary.totalInternalAmount) }}
        </span>
      </div>

      <!-- Transfer Ke Pihak Ketiga -->
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xs">
            <i class="fa-solid fa-paper-plane"></i>
          </div>
          <div class="flex flex-col">
            <span class="text-xs text-slate-700 font-semibold">Transfer Ke Orang Lain</span>
            <span class="text-[10px] text-slate-400 font-medium">{{ summary.externalCount }} kali transfer</span>
          </div>
        </div>
        <span class="text-sm font-black text-blue-600">
          {{ formatCurrency(summary.totalExternalAmount) }}
        </span>
      </div>

      <!-- Total Biaya Admin -->
      <div class="border-t border-slate-100 pt-3 flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xs">
            <i class="fa-solid fa-receipt"></i>
          </div>
          <div class="flex flex-col">
            <span class="text-xs text-slate-900 font-bold">Total Biaya Admin</span>
            <span class="text-[10px] text-slate-400 font-medium">Biaya transfer & potongan fee</span>
          </div>
        </div>
        <span class="text-sm font-black text-amber-600">
          {{ formatCurrency(summary.totalFeeAmount) }}
        </span>
      </div>
    </div>
  </div>
</template>
