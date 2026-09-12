<script setup lang="ts">
import { ref, watch } from 'vue'
import BaseBottomSheet from '@/components/base/navigation/BaseBottomSheet.vue'
import BaseButton from '@/components/base/button/BaseButton.vue'
import {
  parseAndValidateTransactionCsv,
  type CsvPreviewResult,
  type CsvParsedRow
} from '@/services/csv.service'

interface Props {
  show: boolean
  userId?: number
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  userId: undefined,
  loading: false
})

const emit = defineEmits<{
  (e: 'update:show', val: boolean): void
  (e: 'import-confirmed', validRows: CsvParsedRow[]): void
}>()

const selectedFile = ref<globalThis.File | null>(null)
const isParsing = ref(false)
const previewResult = ref<CsvPreviewResult | null>(null)
const errorMessage = ref('')
const fileInputRef = ref<globalThis.HTMLInputElement | null>(null)

watch(
  () => props.show,
  (val) => {
    if (val) {
      resetState()
    }
  }
)

function resetState() {
  selectedFile.value = null
  previewResult.value = null
  errorMessage.value = ''
  isParsing.value = false
}

async function handleFileSelect(e: Event) {
  const target = e.target as globalThis.HTMLInputElement
  if (!target.files || target.files.length === 0) return

  const file = target.files[0]
  if (!file) return

  if (!file.name.toLowerCase().endsWith('.csv')) {
    errorMessage.value = 'Harap pilih file dengan format .csv'
    resetState()
    return
  }

  if (!props.userId) {
    errorMessage.value = 'User aktif tidak ditemukan'
    return
  }

  errorMessage.value = ''
  selectedFile.value = file
  isParsing.value = true

  const reader = new globalThis.FileReader()
  reader.onload = async (event) => {
    try {
      const content = (event.target?.result as string) || ''
      if (!content.trim()) {
        errorMessage.value = 'File CSV kosong'
        isParsing.value = false
        return
      }

      const result = await parseAndValidateTransactionCsv(props.userId!, content)
      previewResult.value = result

      if (result.totalRows === 0) {
        errorMessage.value = 'File CSV tidak memiliki baris data transaksi'
      }
    } catch (err: unknown) {
      errorMessage.value = err instanceof Error ? err.message : 'Gagal memproses file CSV'
      previewResult.value = null
    } finally {
      isParsing.value = false
    }
  }

  reader.onerror = () => {
    errorMessage.value = 'Gagal membaca isi file CSV'
    isParsing.value = false
  }

  reader.readAsText(file)
}

function triggerFileChoose() {
  fileInputRef.value?.click()
}

function handleConfirmImport() {
  if (!previewResult.value) return

  const validRows = previewResult.value.allParsedRows.filter(
    (row) => row.isValid && !row.isDuplicate
  )

  if (validRows.length === 0) {
    errorMessage.value = 'Tidak ada transaksi baru yang valid untuk diimpor'
    return
  }

  emit('import-confirmed', validRows)
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(amount)
}
</script>

<template>
  <BaseBottomSheet
    :show="show"
    title="Impor Transaksi CSV"
    @update:show="$emit('update:show', $event)"
  >
    <div class="flex flex-col gap-4 py-2">
      <!-- File Selector Dropzone -->
      <div
        class="border-2 border-dashed rounded-2xl p-5 text-center flex flex-col items-center justify-center cursor-pointer transition-all active:scale-[0.99]"
        :class="
          selectedFile
            ? 'border-brand-500 bg-brand-50/40'
            : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/80 hover:border-slate-300'
        "
        @click="triggerFileChoose"
      >
        <input
          ref="fileInputRef"
          type="file"
          accept=".csv"
          class="hidden"
          @change="handleFileSelect"
        />

        <div
          class="w-11 h-11 rounded-xl flex items-center justify-center text-lg mb-2 shadow-xs"
          :class="selectedFile ? 'bg-brand-500 text-white' : 'bg-white text-slate-400 border border-slate-100'"
        >
          <i :class="selectedFile ? 'fa-solid fa-file-csv' : 'fa-solid fa-file-arrow-up'"></i>
        </div>

        <template v-if="selectedFile">
          <span class="text-xs font-bold text-slate-800 truncate max-w-[260px]">
            {{ selectedFile.name }}
          </span>
          <span class="text-[10px] text-slate-400 font-medium mt-0.5">
            {{ (selectedFile.size / 1024).toFixed(1) }} KB &bull; Klik untuk mengganti file
          </span>
        </template>

        <template v-else>
          <span class="text-xs font-bold text-slate-700">Pilih File CSV</span>
          <span class="text-[10px] text-slate-400 font-medium mt-0.5">
            Kolom: Tanggal, Tipe, Kategori, Dompet, Jumlah, Catatan
          </span>
        </template>
      </div>

      <!-- Parsing Spinner -->
      <div v-if="isParsing" class="flex items-center justify-center gap-2 py-4 text-xs font-semibold text-brand-600">
        <i class="fa-solid fa-circle-notch fa-spin"></i>
        <span>Memvalidasi format & memeriksa duplikasi...</span>
      </div>

      <!-- Error Message if any -->
      <div v-if="errorMessage" class="bg-rose-50 text-rose-600 rounded-xl p-3 text-xs font-medium border border-rose-100 flex items-start gap-2">
        <i class="fa-solid fa-circle-exclamation mt-0.5 text-xs flex-shrink-0"></i>
        <span>{{ errorMessage }}</span>
      </div>

      <!-- Analysis Summary Badges -->
      <div v-if="previewResult && !isParsing" class="flex flex-col gap-3">
        <div class="grid grid-cols-4 gap-2">
          <!-- Total -->
          <div class="bg-slate-50 border border-slate-200/60 rounded-xl p-2 text-center">
            <span class="text-[10px] font-bold text-slate-400 block uppercase">Total</span>
            <span class="text-sm font-extrabold text-slate-700">{{ previewResult.totalRows }}</span>
          </div>
          <!-- Valid -->
          <div class="bg-emerald-50 border border-emerald-100 rounded-xl p-2 text-center">
            <span class="text-[10px] font-bold text-emerald-600 block uppercase">Siap</span>
            <span class="text-sm font-extrabold text-emerald-700">{{ previewResult.validRows }}</span>
          </div>
          <!-- Duplicates -->
          <div class="bg-amber-50 border border-amber-100 rounded-xl p-2 text-center">
            <span class="text-[10px] font-bold text-amber-600 block uppercase">Duplikat</span>
            <span class="text-sm font-extrabold text-amber-700">{{ previewResult.duplicateRows }}</span>
          </div>
          <!-- Errors -->
          <div class="bg-rose-50 border border-rose-100 rounded-xl p-2 text-center">
            <span class="text-[10px] font-bold text-rose-600 block uppercase">Error</span>
            <span class="text-sm font-extrabold text-rose-700">{{ previewResult.invalidRows }}</span>
          </div>
        </div>

        <!-- Preview Table (Max 20 rows) -->
        <div class="border border-slate-200 rounded-xl overflow-hidden bg-white">
          <div class="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center justify-between text-[11px] font-bold text-slate-600">
            <span>Pratinjau Data (Maks. 20 Baris)</span>
            <span class="text-[10px] text-slate-400 font-normal">
              {{ previewResult.previewRows.length }} dari {{ previewResult.totalRows }} baris
            </span>
          </div>

          <div class="max-h-56 overflow-y-auto divide-y divide-slate-100 text-[11px]">
            <div
              v-for="row in previewResult.previewRows"
              :key="row.rowNumber"
              class="p-2.5 flex items-center justify-between gap-2 hover:bg-slate-50/80 transition-colors"
            >
              <div class="flex flex-col min-w-0 flex-1">
                <div class="flex items-center gap-1.5 mb-0.5">
                  <span class="text-[10px] font-bold text-slate-400">#{{ row.rowNumber }}</span>
                  <span class="font-bold text-slate-800 truncate">{{ row.dateStr || '-' }}</span>
                  <span
                    class="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase"
                    :class="
                      row.type === 'expense'
                        ? 'bg-rose-50 text-rose-600'
                        : row.type === 'income'
                          ? 'bg-emerald-50 text-emerald-600'
                          : 'bg-blue-50 text-blue-600'
                    "
                  >
                    {{ row.type === 'expense' ? 'Keluar' : row.type === 'income' ? 'Masuk' : 'Transfer' }}
                  </span>
                </div>
                <div class="text-[10px] text-slate-500 truncate">
                  {{ row.categoryName || 'Tanpa Kategori' }} &bull; {{ row.accountName || 'Akun Default' }}
                  <template v-if="row.description"> &bull; {{ row.description }}</template>
                </div>
              </div>

              <div class="flex flex-col items-end flex-shrink-0">
                <span class="font-extrabold text-xs text-slate-800">
                  {{ formatCurrency(row.amount) }}
                </span>
                <span
                  v-if="!row.isValid"
                  class="text-[9px] font-bold text-rose-600 flex items-center gap-1"
                >
                  <i class="fa-solid fa-triangle-exclamation"></i>
                  Format Salah
                </span>
                <span
                  v-else-if="row.isDuplicate"
                  class="text-[9px] font-bold text-amber-600 flex items-center gap-1"
                >
                  <i class="fa-solid fa-copy"></i>
                  Duplikat
                </span>
                <span
                  v-else
                  class="text-[9px] font-bold text-emerald-600 flex items-center gap-1"
                >
                  <i class="fa-solid fa-check"></i>
                  Siap
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Info Notice -->
        <div class="bg-slate-100/70 rounded-xl p-3 border border-slate-200/60 flex items-start gap-2 text-[11px] text-slate-500 leading-relaxed">
          <i class="fa-solid fa-circle-info text-brand-500 mt-0.5 flex-shrink-0"></i>
          <span>
            Baris berstatus <strong>Duplikat</strong> dan <strong>Format Salah</strong> akan otomatis dilewati demi menjaga keutuhan data keuangan Anda.
          </span>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="flex items-center gap-3 pt-2">
        <BaseButton
          type="button"
          variant="secondary"
          class="flex-1"
          :disabled="loading || isParsing"
          @click="$emit('update:show', false)"
        >
          Batal
        </BaseButton>

        <BaseButton
          type="button"
          variant="primary"
          class="flex-1"
          :loading="loading"
          :disabled="!previewResult || previewResult.validRows === 0 || loading || isParsing"
          @click="handleConfirmImport"
        >
          <template v-if="previewResult && previewResult.validRows > 0">
            Impor {{ previewResult.validRows }} Baris
          </template>
          <template v-else>
            Mulai Impor
          </template>
        </BaseButton>
      </div>
    </div>
  </BaseBottomSheet>
</template>
