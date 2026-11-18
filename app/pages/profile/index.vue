<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useActiveUser } from '@/composables/useActiveUser'
import { useToast } from '@/composables/useToast'
import { restoreDefaultData, resetDatabase } from '@/services/user.service'
import {
  exportTransactionsToCsv,
  exportTransfersToCsv,
  exportAccountsToCsv,
  exportCategoriesToCsv,
  exportGoalsToCsv,
  exportLoansToCsv,
  executeTransactionImport,
  downloadCsvFile,
  type CsvParsedRow,
  type ExportPeriod
} from '@/services/csv.service'
import SettingGroup from '@/components/scaffold/settings/SettingGroup.vue'
import SettingItem from '@/components/scaffold/settings/SettingItem.vue'
import ImportCsvDialog from '@/components/scaffold/settings/ImportCsvDialog.vue'
import ExportCsvDialog from '@/components/scaffold/settings/ExportCsvDialog.vue'
import BaseDialog from '@/components/base/feedback/BaseDialog.vue'
import BaseBottomSheet from '@/components/base/navigation/BaseBottomSheet.vue'
import { usePwaInstall } from '@/composables/usePwaInstall'

const { activeUser, refreshActiveUser } = useActiveUser()
const { showToast } = useToast()
const { isInstalled, installApp } = usePwaInstall()

const showImportDialog = ref(false)
const showExportDialog = ref(false)
const showSeederDialog = ref(false)
const showResetDialog = ref(false)
const showAboutDialog = ref(false)

const loadingAction = ref(false)

const handleInstallClick = async () => {
  const installed = await installApp()
  if (installed) {
    showToast('Aplikasi berhasil dipasang! 🎉', 'success')
  }
}

onMounted(() => {
  refreshActiveUser()
})

// 1. Import CSV Handler
const handleConfirmImportCsv = async (validRows: CsvParsedRow[]) => {
  if (!activeUser.value?.id) {
    showToast('User tidak ditemukan', 'error')
    return
  }

  loadingAction.value = true
  try {
    const result = await executeTransactionImport(activeUser.value.id, validRows)
    showImportDialog.value = false

    if (result.importedCount > 0) {
      showToast(`Berhasil mengimpor ${result.importedCount} transaksi! 📥`, 'success')
    }

    if (result.duplicateCount > 0 || result.skippedCount > 0) {
      globalThis.setTimeout(() => {
        showToast(
          `${result.duplicateCount} duplikat dilewati, ${result.failedCount} gagal`,
          'info'
        )
      }, 1200)
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengimpor transaksi'
    showToast(msg, 'error')
  } finally {
    loadingAction.value = false
  }
}

// 2. Unified Export Selected Modules Handler
const handleExportSelected = async (payload: {
  modules: Array<'transactions' | 'transfers' | 'accounts' | 'categories' | 'goals' | 'loans'>
  period: ExportPeriod
  startDate?: string
  endDate?: string
}) => {
  if (!activeUser.value?.id) return
  if (payload.modules.length === 0) return

  loadingAction.value = true
  try {
    const userId = activeUser.value.id
    const userName = activeUser.value.name

    const tasks: Promise<{ content: string; filename: string }>[] = []

    for (const mod of payload.modules) {
      if (mod === 'transactions') {
        tasks.push(
          exportTransactionsToCsv(userId, {
            period: payload.period,
            startDate: payload.startDate,
            endDate: payload.endDate,
            userName
          })
        )
      } else if (mod === 'transfers') {
        tasks.push(
          exportTransfersToCsv(userId, {
            period: payload.period,
            startDate: payload.startDate,
            endDate: payload.endDate,
            userName
          })
        )
      } else if (mod === 'accounts') {
        tasks.push(exportAccountsToCsv(userId, { userName }))
      } else if (mod === 'categories') {
        tasks.push(exportCategoriesToCsv(userId, { userName }))
      } else if (mod === 'goals') {
        tasks.push(exportGoalsToCsv(userId, { userName }))
      } else if (mod === 'loans') {
        tasks.push(exportLoansToCsv(userId, { userName }))
      }
    }

    const results = await Promise.all(tasks)
    for (const res of results) {
      downloadCsvFile(res.filename, res.content)
    }

    showExportDialog.value = false
    const firstResult = results[0]
    const toastMessage = results.length === 1 && firstResult
      ? `File ${firstResult.filename} berhasil diunduh! 📤`
      : `${results.length} file CSV modul berhasil diunduh! 📦`
    showToast(toastMessage, 'success')
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengekspor data CSV'
    showToast(msg, 'error')
  } finally {
    loadingAction.value = false
  }
}

// 3. Restore Seeder Handler
const handleRunSeeder = async () => {
  loadingAction.value = true
  try {
    const result = await restoreDefaultData()
    await refreshActiveUser()
    showSeederDialog.value = false
    showToast(`Data default berhasil diperiksa & ditambahkan! (${result.categoriesCount} kategori)`, 'success')
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal merestorasi data default'
    showToast(msg, 'error')
  } finally {
    loadingAction.value = false
  }
}

// 4. Reset Database Handler
const handleResetDatabase = async () => {
  loadingAction.value = true
  try {
    await resetDatabase()
    await refreshActiveUser()
    showResetDialog.value = false
    showToast('Database berhasil direset penuh & disiapkan ulang! 🧹', 'success')
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mereset database'
    showToast(msg, 'error')
  } finally {
    loadingAction.value = false
  }
}
</script>

<template>
  <div class="px-6 py-4 flex flex-col gap-6">
    <!-- Active User Profile Card -->
    <NuxtLink
      to="/profile/users"
      class="bg-white rounded-3xl p-5 shadow-soft-sm border border-slate-100/50 flex items-center justify-between gap-4 cursor-pointer hover:border-slate-200 transition-all select-none"
    >
      <div class="flex items-center gap-4 min-w-0">
        <div class="w-16 h-16 rounded-2xl bg-brand-500 text-white flex items-center justify-center text-3xl font-extrabold shadow-md shadow-brand-100 flex-shrink-0">
          {{ activeUser?.name ? activeUser.name.charAt(0).toUpperCase() : 'Y' }}
        </div>
        <div class="flex flex-col min-w-0">
          <h3 class="text-lg font-bold text-slate-800 truncate">
            {{ activeUser?.name || 'Pengguna' }}
          </h3>
          <span class="text-xs text-slate-400 font-medium">Pengguna Utama Moni7</span>
        </div>
      </div>
      <i class="fa-solid fa-chevron-right text-slate-300 text-xs flex-shrink-0"></i>
    </NuxtLink>

    <!-- Group 1: Pengelolaan / Management -->
    <SettingGroup title="Pengelolaan">
      <SettingItem
        title="Kelola Pengguna"
        subtitle="Ganti atau tambah profil pengguna"
        icon="fa-users"
        icon-color="text-indigo-500"
        to="/profile/users"
      />

      <SettingItem
        title="Kelola Akun / Dompet"
        subtitle="Atur dompet Cash, Bank, E-Wallet"
        icon="fa-wallet"
        icon-color="text-emerald-500"
        to="/profile/settings/accounts"
      />

      <SettingItem
        title="Kelola Kategori"
        subtitle="Atur kategori pemasukan & pengeluaran"
        icon="fa-tags"
        icon-color="text-amber-500"
        to="/profile/settings/categories"
      />
    </SettingGroup>

    <!-- Group 2: Data & Cadangan / Import Export & Database -->
    <SettingGroup title="Data & Cadangan">
      <SettingItem
        title="Impor Transaksi (CSV)"
        subtitle="Impor riwayat transaksi dari file CSV"
        icon="fa-file-import"
        icon-color="text-brand-500"
        @click="showImportDialog = true"
      />

      <SettingItem
        title="Ekspor Data (CSV)"
        subtitle="Unduh data transaksi, akun, target, dll."
        icon="fa-file-export"
        icon-color="text-purple-500"
        @click="showExportDialog = true"
      />

      <SettingItem
        title="Restorasi Data Default (Seeder)"
        subtitle="Pulihkan akun cash & kategori awal"
        icon="fa-database"
        icon-color="text-cyan-500"
        @click="showSeederDialog = true"
      />

      <SettingItem
        title="Reset Database"
        subtitle="Hapus seluruh data & buat ulang database"
        icon="fa-triangle-exclamation"
        danger
        @click="showResetDialog = true"
      />
    </SettingGroup>

    <!-- Group 3: Informasi & Instalasi Aplikasi -->
    <SettingGroup title="Aplikasi & PWA">
      <SettingItem
        v-if="!isInstalled"
        title="Install Aplikasi Moni7"
        subtitle="Pasang ke layar utama untuk akses instan & offline"
        icon="fa-mobile-screen-button"
        icon-color="text-brand-500"
        badge="Install"
        @click="handleInstallClick"
      />
      <SettingItem
        v-else
        title="Aplikasi Terpasang (PWA)"
        subtitle="Berjalan di mode standalone offline"
        icon="fa-circle-check"
        icon-color="text-emerald-500"
        badge="Aktif"
      />

      <SettingItem
        title="Informasi Aplikasi Moni7"
        subtitle="PWA Offline-First Mobile Finance"
        icon="fa-circle-info"
        icon-color="text-slate-500"
        badge="v1.0.0"
        @click="showAboutDialog = true"
      />
    </SettingGroup>

    <!-- Modals & BottomSheets -->

    <!-- 1. Import CSV BottomSheet -->
    <ImportCsvDialog
      v-model:show="showImportDialog"
      :user-id="activeUser?.id"
      :loading="loadingAction"
      @import-confirmed="handleConfirmImportCsv"
    />

    <!-- 2. Export CSV BottomSheet -->
    <ExportCsvDialog
      v-model:show="showExportDialog"
      :loading="loadingAction"
      @export-selected="handleExportSelected"
    />

    <!-- 3. Restore Default Data (Seeder) Confirmation Dialog -->
    <BaseDialog
      :show="showSeederDialog"
      title="Restorasi Data Default?"
      description="Tindakan ini akan memeriksa dan menambahkan data awal (Akun Cash & Kategori standar) jika belum ada tanpa menghapus data Anda saat ini."
      variant="info"
      confirm-text="Jalankan Restorasi"
      cancel-text="Batal"
      :loading="loadingAction"
      @confirm="handleRunSeeder"
      @cancel="showSeederDialog = false"
      @update:show="showSeederDialog = $event"
    />

    <!-- 4. Reset Database Confirmation Dialog -->
    <BaseDialog
      :show="showResetDialog"
      title="Reset Seluruh Database?"
      description="PERINGATAN: Seluruh data (Pengguna, Akun, Transaksi, Target, Hutang) akan DIHAPUS PERMANEN. Database akan diinisialisasi ulang dari awal."
      variant="danger"
      confirm-text="Ya, Reset Database"
      cancel-text="Batal"
      :loading="loadingAction"
      @confirm="handleResetDatabase"
      @cancel="showResetDialog = false"
      @update:show="showResetDialog = $event"
    />

    <!-- 5. About App BottomSheet -->
    <BaseBottomSheet
      v-model:show="showAboutDialog"
      title="Tentang Moni7"
    >
      <div class="flex flex-col items-center text-center gap-3 py-2">
        <img
          src="/icon-192.png"
          alt="Moni7 Icon"
          class="w-16 h-16 rounded-2xl shadow-md border border-slate-100 object-cover mb-1"
        />
        <h3 class="text-base font-extrabold text-slate-800">Moni7 Personal Finance</h3>
        <span class="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-full">Versi 1.0.0 Production Ready</span>

        <p class="text-xs text-slate-500 leading-relaxed max-w-xs mt-2">
          Aplikasi pencatat keuangan pribadi modern berbasis PWA Offline-First. Seluruh data Anda tersimpan 100% aman di dalam perangkat lokal menggunakan IndexedDB.
        </p>

        <div class="w-full grid grid-cols-2 gap-2 text-[11px] font-semibold text-slate-600 pt-3 border-t border-slate-100">
          <div class="bg-slate-50 rounded-xl p-2.5 flex flex-col items-center">
            <span class="text-[9px] text-slate-400 font-medium">Framework</span>
            <span>Nuxt 4 & Vue 3</span>
          </div>
          <div class="bg-slate-50 rounded-xl p-2.5 flex flex-col items-center">
            <span class="text-[9px] text-slate-400 font-medium">Penyimpanan</span>
            <span>Native IndexedDB</span>
          </div>
        </div>

        <!-- Copyright -->
        <div class="mt-4 text-center w-full">
          <p class="text-sm font-semibold text-slate-400">Presented by <a href="https://github.com/NichiNect" class="text-sky-500 font-bold">NichiNect</a></p>
        </div>
      </div>
    </BaseBottomSheet>
  </div>
</template>
