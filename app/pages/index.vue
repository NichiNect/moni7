<script setup lang="ts">
import type { AccountInterface } from '@/models/account.model'
import type { CategoryInterface } from '@/models/category.model'
import type { TransactionInterface } from '@/models/transaction.model'
import { getTotalBalance, getAccounts } from '@/services/account.service'
import { getTransactions, getMonthlyComparison } from '@/services/transaction.service'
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

const router = useRouter()
const { activeUser, refreshActiveUser } = useActiveUser()
const { showToast } = useToast()
const { refreshSignal } = useDataEvents()

const accounts = ref<AccountInterface[]>([])
const categories = ref<CategoryInterface[]>([])
const recentTransactions = ref<TransactionInterface[]>([])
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
      comparisonData,
      loanSum
    ] = await Promise.all([
      getAccounts(userId),
      getCategories(userId),
      getTotalBalance(userId),
      getTransactions(userId, { limit: 8 }),
      getMonthlyComparison(userId),
      getLoanSummary(userId)
    ])

    accounts.value = accList
    categories.value = catList
    totalBalance.value = totalBal
    recentTransactions.value = recentTxList
    monthlyComparison.value = comparisonData
    loanSummary.value = loanSum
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

      <!-- 6. Recent Transactions (Up to 8 items) -->
      <DashboardRecentTransactions
        :transactions="recentTransactions"
        :categories="categories"
        :accounts="accounts"
        @create="handleCreateTransaction"
      />
    </template>
  </div>
</template>
