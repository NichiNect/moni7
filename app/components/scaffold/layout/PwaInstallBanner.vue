<script setup lang="ts">
import { usePwaInstall } from '@/composables/usePwaInstall'
import BaseBottomSheet from '~/components/base/navigation/BaseBottomSheet.vue'

const { isInstallable, isInstalled, isIos, showIosInstruction, installApp } = usePwaInstall()

const dismissed = ref(false)

onMounted(() => {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    dismissed.value = window.sessionStorage.getItem('moni7_pwa_dismissed') === 'true'
  }
})

const handleDismiss = () => {
  dismissed.value = true
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.setItem('moni7_pwa_dismissed', 'true')
  }
}

const handleInstall = async () => {
  await installApp()
}
</script>

<template>
  <div>
    <!-- Install Prompt Floating Bar (Shows when browser allows PWA installation) -->
    <transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="transform translate-y-4 opacity-0"
      enter-to-class="transform translate-y-0 opacity-100"
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="transform translate-y-0 opacity-100"
      leave-to-class="transform translate-y-4 opacity-0"
    >
      <div
        v-if="!isInstalled && !dismissed && (isInstallable || isIos)"
        class="fixed top-3 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-sm z-50 bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-soft-lg rounded-2xl p-3.5 flex items-center justify-between gap-3 animate-fade-in"
      >
        <div class="flex items-center gap-3 min-w-0">
          <img
            src="/icon-192.png"
            alt="Moni7"
            class="w-11 h-11 rounded-xl shadow-sm flex-shrink-0 object-cover border border-slate-100"
          />
          <div class="flex flex-col min-w-0">
            <span class="text-xs font-bold text-slate-800 truncate flex items-center gap-1.5">
              Moni7 App
              <span class="text-[10px] font-medium bg-brand-50 text-brand-600 px-1.5 py-0.5 rounded-full">PWA</span>
            </span>
            <span class="text-[11px] text-slate-500 truncate">
              Install untuk akses offline optimal
            </span>
          </div>
        </div>

        <div class="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            class="px-3.5 py-1.5 text-xs font-semibold text-white bg-brand-500 hover:bg-brand-600 active:scale-95 rounded-xl shadow-sm transition-all flex items-center gap-1.5"
            @click="handleInstall"
          >
            <i class="fa-solid fa-download text-[11px]"></i>
            <span>Install</span>
          </button>
          <button
            type="button"
            class="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-600 rounded-lg transition-colors text-xs"
            aria-label="Tutup"
            @click="handleDismiss"
          >
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      </div>
    </transition>

    <!-- iOS Install Guide Bottom Sheet -->
    <BaseBottomSheet v-model:show="showIosInstruction" title="Install Moni7 di iPhone/iPad">
      <div class="flex flex-col gap-4 text-left p-1">
        <div class="flex items-center gap-3 p-3 bg-brand-50/70 rounded-2xl border border-brand-100">
          <img src="/icon-192.png" alt="Moni7" class="w-12 h-12 rounded-xl object-cover" />
          <div>
            <h4 class="text-sm font-bold text-slate-800">Moni7 — Finance Tracker</h4>
            <p class="text-xs text-slate-500">Pasang langsung di layar utama tanpa App Store</p>
          </div>
        </div>

        <div class="flex flex-col gap-3 text-xs text-slate-600">
          <div class="flex items-start gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
            <div class="w-6 h-6 rounded-full bg-brand-500 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
              1
            </div>
            <p class="pt-0.5">
              Ketuk tombol <strong>Share</strong>
              <i class="fa-solid fa-arrow-up-from-bracket text-brand-600 mx-1"></i>
              di bilah bawah peramban Safari.
            </p>
          </div>

          <div class="flex items-start gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
            <div class="w-6 h-6 rounded-full bg-brand-500 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
              2
            </div>
            <p class="pt-0.5">
              Gulir menu ke bawah lalu pilih opsi <strong>Add to Home Screen</strong>
              <i class="fa-regular fa-square-plus text-brand-600 mx-1"></i>.
            </p>
          </div>

          <div class="flex items-start gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
            <div class="w-6 h-6 rounded-full bg-brand-500 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
              3
            </div>
            <p class="pt-0.5">
              Ketuk <strong>Add</strong> di sudut kanan atas untuk menyelesaikan instalasi.
            </p>
          </div>
        </div>

        <button
          type="button"
          class="mt-2 w-full py-2.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded-xl transition-colors text-center"
          @click="showIosInstruction = false"
        >
          Mengerti
        </button>
      </div>
    </BaseBottomSheet>
  </div>
</template>
