<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import type { TransactionInterface } from '@/models/transaction.model'
import type { TransferInterface } from '@/models/transfer.model'
import type { CategoryInterface } from '@/models/category.model'
import type { AccountInterface } from '@/models/account.model'
import type { SearchHistoryInterface } from '@/models/search-history.model'
import { getTransactions, deleteTransaction } from '@/services/transaction.service'
import { getTransfers, deleteTransfer } from '@/services/transfer.service'
import { getCategories } from '@/services/category.service'
import { getAccounts } from '@/services/account.service'
import {
  getSearchHistory,
  saveSearchHistory,
  deleteSearchHistoryItem,
  clearSearchHistory,
  getSearchSuggestions
} from '@/services/search.service'
import { useActiveUser } from '@/composables/useActiveUser'
import { useToast } from '@/composables/useToast'
import BaseButton from '@/components/base/button/BaseButton.vue'
import BaseDialog from '@/components/base/feedback/BaseDialog.vue'
import BaseLoading from '@/components/base/feedback/BaseLoading.vue'
import BaseSearch from '@/components/base/input/BaseSearch.vue'
import SearchHistoryList from '@/components/scaffold/search/SearchHistoryList.vue'
import SearchSuggestionList from '@/components/scaffold/search/SearchSuggestionList.vue'
import SearchFilterPanel from '@/components/scaffold/search/SearchFilterPanel.vue'
import type { AdvancedFilterState } from '@/components/scaffold/search/SearchFilterPanel.vue'
import TransactionList, { type FeedItem } from '@/components/scaffold/transaction/TransactionList.vue'
import TransactionDetail from '@/components/scaffold/transaction/TransactionDetail.vue'
import TransferDetail from '@/components/scaffold/transfer/TransferDetail.vue'

const router = useRouter()
const { activeUser } = useActiveUser()
const { showToast } = useToast()

const categories = ref<CategoryInterface[]>([])
const accounts = ref<AccountInterface[]>([])
const allFeedItems = ref<FeedItem[]>([])
const feedItems = ref<FeedItem[]>([])
const loading = ref(true)
const loadingMore = ref(false)
const hasMore = ref(true)
const offset = ref(0)
const LIMIT = 15

// Search & Filter state
const searchQuery = ref('')
const advancedFilter = ref<AdvancedFilterState>({})
const showFilterPanel = ref(false)
const isSearching = ref(false)
const searchHistory = ref<SearchHistoryInterface[]>([])
const suggestions = ref<string[]>([])

// Transaction detail & delete
const selectedTx = ref<TransactionInterface | null>(null)
const showDetailModal = ref(false)
const txToDelete = ref<TransactionInterface | null>(null)
const showDeleteDialog = ref(false)
const deleteLoading = ref(false)

// Transfer detail & delete
const selectedTransfer = ref<TransferInterface | null>(null)
const showTransferDetail = ref(false)
const transferToDelete = ref<TransferInterface | null>(null)
const showDeleteTransferDialog = ref(false)
const deleteTransferLoading = ref(false)

const activeFilterCount = computed(() => {
  let count = 0
  if (advancedFilter.value.type) count++
  if (advancedFilter.value.accountId) count++
  if (advancedFilter.value.categoryId) count++
  if (advancedFilter.value.startDate || advancedFilter.value.endDate) count++
  if (advancedFilter.value.minAmount !== undefined || advancedFilter.value.maxAmount !== undefined) count++
  return count
})

const loadMasterData = async () => {
  if (!activeUser.value?.id) return
  try {
    const [catList, accList] = await Promise.all([
      getCategories(activeUser.value.id),
      getAccounts(activeUser.value.id)
    ])
    categories.value = catList
    accounts.value = accList
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memuat data kategori & akun'
    showToast(msg, 'warning')
  }
}

const refreshHistory = async () => {
  if (!activeUser.value?.id) return
  searchHistory.value = await getSearchHistory(activeUser.value.id, 'transactions')
}

const fetchTransactionsList = async (isReset = true) => {
  if (!activeUser.value?.id) return

  if (isReset) {
    loading.value = true
    offset.value = 0
    hasMore.value = true
  } else {
    loadingMore.value = true
  }

  try {
    const userId = activeUser.value.id
    const filterType = advancedFilter.value.type
    const query = searchQuery.value.trim().toLowerCase()

    let items: FeedItem[] = []

    if (filterType === 'transfer') {
      // 1. Only transfers
      const transfers = await getTransfers(userId, {
        accountId: advancedFilter.value.accountId
      })

      const filtered = transfers.filter((t) => {
        if (query) {
          const matchDesc = t.description?.toLowerCase().includes(query)
          const matchRecipient = t.recipient_name?.toLowerCase().includes(query)
          const fromName = accounts.value.find((a) => a.id === t.from_account_id)?.name.toLowerCase()
          const toName = t.to_account_id ? accounts.value.find((a) => a.id === t.to_account_id)?.name.toLowerCase() : ''
          if (!matchDesc && !matchRecipient && !fromName?.includes(query) && !toName?.includes(query)) {
            return false
          }
        }
        if (advancedFilter.value.startDate && t.transfer_date < advancedFilter.value.startDate) return false
        if (advancedFilter.value.endDate && t.transfer_date > advancedFilter.value.endDate) return false
        if (advancedFilter.value.minAmount !== undefined && t.amount < advancedFilter.value.minAmount) return false
        if (advancedFilter.value.maxAmount !== undefined && t.amount > advancedFilter.value.maxAmount) return false
        if (advancedFilter.value.categoryId && t.category_id !== advancedFilter.value.categoryId) return false
        return true
      })

      items = filtered.map((t) => ({
        id: `tr-${t.id}`,
        kind: 'transfer',
        date: t.transfer_date,
        transfer: t
      }))
    } else if (filterType === 'income' || filterType === 'expense') {
      // 2. Only income or expense
      const txs = await getTransactions(userId, {
        accountId: advancedFilter.value.accountId,
        categoryId: advancedFilter.value.categoryId,
        type: filterType,
        startDate: advancedFilter.value.startDate,
        endDate: advancedFilter.value.endDate,
        minAmount: advancedFilter.value.minAmount,
        maxAmount: advancedFilter.value.maxAmount,
        search: searchQuery.value
      })

      items = txs.map((tx) => ({
        id: `tx-${tx.id}`,
        kind: 'transaction',
        date: tx.transaction_date,
        transaction: tx
      }))
    } else {
      // 3. All (Unified: Income + Expense + Transfers)
      const [txs, transfers] = await Promise.all([
        getTransactions(userId, {
          accountId: advancedFilter.value.accountId,
          categoryId: advancedFilter.value.categoryId,
          startDate: advancedFilter.value.startDate,
          endDate: advancedFilter.value.endDate,
          minAmount: advancedFilter.value.minAmount,
          maxAmount: advancedFilter.value.maxAmount,
          search: searchQuery.value
        }),
        getTransfers(userId, {
          accountId: advancedFilter.value.accountId
        })
      ])

      // Gather linked transaction IDs so we don't display raw duplicates
      const linkedTxIds = new Set<number>()
      transfers.forEach((t) => {
        if (t.fee_transaction_id) linkedTxIds.add(t.fee_transaction_id)
        if (t.expense_transaction_id) linkedTxIds.add(t.expense_transaction_id)
      })

      const filteredTransfers = transfers.filter((t) => {
        if (query) {
          const matchDesc = t.description?.toLowerCase().includes(query)
          const matchRecipient = t.recipient_name?.toLowerCase().includes(query)
          const fromName = accounts.value.find((a) => a.id === t.from_account_id)?.name.toLowerCase()
          const toName = t.to_account_id ? accounts.value.find((a) => a.id === t.to_account_id)?.name.toLowerCase() : ''
          if (!matchDesc && !matchRecipient && !fromName?.includes(query) && !toName?.includes(query)) {
            return false
          }
        }
        if (advancedFilter.value.startDate && t.transfer_date < advancedFilter.value.startDate) return false
        if (advancedFilter.value.endDate && t.transfer_date > advancedFilter.value.endDate) return false
        if (advancedFilter.value.minAmount !== undefined && t.amount < advancedFilter.value.minAmount) return false
        if (advancedFilter.value.maxAmount !== undefined && t.amount > advancedFilter.value.maxAmount) return false
        if (advancedFilter.value.categoryId && t.category_id !== advancedFilter.value.categoryId) return false
        return true
      })

      const transferFeedItems: FeedItem[] = filteredTransfers.map((t) => ({
        id: `tr-${t.id}`,
        kind: 'transfer',
        date: t.transfer_date,
        transfer: t
      }))

      const txFeedItems: FeedItem[] = txs
        .filter((tx) => !tx.id || !linkedTxIds.has(tx.id))
        .map((tx) => ({
          id: `tx-${tx.id}`,
          kind: 'transaction',
          date: tx.transaction_date,
          transaction: tx
        }))

      items = [...transferFeedItems, ...txFeedItems]
      items.sort((a, b) => b.date - a.date)
    }

    if (isReset) {
      allFeedItems.value = items
      feedItems.value = items.slice(0, LIMIT)
      offset.value = LIMIT
      hasMore.value = items.length > LIMIT
    } else {
      const nextChunk = allFeedItems.value.slice(offset.value, offset.value + LIMIT)
      feedItems.value = [...feedItems.value, ...nextChunk]
      offset.value += LIMIT
      hasMore.value = offset.value < allFeedItems.value.length
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memuat transaksi'
    showToast(msg, 'error')
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

onMounted(async () => {
  await loadMasterData()
  await refreshHistory()
  await fetchTransactionsList(true)
})

// Debounced search & suggestion watcher
let searchTimeout: ReturnType<typeof globalThis.setTimeout> | null = null
watch(searchQuery, (newVal) => {
  if (searchTimeout) globalThis.clearTimeout(searchTimeout)

  if (!newVal) {
    suggestions.value = []
    fetchTransactionsList(true)
    return
  }

  isSearching.value = true
  searchTimeout = globalThis.setTimeout(async () => {
    await fetchTransactionsList(true)
    if (activeUser.value?.id && newVal.trim().length >= 2) {
      suggestions.value = await getSearchSuggestions(activeUser.value.id, 'transactions', newVal)
      await saveSearchHistory(activeUser.value.id, 'transactions', newVal)
      await refreshHistory()
    }
    isSearching.value = false
  }, 300)
})

watch(advancedFilter, () => {
  fetchTransactionsList(true)
}, { deep: true })

const handleSelectHistory = (query: string) => {
  searchQuery.value = query
  suggestions.value = []
  fetchTransactionsList(true)
}

const handleDeleteHistory = async (id: number) => {
  await deleteSearchHistoryItem(id)
  await refreshHistory()
}

const handleClearAllHistory = async () => {
  if (!activeUser.value?.id) return
  await clearSearchHistory(activeUser.value.id, 'transactions')
  await refreshHistory()
}

const handleSelectSuggestion = (suggestion: string) => {
  searchQuery.value = suggestion
  suggestions.value = []
  fetchTransactionsList(true)
  if (activeUser.value?.id) {
    saveSearchHistory(activeUser.value.id, 'transactions', suggestion).then(refreshHistory)
  }
}

const handleClearSearch = () => {
  searchQuery.value = ''
  suggestions.value = []
  fetchTransactionsList(true)
}

const handleApplyFilter = () => {
  fetchTransactionsList(true)
}

const handleResetAllFilters = () => {
  advancedFilter.value = {}
  fetchTransactionsList(true)
}

const handleLoadMore = () => {
  if (hasMore.value && !loadingMore.value) {
    fetchTransactionsList(false)
  }
}

// Feed item interaction handlers
const handleSelectFeedItem = (item: FeedItem) => {
  if (item.kind === 'transfer' && item.transfer) {
    selectedTransfer.value = item.transfer
    showTransferDetail.value = true
  } else if (item.kind === 'transaction' && item.transaction) {
    selectedTx.value = item.transaction
    showDetailModal.value = true
  }
}

const handleEditFeedItem = (item: FeedItem) => {
  if (item.kind === 'transfer' && item.transfer?.id) {
    router.push(`/transaction/transfer?id=${item.transfer.id}`)
  } else if (item.kind === 'transaction' && item.transaction?.id) {
    router.push(`/transactions/${item.transaction.id}`)
  }
}

const handleDeleteFeedItem = (item: FeedItem) => {
  if (item.kind === 'transfer' && item.transfer) {
    transferToDelete.value = item.transfer
    showDeleteTransferDialog.value = true
  } else if (item.kind === 'transaction' && item.transaction) {
    txToDelete.value = item.transaction
    showDeleteDialog.value = true
  }
}

const executeDelete = async () => {
  if (!txToDelete.value?.id) return

  deleteLoading.value = true
  try {
    await deleteTransaction(txToDelete.value.id)
    showToast('Transaksi berhasil dihapus dan saldo telah disesuaikan', 'success')
    showDeleteDialog.value = false
    txToDelete.value = null
    await fetchTransactionsList(true)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menghapus transaksi'
    showToast(msg, 'error')
  } finally {
    deleteLoading.value = false
  }
}

const executeDeleteTransfer = async () => {
  if (!transferToDelete.value?.id) return

  deleteTransferLoading.value = true
  try {
    await deleteTransfer(transferToDelete.value.id)
    showToast('Transfer berhasil dihapus dan saldo telah dikembalikan', 'success')
    showDeleteTransferDialog.value = false
    transferToDelete.value = null
    await fetchTransactionsList(true)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menghapus transfer'
    showToast(msg, 'error')
  } finally {
    deleteTransferLoading.value = false
  }
}

const navigateToCreate = () => {
  router.push('/transactions/create')
}

const getCategoryObj = (catId?: number | null) => {
  if (!catId) return null
  return categories.value.find((c) => c.id === catId) || null
}

const getAccountObj = (accId?: number | null) => {
  if (!accId) return null
  return accounts.value.find((a) => a.id === accId) || null
}
</script>

<template>
  <div class="px-6 py-4 flex flex-col gap-4">
    <!-- Header Add Button -->
    <div class="flex justify-between items-center">
      <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Riwayat Transaksi</span>
      <BaseButton
        variant="primary"
        size="sm"
        @click="navigateToCreate"
      >
        <template #leftIcon>
          <i class="fa-solid fa-plus text-xs"></i>
        </template>
        Catat Transaksi
      </BaseButton>
    </div>

    <!-- Search Bar & Filter Button Row -->
    <div class="flex items-center gap-2">
      <div class="flex-1">
        <BaseSearch
          id="transactions-search"
          v-model="searchQuery"
          placeholder="Cari transaksi atau transfer..."
          :loading="isSearching"
          @clear="handleClearSearch"
        />
      </div>

      <!-- Advanced Filter Trigger Button -->
      <button
        type="button"
        class="relative h-[42px] px-3.5 flex items-center justify-center rounded-2xl border transition-all duration-200 active:scale-95 shadow-soft-sm shrink-0"
        :class="[
          activeFilterCount > 0
            ? 'bg-brand-50 text-brand-600 border-brand-300 ring-2 ring-brand-100'
            : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700'
        ]"
        title="Filter Lanjutan"
        @click="showFilterPanel = true"
      >
        <i class="fa-solid fa-sliders text-sm"></i>
        <span
          v-if="activeFilterCount > 0"
          class="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-brand-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow-sm"
        >
          {{ activeFilterCount }}
        </span>
      </button>
    </div>

    <!-- Search Suggestions List -->
    <SearchSuggestionList
      v-if="suggestions.length > 0"
      :suggestions="suggestions"
      :query="searchQuery"
      @select="handleSelectSuggestion"
    />

    <!-- Search History List (Visible when query is empty) -->
    <SearchHistoryList
      v-if="!searchQuery && searchHistory.length > 0"
      :history="searchHistory"
      @select="handleSelectHistory"
      @delete="handleDeleteHistory"
      @clear-all="handleClearAllHistory"
    />

    <!-- Active Filter Chips Indicator -->
    <div v-if="activeFilterCount > 0" class="flex flex-wrap items-center gap-1.5 py-1 text-xs">
      <span class="text-[11px] font-semibold text-slate-400 mr-1">Filter aktif:</span>

      <span v-if="advancedFilter.type" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 border border-brand-200 text-[11px] font-medium">
        {{ advancedFilter.type === 'income' ? 'Pemasukan' : advancedFilter.type === 'expense' ? 'Pengeluaran' : 'Transfer' }}
        <button type="button" @click="advancedFilter.type = undefined"><i class="fa-solid fa-xmark text-[9px]"></i></button>
      </span>

      <span v-if="advancedFilter.accountId" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium">
        {{ getAccountObj(advancedFilter.accountId)?.name }}
        <button type="button" @click="advancedFilter.accountId = undefined"><i class="fa-solid fa-xmark text-[9px]"></i></button>
      </span>

      <span v-if="advancedFilter.categoryId" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-medium">
        {{ getCategoryObj(advancedFilter.categoryId)?.name }}
        <button type="button" @click="advancedFilter.categoryId = undefined"><i class="fa-solid fa-xmark text-[9px]"></i></button>
      </span>

      <span v-if="advancedFilter.startDate || advancedFilter.endDate" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-medium">
        Periode Tanggal
        <button type="button" @click="advancedFilter.startDate = undefined; advancedFilter.endDate = undefined"><i class="fa-solid fa-xmark text-[9px]"></i></button>
      </span>

      <span v-if="advancedFilter.minAmount !== undefined || advancedFilter.maxAmount !== undefined" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 text-[11px] font-medium">
        Nominal
        <button type="button" @click="advancedFilter.minAmount = undefined; advancedFilter.maxAmount = undefined"><i class="fa-solid fa-xmark text-[9px]"></i></button>
      </span>

      <button
        type="button"
        class="text-[11px] font-medium text-slate-400 hover:text-rose-500 ml-1"
        @click="handleResetAllFilters"
      >
        Reset
      </button>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="py-8">
      <BaseLoading type="skeleton" :skeleton-rows="4" />
    </div>

    <!-- Transaction List with Infinite Scroll and Search Highlight -->
    <TransactionList
      v-else
      :items="feedItems"
      :categories="categories"
      :accounts="accounts"
      :has-more="hasMore"
      :loading-more="loadingMore"
      :search-query="searchQuery"
      @click="handleSelectFeedItem"
      @edit="handleEditFeedItem"
      @delete="handleDeleteFeedItem"
      @create="navigateToCreate"
      @load-more="handleLoadMore"
    />

    <!-- Transaction Detail Dialog -->
    <TransactionDetail
      v-model:show="showDetailModal"
      :transaction="selectedTx"
      :category="getCategoryObj(selectedTx?.category_id)"
      :account="getAccountObj(selectedTx?.account_id)"
      @edit="handleEditFeedItem({ id: `tx-${selectedTx?.id}`, kind: 'transaction', date: selectedTx?.transaction_date || 0, transaction: selectedTx! })"
      @delete="handleDeleteFeedItem({ id: `tx-${selectedTx?.id}`, kind: 'transaction', date: selectedTx?.transaction_date || 0, transaction: selectedTx! })"
    />

    <!-- Transfer Detail Dialog -->
    <TransferDetail
      v-model:show="showTransferDetail"
      :transfer="selectedTransfer"
      :from-account="getAccountObj(selectedTransfer?.from_account_id)"
      :to-account="getAccountObj(selectedTransfer?.to_account_id)"
      :category="getCategoryObj(selectedTransfer?.category_id)"
      @edit="router.push(`/transaction/transfer?id=${selectedTransfer?.id}`)"
      @delete="transferToDelete = selectedTransfer; showTransferDetail = false; showDeleteTransferDialog = true"
    />

    <!-- Transaction Delete Confirmation Dialog -->
    <BaseDialog
      v-model:show="showDeleteDialog"
      title="Hapus Transaksi?"
      description="Penghapusan transaksi ini akan mengembalikan saldo akun terkait secara otomatis. Apakah Anda yakin?"
      type="danger"
      confirm-text="Hapus & Kembalikan Saldo"
      cancel-text="Batal"
      :loading="deleteLoading"
      @confirm="executeDelete"
    />

    <!-- Transfer Delete Confirmation Dialog -->
    <BaseDialog
      v-model:show="showDeleteTransferDialog"
      title="Hapus Transfer?"
      description="Penghapusan transfer ini akan mengembalikan saldo seluruh akun yang terlibat secara otomatis. Apakah Anda yakin?"
      type="danger"
      confirm-text="Hapus & Kembalikan Saldo"
      cancel-text="Batal"
      :loading="deleteTransferLoading"
      @confirm="executeDeleteTransfer"
    />

    <!-- Advanced Filter Panel BottomSheet -->
    <SearchFilterPanel
      v-model:show="showFilterPanel"
      v-model="advancedFilter"
      :accounts="accounts"
      :categories="categories"
      @apply="handleApplyFilter"
      @reset="handleResetAllFilters"
    />
  </div>
</template>
