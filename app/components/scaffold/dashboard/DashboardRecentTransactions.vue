<script setup lang="ts">
import type { CategoryInterface } from '@/models/category.model'
import type { AccountInterface } from '@/models/account.model'
import DashboardTransactionItem, { type DashboardFeedItem } from '@/components/scaffold/dashboard/DashboardTransactionItem.vue'
import DashboardEmptyState from '@/components/scaffold/dashboard/DashboardEmptyState.vue'

const props = withDefaults(defineProps<{
  items?: DashboardFeedItem[]
  categories: CategoryInterface[]
  accounts?: AccountInterface[]
}>(), {
  items: () => [],
  accounts: () => []
})

defineEmits<{
  (e: 'create'): void
}>()

const getCategoryObj = (categoryId?: number | null) => {
  if (!categoryId) return null
  return props.categories.find((c) => c.id === categoryId) || null
}

const getAccountObj = (accountId?: number | null) => {
  if (!accountId) return null
  return props.accounts?.find((a) => a.id === accountId) || null
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <!-- Header -->
    <div class="flex justify-between items-center px-1">
      <div class="flex items-center gap-2">
        <h3 class="text-sm font-bold text-slate-800">Transaksi Terbaru</h3>
        <span v-if="items.length > 0" class="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
          {{ Math.min(items.length, 8) }}
        </span>
      </div>

      <NuxtLink
        v-if="items.length > 0"
        to="/transactions"
        class="text-xs font-bold text-brand-500 hover:text-brand-600 transition-colors flex items-center gap-1"
      >
        <span>Lihat semua</span>
        <i class="fa-solid fa-chevron-right text-[10px]"></i>
      </NuxtLink>
    </div>

    <!-- Empty State -->
    <DashboardEmptyState
      v-if="items.length === 0"
      @create="$emit('create')"
    />

    <!-- Transactions List (Max 8 items) -->
    <div v-else class="bg-white rounded-3xl p-2 shadow-soft-sm border border-slate-100/80 divide-y divide-slate-50">
      <DashboardTransactionItem
        v-for="item in items.slice(0, 8)"
        :key="item.id"
        :item="item"
        :category="item.kind === 'transaction' ? getCategoryObj(item.transaction?.category_id) : getCategoryObj(item.transfer?.category_id)"
        :account="getAccountObj(item.transaction?.account_id)"
        :from-account="getAccountObj(item.transfer?.from_account_id)"
        :to-account="getAccountObj(item.transfer?.to_account_id)"
      />
    </div>
  </div>
</template>
