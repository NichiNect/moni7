<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import type { TransactionInterface } from '@/models/transaction.model'
import type { TransferInterface } from '@/models/transfer.model'
import type { CategoryInterface } from '@/models/category.model'
import type { AccountInterface } from '@/models/account.model'
import TransactionCard from '~/components/scaffold/transaction/TransactionCard.vue'
import TransferCard from '~/components/scaffold/transfer/TransferCard.vue'
import TransactionEmptyState from '~/components/scaffold/transaction/TransactionEmptyState.vue'

export interface FeedItem {
  id: string
  kind: 'transaction' | 'transfer'
  date: number
  transaction?: TransactionInterface
  transfer?: TransferInterface
}

const props = withDefaults(defineProps<{
  items: FeedItem[]
  categories: CategoryInterface[]
  accounts: AccountInterface[]
  hasMore?: boolean
  loadingMore?: boolean
  searchQuery?: string
}>(), {
  hasMore: false,
  loadingMore: false,
  searchQuery: ''
})

const emit = defineEmits<{
  (e: 'click', item: FeedItem): void
  (e: 'edit', item: FeedItem): void
  (e: 'delete', item: FeedItem): void
  (e: 'create'): void
  (e: 'load-more'): void
}>()

const getCategory = (categoryId?: number | null) => {
  if (!categoryId) return null
  return props.categories.find((c) => c.id === categoryId) || null
}

const getAccount = (accountId?: number | null) => {
  if (!accountId) return null
  return props.accounts.find((a) => a.id === accountId) || null
}

// Target ref for Infinite Scroll observer
const loadMoreTrigger = ref<globalThis.HTMLElement | null>(null)

let observer: globalThis.IntersectionObserver | null = null

onMounted(() => {
  if (typeof window !== 'undefined' && 'IntersectionObserver' in window) {
    observer = new globalThis.IntersectionObserver((entries) => {
      const target = entries[0]
      if (target?.isIntersecting && props.hasMore && !props.loadingMore) {
        emit('load-more')
      }
    }, { threshold: 0.1 })

    if (loadMoreTrigger.value) {
      observer.observe(loadMoreTrigger.value)
    }
  }
})

onUnmounted(() => {
  if (observer) observer.disconnect()
})
</script>

<template>
  <div>
    <!-- Empty State -->
    <TransactionEmptyState
      v-if="items.length === 0"
      @create="$emit('create')"
    />

    <!-- List -->
    <div v-else class="flex flex-col gap-3">
      <template v-for="item in items" :key="item.id">
        <TransferCard
          v-if="item.kind === 'transfer' && item.transfer"
          :transfer="item.transfer"
          :from-account="getAccount(item.transfer.from_account_id)"
          :to-account="getAccount(item.transfer.to_account_id)"
          :category="getCategory(item.transfer.category_id)"
          :search-query="searchQuery"
          @click="$emit('click', item)"
          @edit="$emit('edit', item)"
          @delete="$emit('delete', item)"
        />
        <TransactionCard
          v-else-if="item.kind === 'transaction' && item.transaction"
          :transaction="item.transaction"
          :category="getCategory(item.transaction.category_id)"
          :account="getAccount(item.transaction.account_id)"
          :search-query="searchQuery"
          @click="$emit('click', item)"
          @edit="$emit('edit', item)"
          @delete="$emit('delete', item)"
        />
      </template>

      <!-- Load More / Infinite Scroll Trigger -->
      <div
        ref="loadMoreTrigger"
        class="py-4 flex justify-center items-center text-xs font-semibold text-slate-400"
      >
        <span v-if="loadingMore" class="flex items-center gap-2">
          <i class="fa-solid fa-spinner animate-spin text-brand-500"></i>
          Memuat lebih banyak...
        </span>
        <span v-else-if="hasMore" class="cursor-pointer hover:text-brand-600" @click="$emit('load-more')">
          Tampilkan Lebih Banyak
        </span>
        <span v-else class="text-[10px] text-slate-300">
          Semua transaksi telah ditampilkan
        </span>
      </div>
    </div>
  </div>
</template>
