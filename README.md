# Moni7

> Offline-first Personal Finance Tracker built with Nuxt.

---

## Overview

Moni7 is a mobile-first Progressive Web App (PWA) for personal finance management inspired by the clean and modern UI of the Moni application.

The application is designed to work completely offline using the browser's native IndexedDB without relying on cloud services or native Android wrappers.

Moni7 is also designed with AI-assisted development in mind. The project architecture, coding standards, and engineering decisions are documented to ensure consistent results when using AI coding assistants.

---

## Goals

- Offline First
- Mobile First
- Installable PWA
- Fast and Lightweight
- AI-Friendly Architecture
- Reusable Component System
- Service Layer Pattern

---

## Main Features

### Dashboard

- Account Balance
- Monthly Summary
- Expense & Income Overview

### Transaction

- Income
- Expense
- Search
- Filter

### Report

- Monthly Statistics
- Charts
- Category Breakdown

### Goal

- Financial Goals
- Progress Tracking

### Loan

- Debt
- Receivable
- Installment Payment

### Profile

- User Management
- Account Management
- Category Management
- Import / Export CSV
- Database Utilities

---

## Technology Stack

- Nuxt 4
- TypeScript
- TailwindCSS 4
- Native IndexedDB
- FontAwesome
- Moment.js
- Chart.js
- @vite-pwa/nuxt

---

## Project Architecture

Pages

↓

Scaffold Components

↓

Services

↓

Models

↓

Database Helper

↓

IndexedDB

---

## Development Philosophy

Moni7 follows an **AI First Architecture**.

The project prioritizes:

- Simplicity
- Readability
- Maintainability
- Reusable Components
- Offline First
- Mobile First

---

## Documentation

Project documentation can be found inside

.agents/

---

## Development Setup

### 1. Install Dependencies

```bash
yarn install
```

### 2. Run Development Server

```bash
yarn dev
```

Aplikasi dapat diakses melalui browser di `http://localhost:3000`.

---

## Development Seeder (Data Contoh)

Karena Moni7 menggunakan browser native **IndexedDB** sebagai media penyimpanan offline, data seeder disuntikkan langsung di sisi peramban klien.

Terdapat dua cara untuk mengisi data contoh (*dummy accounts, transactions, goals, loans*):

### Opsi 1: Lewat Parameter URL di Browser (Paling Cepat)
Saat server dev aktif, cukup buka URL berikut di browser Anda:
```
http://localhost:3000/?seed=example
```
Aplikasi akan otomatis menginisialisasi IndexedDB dan menyuntikkan seluruh set data demo lengkap beserta notifikasi konfirmasi.

### Opsi 2: Menggunakan Skrip CLI Runner
Jalankan skrip helper di terminal:
```bash
node scripts/seed-example.mjs
```
atau:
```bash
yarn seed:example
```
Skrip ini akan otomatis membuka browser ke URL seeder di atas.

---

## License

MIT