<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import type { AccountInterface } from '@/models/account.model'
import type { CategoryInterface } from '@/models/category.model'
import type { TransferInterface, TransferType } from '@/models/transfer.model'
import BaseButton from '@/components/base/button/BaseButton.vue'
import BaseInput from '@/components/base/input/BaseInput.vue'
import BaseCurrencyInput from '@/components/base/input/BaseCurrencyInput.vue'
import BaseIconSelect, { type IconSelectOption } from '@/components/base/input/BaseIconSelect.vue'
import CategorySelectBottomSheet from '@/components/scaffold/category/CategorySelectBottomSheet.vue'
import TransactionDatePicker from '@/components/scaffold/transaction/TransactionDatePicker.vue'
import { formatCurrency } from '@/helpers/currency.helper'

export interface TransferFormData {
  transfer_type: TransferType
  from_account_id: number
  to_account_id?: number | null
  recipient_name?: string
  category_id?: number | null
  amount: number
  transfer_fee: number
  transfer_date: number
  description: string
}

const props = withDefaults(defineProps<{
  accounts: AccountInterface[]
  categories?: CategoryInterface[]
  initialData?: Partial<TransferInterface>
  isEdit?: boolean
  loading?: boolean
}>(), {
  categories: () => [],
  initialData: () => ({}),
  isEdit: false,
  loading: false
})

const emit = defineEmits<{
  (e: 'submit', data: TransferFormData): void
  (e: 'cancel'): void
}>()

const hasMultipleAccounts = computed(() => props.accounts.length >= 2)

// Auto-default to 'external' if user has fewer than 2 accounts
const transferType = ref<TransferType>(
  props.initialData.transfer_type || (hasMultipleAccounts.value ? 'internal' : 'external')
)
const fromAccountId = ref<number>(
  props.initialData.from_account_id || (props.accounts[0]?.id ?? 0)
)
const toAccountId = ref<number>(
  props.initialData.to_account_id ||
  (props.accounts.find((a) => a.id !== fromAccountId.value)?.id ?? 0)
)
const recipientName = ref<string>(props.initialData.recipient_name || '')
const categoryId = ref<number>(props.initialData.category_id || 0)
const amount = ref<number>(props.initialData.amount || 0)
const transferFee = ref<number>(props.initialData.transfer_fee || 0)
const transferDate = ref<number>(
  props.initialData.transfer_date || Date.now()
)
const description = ref<string>(props.initialData.description || '')

const showCategorySheet = ref(false)
const errors = ref<Record<string, string>>({})

// Watch accounts count to adjust transferType if needed
watch(() => props.accounts.length, (count) => {
  if (count < 2 && transferType.value === 'internal' && !props.isEdit) {
    transferType.value = 'external'
  }
})

// Watch fromAccountId to ensure toAccountId does not collide for internal transfer
watch(fromAccountId, (newFrom) => {
  if (transferType.value === 'internal' && toAccountId.value === newFrom) {
    const alternative = props.accounts.find((a) => a.id !== newFrom)
    if (alternative?.id) {
      toAccountId.value = alternative.id
    }
  }
})

// Quick fee pills
const setQuickFee = (fee: number) => {
  transferFee.value = fee
}

// Swap accounts
const swapAccounts = () => {
  if (transferType.value !== 'internal' || !hasMultipleAccounts.value) return
  const temp = fromAccountId.value
  fromAccountId.value = toAccountId.value
  toAccountId.value = temp
}

const fromAccount = computed(() => {
  return props.accounts.find((a) => a.id === fromAccountId.value) || null
})

const toAccount = computed(() => {
  return props.accounts.find((a) => a.id === toAccountId.value) || null
})

const availableToAccounts = computed(() => {
  return props.accounts.filter((a) => a.id !== fromAccountId.value)
})

// Map accounts to IconSelectOption matching TransactionForm style
const fromAccountOptions = computed<IconSelectOption[]>(() => {
  return props.accounts.map((acc) => ({
    label: acc.name,
    value: acc.id ?? 0,
    icon: acc.icon,
    color: acc.color,
    sublabel: `Saldo: ${formatCurrency(acc.balance)}`
  }))
})

const toAccountOptions = computed<IconSelectOption[]>(() => {
  return availableToAccounts.value.map((acc) => ({
    label: acc.name,
    value: acc.id ?? 0,
    icon: acc.icon,
    color: acc.color,
    sublabel: `Saldo: ${formatCurrency(acc.balance)}`
  }))
})

const expenseCategories = computed(() => {
  return props.categories.filter((c) => c.type === 'expense')
})

const selectedCategory = computed(() => {
  return expenseCategories.value.find((c) => c.id === categoryId.value) || null
})

// Auto-select first expense category if none selected for external transfer
watch(expenseCategories, (cats) => {
  if (!categoryId.value && cats.length > 0 && cats[0]?.id) {
    categoryId.value = cats[0].id
  }
}, { immediate: true })

const formatRupiah = (val: number) => {
  return formatCurrency(val)
}

const totalDeducted = computed(() => {
  return (amount.value || 0) + (transferFee.value || 0)
})

const fromAccountBalanceAfter = computed(() => {
  if (!fromAccount.value) return 0
  return fromAccount.value.balance - totalDeducted.value
})

const toAccountBalanceAfter = computed(() => {
  if (!toAccount.value) return 0
  return toAccount.value.balance + (amount.value || 0)
})

const isInternalDisabled = computed(() => {
  return transferType.value === 'internal' && !hasMultipleAccounts.value
})

const handleSubmit = () => {
  const newErrors: Record<string, string> = {}

  if (!fromAccountId.value) {
    newErrors.from_account_id = 'Pilih sumber dana asal'
  }

  if (amount.value <= 0) {
    newErrors.amount = 'Nominal transfer harus lebih besar dari 0'
  }

  if (transferFee.value < 0) {
    newErrors.transfer_fee = 'Biaya admin tidak boleh kurang dari 0'
  }

  if (transferType.value === 'internal') {
    if (!hasMultipleAccounts.value) {
      newErrors.to_account_id = 'Anda memerlukan minimal 2 dompet untuk transfer antar dompet'
    } else if (!toAccountId.value) {
      newErrors.to_account_id = 'Pilih sumber dana tujuan'
    } else if (fromAccountId.value === toAccountId.value) {
      newErrors.to_account_id = 'Sumber dana tujuan tidak boleh sama dengan asal'
    }
  } else {
    // External transfer
    if (!recipientName.value.trim()) {
      newErrors.recipient_name = 'Nama / rekening penerima harus diisi'
    }
    if (!categoryId.value) {
      newErrors.category_id = 'Pilih kategori pengeluaran'
    }
  }

  errors.value = newErrors
  if (Object.keys(newErrors).length > 0) return

  const dateTimestamp = transferDate.value || Date.now()

  emit('submit', {
    transfer_type: transferType.value,
    from_account_id: fromAccountId.value,
    to_account_id: transferType.value === 'internal' ? toAccountId.value : null,
    recipient_name: transferType.value === 'external' ? recipientName.value.trim() : undefined,
    category_id: transferType.value === 'external' ? categoryId.value : null,
    amount: amount.value,
    transfer_fee: transferFee.value || 0,
    transfer_date: dateTimestamp,
    description: description.value.trim()
  })
}
</script>

<template>
  <form class="flex flex-col gap-5" @submit.prevent="handleSubmit">
    <!-- Transfer Type Switcher (Internal vs External) -->
    <div class="flex flex-col gap-1.5">
      <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">Tipe Transfer</span>
      <div class="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-2xl">
        <button
          type="button"
          class="relative py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          :class="transferType === 'internal' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
          @click="transferType = 'internal'"
        >
          <i class="fa-solid fa-arrows-rotate text-xs"></i>
          <span>Antar Dompet</span>
          <span
            v-if="!hasMultipleAccounts"
            class="text-[9px] px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-600 font-semibold"
            title="Baru ada 1 dompet"
          >
            1 Akun
          </span>
        </button>
        <button
          type="button"
          class="py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
          :class="transferType === 'external' ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
          @click="transferType = 'external'"
        >
          <i class="fa-solid fa-paper-plane text-xs"></i>
          <span>Ke Orang Lain</span>
        </button>
      </div>
    </div>

    <!-- Informative Notice when internal transfer is clicked but user only has 1 account -->
    <div
      v-if="transferType === 'internal' && !hasMultipleAccounts"
      class="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100 text-indigo-900 text-xs flex flex-col gap-2.5 shadow-soft-xs"
    >
      <div class="flex items-center gap-2 font-bold text-indigo-950">
        <i class="fa-solid fa-circle-info text-sm text-indigo-600 shrink-0"></i>
        <span>Memerlukan Minimal 2 Dompet</span>
      </div>
      <p class="leading-relaxed text-slate-600">
        Anda saat ini baru memiliki dompet <strong>"{{ fromAccount?.name || 'Dompet Utama' }}"</strong>. Untuk memindahkan saldo antar dompet, Anda memerlukan minimal 2 dompet terdaftar.
      </p>
      <div class="flex items-center gap-2 pt-1 flex-wrap">
        <NuxtLink
          to="/profile/settings/accounts/create"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-soft-xs transition-all active:scale-95"
        >
          <i class="fa-solid fa-plus text-[10px]"></i>
          Tambah Dompet Baru
        </NuxtLink>
        <button
          type="button"
          class="px-3.5 py-2 rounded-xl border border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 font-bold text-xs transition-colors cursor-pointer"
          @click="transferType = 'external'"
        >
          Pindah Ke Transfer Orang Lain
        </button>
      </div>
    </div>

    <!-- Source Account Selection (Sumber Dana Asal) with BaseIconSelect -->
    <BaseIconSelect
      id="transfer-from-account"
      v-model="fromAccountId"
      label="Dari Dompet (Asal)"
      placeholder="Pilih Dompet Asal"
      :options="fromAccountOptions"
      :error="errors.from_account_id"
      required
    />

    <!-- Internal Transfer: Destination & Swap (only if has multiple accounts) -->
    <template v-if="transferType === 'internal' && hasMultipleAccounts">
      <!-- Swap / Direction Indicator for Internal Transfer -->
      <div class="flex justify-center -my-2 relative z-10">
        <button
          type="button"
          class="w-9 h-9 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-600 border border-indigo-200/80 flex items-center justify-center shadow-xs transition-all active:scale-90"
          title="Tukar Dompet Asal dan Tujuan"
          @click="swapAccounts"
        >
          <i class="fa-solid fa-arrow-down-up-across-line text-xs"></i>
        </button>
      </div>

      <!-- Destination Account Selection (Internal) with BaseIconSelect -->
      <BaseIconSelect
        id="transfer-to-account"
        v-model="toAccountId"
        label="Ke Dompet (Tujuan)"
        placeholder="Pilih Dompet Tujuan"
        :options="toAccountOptions"
        :error="errors.to_account_id"
        required
      />
    </template>

    <!-- External Transfer: Recipient Name & Category -->
    <template v-else-if="transferType === 'external'">
      <!-- Recipient Name -->
      <BaseInput
        id="transfer-recipient"
        v-model="recipientName"
        label="Nama / Rekening Penerima"
        placeholder="Contoh: Budi Santoso - BCA 123456"
        :error="errors.recipient_name"
        required
      />

      <!-- Category Selection for External Transfer -->
      <div class="flex flex-col gap-1.5 w-full">
        <label class="text-xs font-bold text-slate-400 uppercase tracking-wider select-none">
          Kategori Pengeluaran <span class="text-rose-500">*</span>
        </label>
        
        <button
          type="button"
          class="w-full border p-3 rounded-2xl text-sm font-semibold text-slate-700 bg-slate-50/50 hover:bg-slate-100/40 active:scale-[0.99] transition-all flex items-center justify-between gap-3 text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-100"
          :class="errors.category_id ? 'border-rose-400 bg-rose-50/20' : 'border-slate-100 hover:border-slate-200'"
          @click="showCategorySheet = true"
        >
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
            <span class="text-sm font-bold text-slate-800 truncate">{{ selectedCategory.name }}</span>
          </div>

          <span v-else class="text-sm font-semibold text-slate-400">
            Pilih Kategori Pengeluaran
          </span>

          <span class="text-slate-400 text-xs shrink-0 pr-1">
            <i class="fa-solid fa-chevron-right"></i>
          </span>
        </button>

        <span v-if="errors.category_id" class="text-xs font-semibold text-rose-500">
          {{ errors.category_id }}
        </span>

        <CategorySelectBottomSheet
          v-model:show="showCategorySheet"
          v-model="categoryId"
          :categories="expenseCategories"
          default-type="expense"
          :allow-switch-type="false"
        />
      </div>
    </template>

    <!-- Nominal Transfer -->
    <div class="flex flex-col gap-1.5">
      <BaseCurrencyInput
        id="transfer-amount"
        v-model="amount"
        label="Nominal Transfer"
        placeholder="0"
        :error="errors.amount"
        required
      />
    </div>

    <!-- Biaya Admin / Transfer Fee -->
    <div class="flex flex-col gap-1.5">
      <BaseCurrencyInput
        id="transfer-fee"
        v-model="transferFee"
        label="Biaya Admin (Opsional)"
        placeholder="0 (Gratis)"
        :error="errors.transfer_fee"
      />
      <!-- Quick fee pills -->
      <div class="flex items-center gap-1.5 mt-1 flex-wrap">
        <button
          type="button"
          class="text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-all cursor-pointer"
          :class="transferFee === 0 ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-slate-50 border-slate-200/80 text-slate-500 hover:bg-slate-100'"
          @click="setQuickFee(0)"
        >
          Gratis (Rp 0)
        </button>
        <button
          type="button"
          class="text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-all cursor-pointer"
          :class="transferFee === 2500 ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-slate-50 border-slate-200/80 text-slate-500 hover:bg-slate-100'"
          @click="setQuickFee(2500)"
        >
          BI-FAST (Rp 2.500)
        </button>
        <button
          type="button"
          class="text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-all cursor-pointer"
          :class="transferFee === 6500 ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-slate-50 border-slate-200/80 text-slate-500 hover:bg-slate-100'"
          @click="setQuickFee(6500)"
        >
          Antar Bank (Rp 6.500)
        </button>
      </div>
    </div>

    <!-- Tanggal Transfer (Consistent with TransactionDatePicker) -->
    <TransactionDatePicker
      v-model="transferDate"
      label="Tanggal Transfer"
    />

    <!-- Catatan -->
    <div class="flex flex-col gap-1.5">
      <BaseInput
        id="transfer-description"
        v-model="description"
        label="Catatan (Opsional)"
        placeholder="Contoh: Kirim uang kas, bayar patungan"
      />
    </div>

    <!-- Dynamic Transfer Calculation Summary Card -->
    <div class="p-4 bg-slate-100/80 rounded-2xl border border-slate-200/60 flex flex-col gap-2.5 text-xs text-slate-600">
      <div class="flex justify-between items-center">
        <span>Nominal Transfer</span>
        <span class="font-bold text-slate-800">{{ formatRupiah(amount || 0) }}</span>
      </div>

      <div class="flex justify-between items-center">
        <span>Biaya Admin</span>
        <span class="font-bold text-slate-800">{{ formatRupiah(transferFee || 0) }}</span>
      </div>

      <div class="border-t border-slate-200/80 my-0.5"></div>

      <div class="flex justify-between items-center font-bold text-sm text-slate-900">
        <span>Total Terpotong dari {{ fromAccount?.name || 'Dompet Asal' }}</span>
        <span class="text-rose-600">{{ formatRupiah(totalDeducted) }}</span>
      </div>

      <div class="text-[11px] text-slate-400 mt-1 flex flex-col gap-1">
        <span>• Saldo {{ fromAccount?.name }}: {{ formatRupiah(fromAccount?.balance || 0) }} &rarr; <strong>{{ formatRupiah(fromAccountBalanceAfter) }}</strong></span>
        <span v-if="transferType === 'internal' && toAccount && hasMultipleAccounts">• Saldo {{ toAccount?.name }}: {{ formatRupiah(toAccount?.balance || 0) }} &rarr; <strong class="text-emerald-600">{{ formatRupiah(toAccountBalanceAfter) }}</strong></span>
      </div>
    </div>

    <!-- Action Buttons -->
    <div class="flex items-center gap-3 mt-2">
      <BaseButton
        type="button"
        variant="secondary"
        size="md"
        @click="$emit('cancel')"
      >
        Batal
      </BaseButton>
      <BaseButton
        type="submit"
        variant="primary"
        size="md"
        class="flex-1"
        :loading="loading"
        :disabled="isInternalDisabled"
      >
        {{ isInternalDisabled ? 'Perlu Minimal 2 Dompet' : (isEdit ? 'Simpan Perubahan Transfer' : 'Kirim Transfer') }}
      </BaseButton>
    </div>
  </form>
</template>
