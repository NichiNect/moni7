<script setup lang="ts">
import type { AccountInterface } from '@/models/account.model'
import type { CategoryInterface, CategoryType } from '@/models/category.model'
import BaseInput from '~/components/base/input/BaseInput.vue'
import BaseCurrencyInput from '~/components/base/input/BaseCurrencyInput.vue'
import BaseButton from '~/components/base/button/BaseButton.vue'
import TransactionDatePicker from '~/components/scaffold/transaction/TransactionDatePicker.vue'
import { formatCurrency } from '@/helpers/currency.helper'
import BaseIconSelect from '~/components/base/input/BaseIconSelect.vue'
import type { IconSelectOption } from '~/components/base/input/BaseIconSelect.vue'
import CategorySelectBottomSheet from '~/components/scaffold/category/CategorySelectBottomSheet.vue'

// Map categories to IconSelectOptions
const categoryOptions = computed<IconSelectOption[]>(() => {
  return availableCategories.value.map((cat) => ({
    label: cat.name,
    value: cat.id ?? 0,
    icon: cat.icon,
    color: cat.color,
    sublabel: cat.type === 'income' ? 'Pemasukan' : 'Pengeluaran'
  }))
})

// Map accounts to IconSelectOptions
const accountOptions = computed<IconSelectOption[]>(() => {
  return props.accounts.map((acc) => ({
    label: acc.name,
    value: acc.id ?? 0,
    icon: acc.icon,
    color: acc.color,
    sublabel: `Saldo: ${formatCurrency(acc.balance)}`
  }))
})

export interface TransactionFormData {
  type: CategoryType
  account_id: number
  category_id: number
  amount: number
  transaction_date: number
  description: string
}

const props = withDefaults(defineProps<{
  initialData?: Partial<TransactionFormData>
  accounts: AccountInterface[]
  categories: CategoryInterface[]
  submitText?: string
  loading?: boolean
  fixedType?: CategoryType
  useCategoryBottomSheet?: boolean
}>(), {
  initialData: () => ({}),
  submitText: 'Simpan Transaksi',
  loading: false,
  fixedType: undefined,
  useCategoryBottomSheet: true
})

const emit = defineEmits<{
  (e: 'submit', data: TransactionFormData): void
  (e: 'cancel'): void
}>()

const showCategorySheet = ref(false)

const type = ref<CategoryType>(
  props.fixedType || props.initialData.type || 'expense'
)
const accountId = ref<number>(
  props.initialData.account_id || (props.accounts[0]?.id ?? 0)
)
const categoryId = ref<number>(
  props.initialData.category_id || 0
)
const amount = ref<number>(
  props.initialData.amount !== undefined ? props.initialData.amount : 0
)

watch(
  () => props.initialData.amount,
  (newAmount) => {
    if (newAmount !== undefined) {
      amount.value = newAmount
    }
  }
)
const transactionDate = ref<number>(
  props.initialData.transaction_date || Date.now()
)
const description = ref<string>(
  props.initialData.description || ''
)

const errors = ref<Record<string, string>>({})

// Filter categories strictly by active Type
const availableCategories = computed(() => {
  return props.categories.filter((cat) => cat.type === type.value)
})

// Automatically pick first category if current selection is invalid for active type
watch(availableCategories, (newCategories) => {
  const currentValid = newCategories.some((cat) => cat.id === categoryId.value)
  if (!currentValid && newCategories.length > 0) {
    const first = newCategories[0]
    if (first && typeof first.id === 'number') {
      categoryId.value = first.id
    }
  }
}, { immediate: true })

watch(type, () => {
  if (availableCategories.value.length > 0) {
    const first = availableCategories.value[0]
    if (first && typeof first.id === 'number') {
      categoryId.value = first.id
    }
  }
})

// Currently selected category object
const selectedCategory = computed(() => {
  return props.categories.find((c) => c.id === categoryId.value) || null
})

const selectedCategoryParent = computed(() => {
  if (!selectedCategory.value?.parent_id) return null
  return props.categories.find((c) => c.id === selectedCategory.value?.parent_id) || null
})

const handleSubmit = () => {
  const newErrors: Record<string, string> = {}
  const trimmedDesc = description.value.trim()

  if (!accountId.value) {
    newErrors.account_id = 'Pilih akun / dompet'
  }
  if (!categoryId.value) {
    newErrors.category_id = 'Pilih kategori'
  }
  if (!amount.value || amount.value <= 0) {
    newErrors.amount = 'Jumlah transaksi harus lebih besar dari 0'
  }
  if (!trimmedDesc) {
    newErrors.description = 'Deskripsi transaksi harus diisi'
  } else if (trimmedDesc.length > 100) {
    newErrors.description = 'Deskripsi maksimal 100 karakter'
  }

  errors.value = newErrors

  if (Object.keys(newErrors).length > 0) return

  emit('submit', {
    type: type.value,
    account_id: accountId.value,
    category_id: categoryId.value,
    amount: amount.value,
    transaction_date: transactionDate.value,
    description: trimmedDesc
  })
}
</script>

<template>
  <form class="flex flex-col gap-5" @submit.prevent="handleSubmit">
    <!-- Type Selector (Income vs Expense) if not fixed -->
    <div v-if="!fixedType" class="flex flex-col gap-1.5">
      <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Tipe Transaksi</span>
      <div class="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-2xl">
        <button
          type="button"
          class="py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2"
          :class="type === 'expense' ? 'bg-white text-rose-500 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
          @click="type = 'expense'"
        >
          <i class="fa-solid fa-arrow-up-from-bracket text-xs"></i>
          Pengeluaran
        </button>
        <button
          type="button"
          class="py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2"
          :class="type === 'income' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
          @click="type = 'income'"
        >
          <i class="fa-solid fa-arrow-down-to-bracket text-xs"></i>
          Pemasukan
        </button>
      </div>
    </div>

    <!-- Amount Input with Rupiah Dot Separator -->
    <div class="flex flex-col gap-1.5">
      <BaseCurrencyInput
        id="transaction-amount"
        v-model="amount"
        label="Jumlah Transaksi"
        placeholder="0"
        :error="errors.amount"
        required
      />
    </div>

    <!-- Category Selection -->
    <template v-if="useCategoryBottomSheet">
      <div class="flex flex-col gap-1.5 w-full">
        <label class="text-xs font-bold text-slate-400 uppercase tracking-wider select-none">
          Kategori <span class="text-rose-500 ml-0.5">*</span>
        </label>
        
        <button
          type="button"
          class="w-full border p-3 rounded-2xl text-sm font-semibold text-slate-700 bg-slate-50/50 hover:bg-slate-100/40 active:scale-[0.99] transition-all flex items-center justify-between gap-3 text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-100"
          :class="errors.category_id ? 'border-rose-400 bg-rose-50/20' : 'border-slate-100 hover:border-slate-200'"
          @click="showCategorySheet = true"
        >
          <!-- Selected category with icon -->
          <div v-if="selectedCategory" class="flex items-center gap-3 min-w-0">
            <div
              class="w-8 h-8 rounded-xl flex items-center justify-center text-sm shrink-0"
              :style="{
                backgroundColor: (selectedCategory.color || '#3b82f6') + '18',
                color: selectedCategory.color || '#3b82f6'
              }"
            >
              <i :class="`fa-solid ${selectedCategory.icon}`"></i>
            </div>
            <div class="flex flex-col min-w-0">
              <div class="flex items-center gap-1.5 truncate">
                <span v-if="selectedCategoryParent" class="text-xs font-semibold text-slate-400 truncate">
                  {{ selectedCategoryParent.name }} &rsaquo;
                </span>
                <span class="text-sm font-bold text-slate-800 truncate">{{ selectedCategory.name }}</span>
              </div>
              <span class="text-[11px] font-semibold text-slate-400 truncate">
                {{ selectedCategory.type === 'income' ? 'Pemasukan' : 'Pengeluaran' }}
              </span>
            </div>
          </div>

          <!-- Placeholder -->
          <span v-else class="text-sm font-semibold text-slate-400">
            Pilih Kategori
          </span>

          <span class="text-slate-400 text-xs shrink-0 pr-1">
            <i class="fa-solid fa-chevron-right"></i>
          </span>
        </button>

        <span v-if="errors.category_id" class="text-xs font-semibold text-rose-500 mt-0.5">
          {{ errors.category_id }}
        </span>

        <!-- Bottom Sheet Selection -->
        <CategorySelectBottomSheet
          v-model:show="showCategorySheet"
          v-model="categoryId"
          :categories="categories"
          :default-type="type"
          :allow-switch-type="!fixedType"
          @switch-type="(newType) => type = newType"
        />
      </div>
    </template>

    <!-- Fallback Category Dropdown Select with Icons -->
    <BaseIconSelect
      v-else
      id="transaction-category"
      v-model="categoryId"
      label="Kategori"
      placeholder="Pilih Kategori"
      :options="categoryOptions"
      :error="errors.category_id"
      required
    />

    <!-- Account Dropdown Select with Icons -->
    <BaseIconSelect
      id="transaction-account"
      v-model="accountId"
      label="Akun / Dompet"
      placeholder="Pilih Akun / Dompet"
      :options="accountOptions"
      :error="errors.account_id"
      required
    />

    <!-- Date Picker -->
    <TransactionDatePicker
      v-model="transactionDate"
      label="Tanggal Transaksi"
    />

    <!-- Description Input -->
    <BaseInput
      id="transaction-description"
      v-model="description"
      label="Deskripsi / Keterangan"
      placeholder="Misal: Makan Siang Nasi Padang"
      :error="errors.description"
      required
    />

    <!-- Actions -->
    <div class="flex items-center gap-3 mt-2">
      <BaseButton
        type="button"
        variant="secondary"
        size="md"
        class="flex-1"
        @click="emit('cancel')"
      >
        Batal
      </BaseButton>

      <BaseButton
        type="submit"
        :variant="type === 'income' ? 'primary' : 'danger'"
        size="md"
        class="flex-1"
        :loading="loading"
      >
        {{ submitText }}
      </BaseButton>
    </div>
  </form>
</template>
