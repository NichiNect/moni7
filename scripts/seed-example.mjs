#!/usr/bin/env node

/**
 * Moni7 Example Data Seeder Runner (Development CLI)
 * 
 * This script triggers the client-side IndexedDB seeder by opening
 * the development server with the internal `?seed=example` directive.
 */

import { exec } from 'node:child_process'
import http from 'node:http'

const TARGET_PORT = process.env.PORT || 3000
const SEED_URL = `http://localhost:${TARGET_PORT}/?seed=example`

console.log('\x1b[36m%s\x1b[0m', '═════════════════════════════════════════════════════════════')
console.log('\x1b[1m\x1b[32m%s\x1b[0m', ' 🌱 Moni7 - Development Example Data Seeder')
console.log('\x1b[36m%s\x1b[0m', '═════════════════════════════════════════════════════════════')

// Check if dev server is responsive
const req = http.get(`http://localhost:${TARGET_PORT}/`, () => {
  openBrowser(SEED_URL)
})

req.on('error', () => {
  console.log('\x1b[33m%s\x1b[0m', `⚠️  Dev server belum terdeteksi aktif di port ${TARGET_PORT}.`)
  console.log('\x1b[90m%s\x1b[0m', '   Pastikan Anda telah menjalankan `npm run dev` di terminal lain.')
  console.log('\x1b[36m%s\x1b[0m', `   Mencoba membuka ${SEED_URL} ...`)
  openBrowser(SEED_URL)
})

function openBrowser(url) {
  const startCmd = process.platform === 'win32'
    ? `start "" "${url}"`
    : process.platform === 'darwin'
      ? `open "${url}"`
      : `xdg-open "${url}"`

  exec(startCmd, (err) => {
    if (err) {
      console.error('\x1b[31m%s\x1b[0m', `❌ Gagal membuka browser secara otomatis: ${err.message}`)
      console.log('\x1b[33m%s\x1b[0m', `👉 Silakan buka URL berikut secara manual di browser:`)
      console.log(`   ${url}`)
      process.exit(1)
    }

    console.log('\x1b[32m%s\x1b[0m', `✔ Perintah seeder berhasil dikirim!`)
    console.log('\x1b[90m%s\x1b[0m', `  Browser membuka: ${url}`)
    console.log('\x1b[90m%s\x1b[0m', `  Data transaksi, akun, target, dan hutang otomatis diisi ke IndexedDB lokal.`)
    console.log('\x1b[36m%s\x1b[0m', '═════════════════════════════════════════════════════════════\n')
  })
}
