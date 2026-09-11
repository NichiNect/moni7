<script setup lang="ts">
import { useToast } from '@/composables/useToast'

// eslint-disable-next-line no-undef
useHead({
  title: 'Moni7 — Financial Management',
  meta: [
    { name: 'description', content: 'Offline-first mobile personal finance tracker app' },
    { name: 'theme-color', content: '#00abc8' },
    { name: 'mobile-web-app-capable', content: 'yes' },
    { name: 'apple-mobile-web-app-capable', content: 'yes' },
    { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
    { name: 'apple-mobile-web-app-title', content: 'Moni7' },
    { name: 'application-name', content: 'Moni7' },
    { name: 'msapplication-TileColor', content: '#00abc8' },
    { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no' }
  ],
  link: [
    { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
    { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
    { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/icon-192.png' },
    { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' }
  ]
})

const route = useRoute()
const router = useRouter()
const { showToast } = useToast()

onMounted(async () => {
  // Check if terminal command triggered example seeder via `?seed=example`
  if (route.query.seed === 'example') {
    try {
      const { populateExampleData } = await import('@/services/user.service')
      const result = await populateExampleData()
      showToast(`Data contoh development berhasil disuntikkan! (${result.transactionsAdded} transaksi, ${result.accountsAdded} akun)`, 'success')

      const cleanQuery = { ...route.query }
      delete cleanQuery.seed
      router.replace({ query: cleanQuery })
    } catch (err: unknown) {
      console.error('Failed to run example data seeder:', err)
    }
  }
})
</script>

<template>
  <div>
    <VitePwaManifest />
    <NuxtRouteAnnouncer />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>
