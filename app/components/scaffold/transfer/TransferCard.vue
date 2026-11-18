<script setup lang="ts">
import { computed } from 'vue'
import type { TransferInterface } from '@/models/transfer.model'
import type { AccountInterface } from '@/models/account.model'
import type { CategoryInterface } from '@/models/category.model'
import moment from 'moment'

const props = defineProps<{
  transfer: TransferInterface
  fromAccount?: AccountInterface | null
  toAccount?: AccountInterface | null
  category?: CategoryInterface | null
  searchQuery?: string
}>()

defineEmits<{
  (e: 'click', transfer: TransferInterface): void
  (e: 'edit', transfer: TransferInterface): void
  (e: 'delete', transfer: TransferInterface): void
}>()

const formattedDate = computed(() => {
  return moment(props.transfer.transfer_date).format('DD MMM YYYY')
})

const formatRupiah = (val: number) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(val)
}

const displayTitle = computed(() => {
  if (props.transfer.description) return props.transfer.description
  if (props.transfer.transfer_type === 'internal') {
    return 'Transfer Antar Dompet'
  }
  return `Transfer ke ${props.transfer.recipient_name || 'Orang Lain'}`
})

const displaySubtitle = computed(() => {
  const fromName = props.fromAccount?.name || 'Dompet'
  if (props.transfer.transfer_type === 'internal') {
    const toName = props.toAccount?.name || 'Dompet'
    return `${fromName} → ${toName} • ${formattedDate.value}`
  }
  const toRecipient = props.transfer.recipient_name || 'Orang Lain'
  const catName = props.category?.name ? ` • ${props.category.name}` : ''
  return `${fromName} → ${toRecipient}${catName} • ${formattedDate.value}`
})
</script>

<template>
  <div
    class="bg-white rounded-2xl p-4 shadow-soft-sm border border-slate-100/80 hover:border-slate-200 transition-all flex items-center justify-between gap-3 group cursor-pointer"
    @click="$emit('click', transfer)"
  >
    <div class="flex items-center gap-3.5 min-w-0">
      <!-- Transfer Icon -->
      <div
        class="w-11 h-11 rounded-2xl flex items-center justify-center text-base shrink-0 transition-transform group-hover:scale-105 bg-indigo-50 text-indigo-600"
      >
        <i class="fa-solid fa-arrow-right-arrow-left"></i>
      </div>

      <!-- Description & Metadata -->
      <div class="flex flex-col min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-sm font-bold text-slate-800 truncate">
            {{ displayTitle }}
          </span>
          <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-100/60">
            Transfer
          </span>
        </div>
        <span class="text-[11px] text-slate-400 font-medium mt-0.5 truncate">
          {{ displaySubtitle }}
        </span>
      </div>
    </div>

    <!-- Amount & Actions -->
    <div class="flex items-center gap-2 shrink-0">
      <div class="flex flex-col items-end">
        <span class="text-sm font-bold text-indigo-600">
          {{ formatRupiah(transfer.amount) }}
        </span>
        <span v-if="transfer.transfer_fee > 0" class="text-[10px] font-medium text-slate-400">
          Fee: {{ formatRupiah(transfer.transfer_fee) }}
        </span>
      </div>

      <div class="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity" @click.stop>
        <button
          type="button"
          class="w-7 h-7 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-brand-600 transition-colors cursor-pointer"
          title="Edit Transfer"
          @click="$emit('edit', transfer)"
        >
          <i class="fa-solid fa-pen text-[10px]"></i>
        </button>
        <button
          type="button"
          class="w-7 h-7 flex items-center justify-center rounded-full hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
          title="Hapus Transfer"
          @click="$emit('delete', transfer)"
        >
          <i class="fa-solid fa-trash-can text-[10px]"></i>
        </button>
      </div>
    </div>
  </div>
</template>

