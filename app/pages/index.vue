<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import type { AccountInterface } from '@/models/account.model'
import type { CategoryInterface } from '@/models/category.model'
import { getTotalBalance, getAccounts } from '@/services/account.service'
import { getTransactions, getMonthlyComparison } from '@/services/transaction.service'
import { getTransfers } from '@/services/transfer.service'
import type { MonthlyComparisonData } from '@/services/transaction.service'
import { getCategories } from '@/services/category.service'
import { getLoanSummary, type LoanSummaryData } from '@/services/loan.service'
import { useActiveUser } from '@/composables/useActiveUser'
import { useToast } from '@/composables/useToast'
import { useDataEvents } from '@/composables/useDataEvents'
import BaseLoading from '@/components/base/feedback/BaseLoading.vue'
import DashboardBalanceCard from '@/components/scaffold/dashboard/DashboardBalanceCard.vue'
import DashboardIncomeCard from '@/components/scaffold/dashboard/DashboardIncomeCard.vue'
import DashboardExpenseCard from '@/components/scaffold/dashboard/DashboardExpenseCard.vue'
import DashboardComparisonCard from '@/components/scaffold/dashboard/DashboardComparisonCard.vue'
import DashboardLoanSummaryCard from '@/components/scaffold/dashboard/DashboardLoanSummaryCard.vue'
import DashboardRecentTransactions from '@/components/scaffold/dashboard/DashboardRecentTransactions.vue'
import type { DashboardFeedItem } from '@/components/scaffold/dashboard/DashboardTransactionItem.vue'

const router = useRouter()
const { activeUser, refreshActiveUser } = useActiveUser()
const { showToast } = useToast()
const { refreshSignal } = useDataEvents()

const accounts = ref<AccountInterface[]>([])
const categories = ref<CategoryInterface[]>([])
const dashboardFeedItems = ref<DashboardFeedItem[]>([])
const totalBalance = ref(0)
const monthlyComparison = ref<MonthlyComparisonData>({
  currentMonthIncome: 0,
  previousMonthIncome: 0,
  incomeDiff: 0,
  incomeDiffPercentage: 0,
  currentMonthExpense: 0,
  previousMonthExpense: 0,
  expenseDiff: 0,
  expenseDiffPercentage: 0
})
const loanSummary = ref<LoanSummaryData>({
  totalReceivable: 0,
  receivableCount: 0,
  totalDebt: 0,
  debtCount: 0,
  netBalance: 0,
  overdueCount: 0,
  activeCount: 0
})
const loading = ref(true)

const loadDashboardData = async () => {
  if (!activeUser.value?.id) return

  loading.value = true
  try {
    const userId = activeUser.value.id

    const [
      accList,
      catList,
      totalBal,
      recentTxList,
      recentTransferList,
      comparisonData,
      loanSum
    ] = await Promise.all([
      getAccounts(userId),
      getCategories(userId),
      getTotalBalance(userId),
      getTransactions(userId, { limit: 12 }),
      getTransfers(userId, { limit: 8 }),
      getMonthlyComparison(userId),
      getLoanSummary(userId)
    ])

    accounts.value = accList
    categories.value = catList
    totalBalance.value = totalBal
    monthlyComparison.value = comparisonData
    loanSummary.value = loanSum

    // Build unified recent feed without duplicates
    const linkedTxIds = new Set<number>()
    recentTransferList.forEach((t) => {
      if (t.fee_transaction_id) linkedTxIds.add(t.fee_transaction_id)
      if (t.expense_transaction_id) linkedTxIds.add(t.expense_transaction_id)
    })

    const transferItems: DashboardFeedItem[] = recentTransferList.map((t) => ({
      id: `tr-${t.id}`,
      kind: 'transfer',
      date: t.transfer_date,
      transfer: t
    }))

    const txItems: DashboardFeedItem[] = recentTxList
      .filter((tx) => !tx.id || !linkedTxIds.has(tx.id))
      .map((tx) => ({
        id: `tx-${tx.id}`,
        kind: 'transaction',
        date: tx.transaction_date,
        transaction: tx
      }))

    const combined = [...transferItems, ...txItems]
    combined.sort((a, b) => b.date - a.date)
    dashboardFeedItems.value = combined.slice(0, 8)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memuat data dashboard'
    showToast(msg, 'error')
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await refreshActiveUser()
  await loadDashboardData()

  // Real-time listener for app-wide mutations (no full-page reload needed)
  if (typeof window !== 'undefined') {
    window.addEventListener('moni7:refresh', loadDashboardData)
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('moni7:refresh', loadDashboardData)
  }
})

// Refresh dashboard automatically when active user changes
watch(() => activeUser.value?.id, (newId) => {
  if (newId) loadDashboardData()
})

// Refresh dashboard when data refresh signal fires from composable
watch(refreshSignal, () => {
  loadDashboardData()
})

const handleCreateTransaction = () => {
  router.push('/transactions/create')
}
</script>

<template>
  <div class="px-6 py-4 flex flex-col gap-5">
    <!-- Loading Skeleton -->
    <div v-if="loading" class="py-6 flex flex-col gap-5">
      <BaseLoading type="skeleton" :skeleton-rows="5" />
    </div>

    <template v-else>
      <!-- Total Balance Card -->
      <DashboardBalanceCard
        :total-balance="totalBalance"
        :account-count="accounts.length"
      />

      <!-- 3. Income & Expense This Month Grid -->
      <div class="grid grid-cols-2 gap-3">
        <DashboardIncomeCard :income-amount="monthlyComparison.currentMonthIncome" />
        <DashboardExpenseCard :expense-amount="monthlyComparison.currentMonthExpense" />
      </div>

      <!-- 4. Monthly Comparison Card (Bulan Ini vs Bulan Lalu) -->
      <DashboardComparisonCard
        :comparison="monthlyComparison"
      />

      <!-- 5. Loan Summary Card (Hutang & Piutang) -->
      <DashboardLoanSummaryCard
        :summary="loanSummary"
      />

      <!-- 6. Recent Transactions & Transfers (Up to 8 items) -->
      <DashboardRecentTransactions
        :items="dashboardFeedItems"
        :categories="categories"
        :accounts="accounts"
        @create="handleCreateTransaction"
      />
    </template>
  </div>
</template>
