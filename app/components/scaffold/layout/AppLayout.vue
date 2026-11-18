<script setup lang="ts">
import AppHeader from '@/components/scaffold/layout/AppHeader.vue'
import AppNavigation from '@/components/scaffold/layout/AppNavigation.vue'
import BaseBottomSheet from '@/components/base/navigation/BaseBottomSheet.vue'
import BaseToast from '@/components/base/feedback/BaseToast.vue'
import PwaInstallBanner from '@/components/scaffold/layout/PwaInstallBanner.vue'

const showBottomSheet = ref(false)
const router = useRouter()

const openMenu = () => {
  showBottomSheet.value = true
}

const navigateTo = (path: string) => {
  showBottomSheet.value = false
  router.push(path)
}
</script>

<template>
  <div class="relative w-full max-w-md h-screen h-[100dvh] mx-auto bg-slate-50 flex flex-col shadow-[0_0_40px_rgba(0,0,0,0.15)] overflow-hidden">
    <!-- Header -->
    <AppHeader />

    <!-- PWA Install Banner -->
    <PwaInstallBanner />

    <!-- Main Content Area -->
    <main class="flex-1 overflow-y-auto no-scrollbar w-full pb-20">
      <slot />
    </main>

    <!-- Bottom Navigation (Fixed at bottom inside max-w-md container) -->
    <div class="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 pointer-events-none">
      <div class="pointer-events-auto">
        <AppNavigation @fab-click="openMenu" />
      </div>
    </div>

    <!-- Global Bottom Sheet -->
    <BaseBottomSheet v-model:show="showBottomSheet" :show-close-button="false">
      <div class="flex flex-col gap-4 text-center">
        <h3 class="text-lg font-bold text-slate-800 mb-2">Catat Transaksi</h3>
        
        <div class="grid grid-cols-4 gap-2">
          <!-- Income Button -->
          <button
            type="button"
            class="flex flex-col items-center justify-center p-2.5 bg-emerald-50 hover:bg-emerald-100/80 rounded-2xl border border-emerald-100 transition-all duration-300 active:scale-95 group cursor-pointer"
            @click="navigateTo('/transaction/income')"
          >
            <div class="w-11 h-11 rounded-full bg-emerald-500 text-white flex items-center justify-center text-base mb-1.5 shadow-md shadow-emerald-200 group-hover:scale-110 transition-transform">
              <i class="fa-solid fa-arrow-down"></i>
            </div>
            <span class="text-[11px] font-bold text-emerald-800 truncate">Pemasukan</span>
          </button>

          <!-- Expense Button -->
          <button
            type="button"
            class="flex flex-col items-center justify-center p-2.5 bg-orange-50 hover:bg-orange-100/80 rounded-2xl border border-orange-100 transition-all duration-300 active:scale-95 group cursor-pointer"
            @click="navigateTo('/transaction/expense')"
          >
            <div class="w-11 h-11 rounded-full bg-orange-500 text-white flex items-center justify-center text-base mb-1.5 shadow-md shadow-orange-200 group-hover:scale-110 transition-transform">
              <i class="fa-solid fa-arrow-up"></i>
            </div>
            <span class="text-[11px] font-bold text-orange-800 truncate">Pengeluaran</span>
          </button>

          <!-- Transfer Button -->
          <button
            type="button"
            class="flex flex-col items-center justify-center p-2.5 bg-indigo-50 hover:bg-indigo-100/80 rounded-2xl border border-indigo-100 transition-all duration-300 active:scale-95 group cursor-pointer"
            @click="navigateTo('/transaction/transfer')"
          >
            <div class="w-11 h-11 rounded-full bg-indigo-500 text-white flex items-center justify-center text-base mb-1.5 shadow-md shadow-indigo-200 group-hover:scale-110 transition-transform">
              <i class="fa-solid fa-arrow-right-arrow-left"></i>
            </div>
            <span class="text-[11px] font-bold text-indigo-800 truncate">Transfer</span>
          </button>

          <!-- Debt / Loan Button -->
          <button
            type="button"
            class="flex flex-col items-center justify-center p-2.5 bg-cyan-50 hover:bg-cyan-100/80 rounded-2xl border border-cyan-100 transition-all duration-300 active:scale-95 group cursor-pointer"
            @click="navigateTo('/loans/create')"
          >
            <div class="w-11 h-11 rounded-full bg-cyan-500 text-white flex items-center justify-center text-base mb-1.5 shadow-md shadow-cyan-200 group-hover:scale-110 transition-transform">
              <i class="fa-solid fa-handshake"></i>
            </div>
            <span class="text-[11px] font-bold text-cyan-800 truncate">Hutang</span>
          </button>
        </div>

        <button
          type="button"
          class="mt-4 py-3 text-sm font-medium text-slate-500 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
          @click="showBottomSheet = false"
        >
          Batal
        </button>
      </div>
    </BaseBottomSheet>

    <!-- Global Toast notification feedback -->
    <BaseToast />
  </div>
</template>
