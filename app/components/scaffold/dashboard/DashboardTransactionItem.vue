<script setup lang="ts">
import type { TransactionInterface } from '@/models/transaction.model'
import type { CategoryInterface } from '@/models/category.model'
import type { AccountInterface } from '@/models/account.model'
import TransactionAmount from '@/components/scaffold/transaction/TransactionAmount.vue'
import moment from 'moment'
import 'moment/locale/id'

moment.locale('id')

const props = defineProps<{
  transaction: TransactionInterface
  category?: CategoryInterface | null
  account?: AccountInterface | null
}>()

const formattedDate = computed(() => {
  const dateMoment = moment(props.transaction.transaction_date)
  if (dateMoment.isSame(moment(), 'day')) return 'Hari ini'
  if (dateMoment.isSame(moment().subtract(1, 'day'), 'day')) return 'Kemarin'
  return dateMoment.format('DD MMM YYYY')
})
</script>

<template>
  <NuxtLink
    :to="`/transactions/${transaction.id}`"
    class="flex items-center justify-between p-3.5 rounded-2xl hover:bg-slate-50 active:bg-slate-100 transition-all duration-150 group"
  >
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
          {{ transaction.description || category?.name || 'Transaksi' }}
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
        :amount="transaction.amount"
        :type="transaction.type"
        size="sm"
      />
    </div>
  </NuxtLink>
</template>
