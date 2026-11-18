<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import type { ReportData, MonthlyComparisonData } from '@/services/transaction.service'
import { getReportData, getMonthlyComparison } from '@/services/transaction.service'
import { getTransferReportSummary, type TransferReportSummary } from '@/services/transfer.service'
import { getAccounts } from '@/services/account.service'
import { getCategories } from '@/services/category.service'
import type { AccountInterface } from '@/models/account.model'
import type { CategoryInterface } from '@/models/category.model'
import { useActiveUser } from '@/composables/useActiveUser'
import { useToast } from '@/composables/useToast'
import { useDataEvents } from '@/composables/useDataEvents'
import type { ReportPeriod } from '@/components/scaffold/reports/ReportFilter.vue'
import ReportFilter from '@/components/scaffold/reports/ReportFilter.vue'
import ReportSummaryCard from '@/components/scaffold/reports/ReportSummaryCard.vue'
import ReportTransferSummaryCard from '@/components/scaffold/reports/ReportTransferSummaryCard.vue'
import ReportComparisonCard from '@/components/scaffold/reports/ReportComparisonCard.vue'
import IncomeExpenseChart from '@/components/scaffold/reports/IncomeExpenseChart.vue'
import ExpenseCategoryChart from '@/components/scaffold/reports/ExpenseCategoryChart.vue'
import CashFlowChart from '@/components/scaffold/reports/CashFlowChart.vue'
import TopCategoryList from '@/components/scaffold/reports/TopCategoryList.vue'
import ReportEmptyState from '@/components/scaffold/reports/ReportEmptyState.vue'
import BaseLoading from '@/components/base/feedback/BaseLoading.vue'
import moment from 'moment'

const router = useRouter()
const { activeUser, refreshActiveUser } = useActiveUser()
const { showToast } = useToast()
const { refreshSignal } = useDataEvents()

const selectedPeriod = ref<ReportPeriod>('this_month')
const selectedAccountId = ref<number | undefined>(undefined)
const selectedCategoryId = ref<number | undefined>(undefined)

const accounts = ref<AccountInterface[]>([])
const categories = ref<CategoryInterface[]>([])
const loading = ref(true)
const reportData = ref<ReportData | null>(null)
const monthlyComparison = ref<MonthlyComparisonData | null>(null)
const transferSummary = ref<TransferReportSummary | null>(null)

// Current date range
const dateStart = ref(moment().startOf('month').valueOf())
const dateEnd = ref(moment().endOf('month').valueOf())

/**
 * Period label for the summary card
 */
const periodLabel = computed(() => {
  const start = moment(dateStart.value).format('DD MMM YY')
  const end = moment(dateEnd.value).format('DD MMM YY')
  return `${start} - ${end}`
})

/**
 * Whether the report has any transaction or transfer data
 */
const hasData = computed(() => {
  const hasTx = reportData.value !== null && reportData.value.totalTransactionCount > 0
  const hasTransfers = transferSummary.value !== null && transferSummary.value.totalCount > 0
  return hasTx || hasTransfers
})

/**
 * Load report data from service
 */
async function loadReport() {
  if (!activeUser.value?.id) return

  loading.value = true
  try {
    const userId = activeUser.value.id
    const [data, comparison, accList, catList, transferSum] = await Promise.all([
      getReportData(
        userId,
        dateStart.value,
        dateEnd.value,
        {
          accountId: selectedAccountId.value,
          categoryId: selectedCategoryId.value
        }
      ),
      getMonthlyComparison(userId),
      getAccounts(userId),
      getCategories(userId),
      getTransferReportSummary(
        userId,
        dateStart.value,
        dateEnd.value,
        selectedAccountId.value
      )
    ])

    reportData.value = data
    monthlyComparison.value = comparison
    accounts.value = accList
    categories.value = catList
    transferSummary.value = transferSum
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memuat laporan'
    showToast(msg, 'error')
  } finally {
    loading.value = false
  }
}

/**
 * Handle date range change from filter
 */
function handleDateRangeChange(start: number, end: number) {
  dateStart.value = start
  dateEnd.value = end
  loadReport()
}

/**
 * Navigate to create transaction
 */
function handleCreateTransaction() {
  router.push('/transactions/create')
}

onMounted(async () => {
  await refreshActiveUser()
  await loadReport()

  if (typeof window !== 'undefined') {
    window.addEventListener('moni7:refresh', loadReport)
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('moni7:refresh', loadReport)
  }
})

// Refresh when active user changes
watch(() => activeUser.value?.id, (newId) => {
  if (newId) loadReport()
})

// Refresh when data refresh signal fires from other components
watch(refreshSignal, () => {
  loadReport()
})

// Re-query report whenever account or category filter changes
watch([selectedAccountId, selectedCategoryId], () => {
  loadReport()
})
</script>

<template>
  <div class="px-6 py-4 flex flex-col gap-5">
    <!-- Period & Advanced Filters -->
    <ReportFilter
      v-model="selectedPeriod"
      v-model:selected-account-id="selectedAccountId"
      v-model:selected-category-id="selectedCategoryId"
      :accounts="accounts"
      :categories="categories"
      @date-range-change="handleDateRangeChange"
    />

    <!-- Loading Skeleton -->
    <div v-if="loading" class="py-6 flex flex-col gap-6">
      <BaseLoading type="skeleton" :skeleton-rows="5" />
    </div>

    <!-- Empty State -->
    <template v-else-if="!hasData">
      <ReportEmptyState @create-transaction="handleCreateTransaction" />
    </template>

    <!-- Report Content -->
    <template v-else>
      <!-- 1. Summary Card -->
      <ReportSummaryCard
        v-if="reportData"
        :total-income="reportData.totalIncome"
        :total-expense="reportData.totalExpense"
        :net-balance="reportData.netBalance"
        :total-transaction-count="reportData.totalTransactionCount"
        :period-label="periodLabel"
      />

      <!-- 2. Transfer & Mutation Summary Card -->
      <ReportTransferSummaryCard
        v-if="transferSummary && transferSummary.totalCount > 0"
        :summary="transferSummary"
      />

      <!-- 3. Income vs Expense Doughnut Chart -->
      <IncomeExpenseChart
        v-if="reportData && reportData.totalTransactionCount > 0"
        :total-income="reportData.totalIncome"
        :total-expense="reportData.totalExpense"
      />

      <!-- 4. Cash Flow Trend Line Chart -->
      <CashFlowChart
        v-if="reportData && reportData.totalTransactionCount > 0"
        :cash-flow-data="reportData.cashFlowTrend"
      />

      <!-- 5. Expense by Category Chart -->
      <ExpenseCategoryChart
        v-if="reportData && reportData.totalTransactionCount > 0"
        :categories="reportData.expenseByCategory"
        :total-expense="reportData.totalExpense"
      />

      <!-- 6. Monthly Comparison Card -->
      <ReportComparisonCard
        v-if="monthlyComparison"
        :comparison="monthlyComparison"
      />

      <!-- 7. Top Spending Categories -->
      <TopCategoryList
        v-if="reportData && reportData.totalTransactionCount > 0"
        :categories="reportData.expenseByCategory"
        title="Top Pengeluaran Kategori"
      />
    </template>
  </div>
</template>
