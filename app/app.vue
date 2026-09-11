<script setup lang="ts">
import { useToast } from '@/composables/useToast'

// eslint-disable-next-line no-undef
useHead({
  title: 'Moni7 — Financial Management',
  meta: [
    { name: 'description', content: 'Offline-first mobile personal finance tracker app' },
    { name: 'theme-color', content: '#3b82f6' },
    { name: 'apple-mobile-web-app-capable', content: 'yes' },
    { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
    { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no' }
  ],
  link: [
    { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
    { rel: 'apple-touch-icon', href: '/icon-192.png' }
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
    <NuxtRouteAnnouncer />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>
