<script setup lang="ts">
import { computed } from 'vue'
import type { TransferInterface } from '@/models/transfer.model'
import type { AccountInterface } from '@/models/account.model'
import type { CategoryInterface } from '@/models/category.model'
import BaseBottomSheet from '@/components/base/navigation/BaseBottomSheet.vue'
import BaseButton from '@/components/base/button/BaseButton.vue'
import moment from 'moment'

const props = defineProps<{
  show: boolean
  transfer: TransferInterface | null
  fromAccount?: AccountInterface | null
  toAccount?: AccountInterface | null
  category?: CategoryInterface | null
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'edit', transfer: TransferInterface): void
  (e: 'delete', transfer: TransferInterface): void
}>()

const formatRupiah = (val: number) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(val)
}

const formattedDate = computed(() => {
  if (!props.transfer) return ''
  return moment(props.transfer.transfer_date).format('dddd, DD MMMM YYYY')
})

const formattedCreated = computed(() => {
  if (!props.transfer) return ''
  return moment(props.transfer.created_at).format('DD MMM YYYY, HH:mm')
})

const totalDeducted = computed(() => {
  if (!props.transfer) return 0
  return props.transfer.amount + props.transfer.transfer_fee
})
</script>

<template>
  <BaseBottomSheet
    :show="show"
    title="Detail Transfer"
    @update:show="emit('update:show', $event)"
  >
    <div v-if="transfer" class="flex flex-col gap-4 text-left pb-4">
      <!-- Amount Badge Header Card -->
      <div class="flex flex-col items-center justify-center p-5 rounded-2xl bg-gradient-to-b from-indigo-50/60 to-indigo-100/40 border border-indigo-100 text-center">
        <div class="w-13 h-13 rounded-2xl flex items-center justify-center text-xl mb-2.5 shadow-sm bg-indigo-500 text-white">
          <i class="fa-solid fa-arrow-right-arrow-left"></i>
        </div>

        <span class="text-xs font-bold uppercase tracking-wider mb-1 text-indigo-700">
          {{ transfer.transfer_type === 'internal' ? 'Transfer Antar Dompet' : 'Transfer Ke Orang Lain' }}
        </span>

        <span class="text-2xl font-extrabold text-slate-900 mt-1">
          {{ formatRupiah(transfer.amount) }}
        </span>

        <span class="text-xs font-semibold text-slate-500 mt-1 px-3 text-center">
          {{ transfer.description || (transfer.transfer_type === 'internal' ? 'Mutasi Antar Rekening' : `Transfer ke ${transfer.recipient_name}`) }}
        </span>
      </div>

      <!-- Detail Information Rows -->
      <div class="bg-white rounded-2xl border border-slate-100 divide-y divide-slate-100 overflow-hidden shadow-soft-sm text-xs font-semibold">
        <!-- From Account -->
        <div class="px-4 py-3 flex items-center justify-between">
          <span class="text-slate-400 font-medium">Dari Dompet (Asal)</span>
          <span class="text-slate-800 font-bold flex items-center gap-1.5">
            <i class="fa-solid fa-wallet text-slate-400"></i>
            {{ fromAccount?.name || 'Dompet Asal' }}
          </span>
        </div>

        <!-- Destination (Internal or External) -->
        <div v-if="transfer.transfer_type === 'internal'" class="px-4 py-3 flex items-center justify-between">
          <span class="text-slate-400 font-medium">Ke Dompet (Tujuan)</span>
          <span class="text-slate-800 font-bold flex items-center gap-1.5">
            <i class="fa-solid fa-wallet text-indigo-500"></i>
            {{ toAccount?.name || 'Dompet Tujuan' }}
          </span>
        </div>

        <div v-else class="px-4 py-3 flex items-center justify-between">
          <span class="text-slate-400 font-medium">Penerima</span>
          <span class="text-slate-800 font-bold flex items-center gap-1.5">
            <i class="fa-solid fa-user text-brand-500"></i>
            {{ transfer.recipient_name }}
          </span>
        </div>

        <!-- Category for External Transfer -->
        <div v-if="transfer.transfer_type === 'external' && category" class="px-4 py-3 flex items-center justify-between">
          <span class="text-slate-400 font-medium">Kategori Pengeluaran</span>
          <span class="text-slate-800 flex items-center gap-1.5">
            <span
              class="w-2.5 h-2.5 rounded-full"
              :style="{ backgroundColor: category.color || '#3b82f6' }"
            ></span>
            {{ category.name }}
          </span>
        </div>

        <!-- Admin Fee -->
        <div class="px-4 py-3 flex items-center justify-between">
          <span class="text-slate-400 font-medium">Biaya Admin</span>
          <span class="text-slate-700">
            {{ transfer.transfer_fee > 0 ? formatRupiah(transfer.transfer_fee) : 'Gratis (Rp 0)' }}
          </span>
        </div>

        <!-- Total Deducted -->
        <div class="px-4 py-3 flex items-center justify-between bg-slate-50/50">
          <span class="text-slate-600 font-bold">Total Terpotong</span>
          <span class="text-rose-600 font-bold text-sm">
            {{ formatRupiah(totalDeducted) }}
          </span>
        </div>

        <!-- Transfer Date -->
        <div class="px-4 py-3 flex items-center justify-between">
          <span class="text-slate-400 font-medium">Tanggal Transfer</span>
          <span class="text-slate-700">{{ formattedDate }}</span>
        </div>

        <!-- Created At -->
        <div class="px-4 py-3 flex items-center justify-between">
          <span class="text-slate-400 font-medium">Dicatat Pada</span>
          <span class="text-slate-500 font-normal">{{ formattedCreated }}</span>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="flex items-center gap-3 mt-2">
        <BaseButton
          type="button"
          variant="secondary"
          size="md"
          class="flex-1"
          @click="emit('delete', transfer)"
        >
          <template #leftIcon>
            <i class="fa-solid fa-trash-can text-red-500"></i>
          </template>
          Hapus Transfer
        </BaseButton>

        <BaseButton
          type="button"
          variant="primary"
          size="md"
          class="flex-1"
          @click="emit('edit', transfer)"
        >
          <template #leftIcon>
            <i class="fa-solid fa-pen"></i>
          </template>
          Edit Transfer
        </BaseButton>
      </div>
    </div>
  </BaseBottomSheet>
</template>
