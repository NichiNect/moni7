<script setup lang="ts">
import { computed } from 'vue'
import type { TransactionInterface } from '@/models/transaction.model'
import type { TransferInterface } from '@/models/transfer.model'
import type { CategoryInterface } from '@/models/category.model'
import type { AccountInterface } from '@/models/account.model'
import TransactionAmount from '@/components/scaffold/transaction/TransactionAmount.vue'
import { formatCurrency } from '@/helpers/currency.helper'
import moment from 'moment'
import 'moment/locale/id'

moment.locale('id')

export interface DashboardFeedItem {
  id: string
  kind: 'transaction' | 'transfer'
  date: number
  transaction?: TransactionInterface
  transfer?: TransferInterface
}

const props = defineProps<{
  item?: DashboardFeedItem
  transaction?: TransactionInterface
  category?: CategoryInterface | null
  account?: AccountInterface | null
  fromAccount?: AccountInterface | null
  toAccount?: AccountInterface | null
}>()

const isTransfer = computed(() => {
  return props.item?.kind === 'transfer' && !!props.item.transfer
})

const currentTransfer = computed(() => props.item?.transfer)
const currentTx = computed(() => props.item?.transaction || props.transaction)

const targetLink = computed(() => {
  if (isTransfer.value && currentTransfer.value?.id) {
    return `/transaction/transfer?id=${currentTransfer.value.id}`
  }
  if (currentTx.value?.id) {
    return `/transactions/${currentTx.value.id}`
  }
  return '/transactions'
})

const dateTimestamp = computed(() => {
  if (isTransfer.value && currentTransfer.value) {
    return currentTransfer.value.transfer_date
  }
  return currentTx.value?.transaction_date || Date.now()
})

const formattedDate = computed(() => {
  const dateMoment = moment(dateTimestamp.value)
  if (dateMoment.isSame(moment(), 'day')) return 'Hari ini'
  if (dateMoment.isSame(moment().subtract(1, 'day'), 'day')) return 'Kemarin'
  return dateMoment.format('DD MMM YYYY')
})

const transferTitle = computed(() => {
  if (!currentTransfer.value) return 'Transfer'
  if (currentTransfer.value.description) return currentTransfer.value.description
  if (currentTransfer.value.transfer_type === 'internal') {
    return 'Transfer Antar Dompet'
  }
  return `Transfer ke ${currentTransfer.value.recipient_name || 'Orang Lain'}`
})

const transferSubtitle = computed(() => {
  if (!currentTransfer.value) return ''
  const fromName = props.fromAccount?.name || 'Dompet'
  if (currentTransfer.value.transfer_type === 'internal') {
    const toName = props.toAccount?.name || 'Dompet'
    return `${fromName} → ${toName} • ${formattedDate.value}`
  }
  const toRecipient = currentTransfer.value.recipient_name || 'Orang Lain'
  return `${fromName} → ${toRecipient} • ${formattedDate.value}`
})
</script>

<template>
  <NuxtLink
    :to="targetLink"
    class="flex items-center justify-between p-3.5 rounded-2xl hover:bg-slate-50 active:bg-slate-100 transition-all duration-150 group"
  >
    <!-- TRANSFER ITEM -->
    <template v-if="isTransfer && currentTransfer">
      <div class="flex items-center gap-3.5 min-w-0">
        <div
          class="w-11 h-11 rounded-2xl flex items-center justify-center text-base shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-soft-xs"
          :class="currentTransfer.transfer_type === 'internal' ? 'bg-indigo-50 text-indigo-600' : 'bg-blue-50 text-blue-600'"
        >
          <i class="fa-solid fa-arrow-right-arrow-left"></i>
        </div>

        <div class="flex flex-col min-w-0">
          <span class="text-sm font-bold text-slate-800 truncate group-hover:text-indigo-600 transition-colors">
            {{ transferTitle }}
          </span>
          <div class="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium mt-0.5 truncate">
            <span>{{ transferSubtitle }}</span>
          </div>
        </div>
      </div>

      <div class="shrink-0 pl-2 flex flex-col items-end">
        <span class="text-sm font-bold text-slate-700">
          {{ formatCurrency(currentTransfer.amount) }}
        </span>
        <span class="text-[10px] font-semibold text-indigo-500 uppercase tracking-wider">
          Transfer
        </span>
      </div>
    </template>

    <!-- STANDARD TRANSACTION ITEM -->
    <template v-else-if="currentTx">
      <div class="flex items-center gap-3.5 min-w-0">
        <!-- Category Icon -->
        <div
          class="w-11 h-11 rounded-2xl flex items-center justify-center text-base shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-soft-xs"
          :style="{
            backgroundColor: (category?.color || '#94a3b8') + '15',
            color: category?.color || '#64748b'
          }"
        >
          <i :class="`fa-solid ${category?.icon || 'fa-receipt'}`"></i>
        </div>

        <!-- Description, Category, Account & Date -->
        <div class="flex flex-col min-w-0">
          <span class="text-sm font-bold text-slate-800 truncate group-hover:text-brand-600 transition-colors">
            {{ currentTx.description || category?.name || 'Transaksi' }}
          </span>
          <div class="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium mt-0.5 truncate">
            <span>{{ category?.name || 'Kategori' }}</span>
            <span>•</span>
            <span v-if="account" class="text-slate-500 font-semibold">{{ account.name }}</span>
            <span v-if="account">•</span>
            <span>{{ formattedDate }}</span>
          </div>
        </div>
      </div>

      <!-- Amount Badge -->
      <div class="shrink-0 pl-2">
        <TransactionAmount
          :amount="currentTx.amount"
          :type="currentTx.type"
          size="sm"
        />
      </div>
    </template>
  </NuxtLink>
</template>
