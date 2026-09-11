<script setup lang="ts">
import { computed } from 'vue'
import type { TransactionInterface } from '@/models/transaction.model'
import type { CategoryInterface } from '@/models/category.model'
import type { AccountInterface } from '@/models/account.model'
import BaseBottomSheet from '~/components/base/navigation/BaseBottomSheet.vue'
import TransactionAmount from '~/components/scaffold/transaction/TransactionAmount.vue'
import moment from 'moment'

const props = defineProps<{
  show: boolean
  transaction: TransactionInterface | null
  category?: CategoryInterface | null
  account?: AccountInterface | null
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'edit', transaction: TransactionInterface): void
  (e: 'delete', transaction: TransactionInterface): void
}>()

const formattedDate = computed(() => {
  if (!props.transaction) return ''
  return moment(props.transaction.transaction_date).format('dddd, DD MMMM YYYY')
})

const formattedCreated = computed(() => {
  if (!props.transaction) return ''
  return moment(props.transaction.created_at).format('DD MMM YYYY, HH:mm')
})

const handleClose = () => {
  emit('update:show', false)
}
</script>

<template>
  <BaseBottomSheet
    :show="show"
    title="Detail Transaksi"
    @update:show="emit('update:show', $event)"
  >
    <div v-if="transaction" class="flex flex-col gap-4 text-left pb-4">
      <!-- Amount Badge Header Card -->
      <div class="flex flex-col items-center justify-center p-5 rounded-2xl bg-gradient-to-b from-slate-50 to-slate-100/60 border border-slate-200/60 text-center">
        <!-- Category Icon Badge -->
        <div
          class="w-13 h-13 rounded-2xl flex items-center justify-center text-xl mb-2.5 shadow-sm"
          :style="{
            backgroundColor: (category?.color || '#00abc8') + '20',
            color: category?.color || '#00abc8'
          }"
        >
          <i :class="`fa-solid ${category?.icon || 'fa-receipt'}`"></i>
        </div>

        <span class="text-xs font-semibold uppercase tracking-wider mb-1" :class="transaction.type === 'income' ? 'text-emerald-600' : 'text-orange-600'">
          {{ transaction.type === 'income' ? 'Pemasukan' : 'Pengeluaran' }}
        </span>

        <TransactionAmount
          :amount="transaction.amount"
          :type="transaction.type"
          size="lg"
        />

        <span class="text-sm font-bold text-slate-800 mt-2 px-3 text-center">
          {{ transaction.description || category?.name || 'Tanpa Deskripsi' }}
        </span>
      </div>

      <!-- Detail Information Rows -->
      <div class="bg-white rounded-2xl border border-slate-100 divide-y divide-slate-100 overflow-hidden shadow-soft-sm text-xs font-semibold">
        <div class="px-4 py-3 flex items-center justify-between">
          <span class="text-slate-400 font-medium">Kategori</span>
          <div class="flex items-center gap-2 text-slate-700">
            <span
              class="w-2.5 h-2.5 rounded-full"
              :style="{ backgroundColor: category?.color || '#00abc8' }"
            ></span>
            <span>{{ category?.name || 'Umum' }}</span>
          </div>
        </div>

        <div class="px-4 py-3 flex items-center justify-between">
          <span class="text-slate-400 font-medium">Akun / Dompet</span>
          <span class="text-slate-700 flex items-center gap-1.5">
            <i :class="`fa-solid ${account?.icon || 'fa-wallet'} text-slate-400`"></i>
            {{ account?.name || 'Dompet Utama' }}
          </span>
        </div>

        <div class="px-4 py-3 flex items-center justify-between">
          <span class="text-slate-400 font-medium">Tanggal Transaksi</span>
          <span class="text-slate-700">{{ formattedDate }}</span>
        </div>

        <div class="px-4 py-3 flex items-center justify-between">
          <span class="text-slate-400 font-medium">Waktu Pencatatan</span>
          <span class="text-slate-500 font-normal">{{ formattedCreated }}</span>
        </div>
      </div>

      <!-- Action Buttons (Edit, Hapus, Tutup) -->
      <div class="grid grid-cols-2 gap-2.5 pt-2">
        <button
          type="button"
          class="py-3 bg-brand-50 hover:bg-brand-100 text-brand-700 font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all active:scale-95"
          @click="emit('edit', transaction); emit('update:show', false)"
        >
          <i class="fa-solid fa-pen text-xs"></i>
          Edit Transaksi
        </button>

        <button
          type="button"
          class="py-3 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all active:scale-95"
          @click="emit('delete', transaction); emit('update:show', false)"
        >
          <i class="fa-solid fa-trash-can text-xs"></i>
          Hapus Transaksi
        </button>
      </div>

      <button
        type="button"
        class="w-full py-2.5 text-xs font-semibold text-slate-400 hover:text-slate-600 transition-colors text-center"
        @click="handleClose"
      >
        Tutup
      </button>
    </div>
  </BaseBottomSheet>
</template>
