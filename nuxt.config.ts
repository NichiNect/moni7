import { defineNuxtConfig } from 'nuxt/config'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-07-16',
  devtools: { enabled: true },

  modules: [
    '@nuxtjs/tailwindcss',
    '@vite-pwa/nuxt'
  ],

  css: [
    '~/assets/css/main.css'
  ],

  // PWA configuration
  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      id: '/',
      name: 'Moni7 — Financial Management',
      short_name: 'Moni7',
      description: 'Aplikasi pencatat keuangan offline-first mobile personal finance tracker',
      theme_color: '#00abc8',
      background_color: '#f8fafc',
      display: 'standalone',
      orientation: 'portrait',
      start_url: '/',
      scope: '/',
      categories: ['finance', 'productivity', 'utilities'],
      icons: [
        {
          src: '/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any'
        },
        {
          src: '/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any'
        },
        {
          src: '/icon-maskable-192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'maskable'
        },
        {
          src: '/icon-maskable-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable'
        }
      ],
      screenshots: [
        {
          src: '/screenshots/screen-1.jpg',
          sizes: '1080x2400',
          type: 'image/jpeg',
          form_factor: 'narrow',
          label: 'Dashboard Moni7'
        },
        {
          src: '/screenshots/screen-2.jpg',
          sizes: '1080x2400',
          type: 'image/jpeg',
          form_factor: 'narrow',
          label: 'Laporan Keuangan Moni7'
        }
      ]
    },
    workbox: {
      navigateFallback: '/',
      globPatterns: ['**/*.{js,css,html,png,svg,ico,woff,woff2}']
    },
    client: {
      installPrompt: true
    },
    devOptions: {
      enabled: true,
      type: 'module'
    }
  },

  // Alias imports configuration from ARCHITECTURE.md (both @/ and ~/ supported)
  alias: {
    '@/components': './app/components',
    '@/services': './app/services',
    '@/models': './app/models',
    '@/database': './app/database',
    '@/helpers': './app/helpers',
    '@/constants': './app/constants',
    '@/config': './app/config',
    '@/composables': './app/composables',
    '@/types': './app/types',
    '~/components': './app/components',
    '~/services': './app/services',
    '~/models': './app/models',
    '~/database': './app/database',
    '~/helpers': './app/helpers',
    '~/constants': './app/constants',
    '~/config': './app/config',
    '~/composables': './app/composables',
    '~/types': './app/types'
  }
})
