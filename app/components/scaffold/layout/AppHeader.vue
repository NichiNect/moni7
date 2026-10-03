<script setup lang="ts">
import { useActiveUser } from '@/composables/useActiveUser'

const route = useRoute()
const router = useRouter()
const { activeUser, refreshActiveUser } = useActiveUser()

onMounted(() => {
  refreshActiveUser()
})

// Determine if we are on the home screen
const isHome = computed(() => route.path === '/')

// Determine title and subtitle based on route
const headerConfig = computed(() => {
  const path = route.path
  
  if (path === '/') {
    return { title: `Selamat datang, ${activeUser.value?.name || 'Pengguna'}`, subtitle: 'Komisi Tak Terbatas' }
  } else if (path === '/reports') {
    return { title: 'Laporan', subtitle: 'Laporan keuangan Anda' }
  } else if (path === '/goals') {
    return { title: 'Anggaran', subtitle: 'Rencana & target tabungan' }
  } else if (path === '/profile') {
    return { title: 'Akun', subtitle: 'Profil & pengaturan aplikasi' }
  } else if (path === '/profile/users') {
    return { title: 'Kelola Pengguna', subtitle: 'Daftar & profil pengguna', isSubpage: true }
  } else if (path === '/profile/users/create') {
    return { title: 'Tambah Pengguna', subtitle: 'Buat profil pengguna baru', isSubpage: true }
  } else if (path.startsWith('/profile/users/')) {
    return { title: 'Edit Pengguna', subtitle: 'Ubah data profil pengguna', isSubpage: true }
  } else if (path === '/transaction/income') {
    return { title: 'Catat Pemasukan', subtitle: 'Tambah pemasukan baru', isSubpage: true }
  } else if (path === '/transaction/expense') {
    return { title: 'Catat Pengeluaran', subtitle: 'Tambah pengeluaran baru', isSubpage: true }
  } else if (path === '/transactions/create') {
    return { title: 'Catat Transaksi', subtitle: 'Tambah transaksi baru', isSubpage: true }
  } else if (path === '/transactions') {
    return { title: 'Riwayat Transaksi', subtitle: 'Daftar seluruh transaksi', isSubpage: true }
  } else if (path === '/loans/create') {
    return { title: 'Tambah Hutang / Piutang', subtitle: 'Catat pinjaman atau piutang baru', isSubpage: true }
  } else if (path.startsWith('/loans/')) {
    return { title: 'Detail Pinjaman', subtitle: 'Informasi catatan hutang piutang', isSubpage: true }
  } else if (path === '/loans' || path === '/loan') {
    return { title: 'Hutang & Piutang', subtitle: 'Kelola pinjaman & tagihan', isSubpage: true }
  } else if (path === '/profile/settings/accounts') {
    return { title: 'Kelola Akun', subtitle: 'Dompet Cash, Bank, & E-Wallet', isSubpage: true }
  } else if (path === '/profile/settings/categories') {
    return { title: 'Kelola Kategori', subtitle: 'Kategori pemasukan & pengeluaran', isSubpage: true }
  }
  
  return { title: 'Moni7', subtitle: '', isSubpage: true }
})

const goBack = () => {
  router.back()
}
</script>

<template>
  <header
    class="transition-colors duration-300 w-full z-20"
    :class="isHome ? 'bg-brand-500 text-white pb-3 pt-3 rounded-b-2xl shadow-sm' : 'bg-slate-50 text-slate-900'"
  >
    <!-- Home Header style (Compact two-level text like previous, but shorter height) -->
    <div v-if="isHome" class="px-5">
      <div class="flex items-center justify-between gap-3">
        <!-- User Info & Avatar (Avatar + Two-line text) -->
        <NuxtLink to="/profile" class="flex items-center gap-3 min-w-0 group cursor-pointer">
          <div class="w-9 h-9 rounded-full bg-white/20 border border-white/30 flex items-center justify-center text-white font-bold text-sm shrink-0 group-hover:bg-white/30 transition-colors">
            {{ activeUser?.name ? activeUser.name.charAt(0).toUpperCase() : 'Y' }}
          </div>
          <div class="flex flex-col min-w-0">
            <span class="text-[11px] text-white/80 leading-tight">Selamat datang,</span>
            <span class="text-sm font-bold tracking-wide text-white truncate group-hover:text-white/95">
              {{ activeUser?.name || 'Pengguna' }}
            </span>
          </div>
        </NuxtLink>

        <!-- Header Actions -->
        <div class="flex items-center gap-2 shrink-0">
          <!-- Moni Premium Badge -->
          <div class="flex items-center gap-1 bg-white/20 border border-white/25 px-2.5 py-1 rounded-full text-xs font-semibold hover:bg-white/30 cursor-pointer active:scale-95 transition-all text-white">
            <i class="fa-solid fa-crown text-amber-300 text-[10px]"></i>
            <span class="text-[11px]">Komisi Tak Terbatas</span>
          </div>
          
          <!-- Cards/Wallet Icon -->
          <NuxtLink 
            to="/profile/settings/accounts" 
            class="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors"
            title="Kelola Akun"
          >
            <i class="fa-solid fa-wallet text-xs"></i>
          </NuxtLink>
        </div>
      </div>
    </div>

    <!-- Subpage / Regular Header Style -->
    <div v-else class="px-4 py-3 flex items-center justify-between border-b border-slate-100">
      <div class="flex items-center gap-3 min-w-0">
        <!-- Back button for subpages -->
        <button
          v-if="headerConfig.isSubpage"
          type="button"
          class="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-200/50 text-slate-700 active:scale-95 transition-all"
          aria-label="Kembali"
          @click="goBack"
        >
          <i class="fa-solid fa-arrow-left text-lg"></i>
        </button>

        <div class="flex flex-col min-w-0">
          <h1 class="text-xl font-bold text-slate-800 leading-tight truncate">
            {{ headerConfig.title }}
          </h1>
          <span v-if="headerConfig.subtitle" class="text-xs text-slate-500 truncate mt-0.5">
            {{ headerConfig.subtitle }}
          </span>
        </div>
      </div>

      <!-- Actions slot for normal headers -->
      <div class="flex items-center gap-2 shrink-0">
        <button
          v-if="route.path === '/reports'"
          type="button"
          class="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-200/50 text-slate-600 active:scale-95 transition-all"
          title="Filter/Settings"
        >
          <i class="fa-solid fa-cog text-lg"></i>
        </button>
        <button
          v-if="route.path === '/goals'"
          type="button"
          class="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-200/50 text-slate-600 active:scale-95 transition-all"
          title="Info"
        >
          <i class="fa-solid fa-circle-info text-lg"></i>
        </button>
        <button
          v-if="route.path === '/profile'"
          type="button"
          class="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-200/50 text-slate-600 active:scale-95 transition-all"
          title="Edit Profil"
        >
          <i class="fa-solid fa-pen text-sm"></i>
        </button>
      </div>
    </div>
  </header>
</template>
