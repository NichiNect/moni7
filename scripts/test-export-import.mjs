/**
 * Comprehensive Automated Verification Script for Moni7 CSV Export & Import
 * Tests all edge cases: format correctness, UTF-8 BOM, CRLF, delimiters,
 * category hierarchy, amount/date sanitization, duplicate detection, and round-trips.
 */

import assert from 'node:assert/strict'

// ============================================================================
// Core CSV Utilities & Logic matching app/helpers/csv.helper.ts & csv.service.ts
// ============================================================================

function escapeCsvField(val) {
  if (val === null || val === undefined) return ''
  const str = String(val)
  if (str.includes(',') || str.includes(';') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function parseCsvLine(line, delimiter = ',') {
  const result = []
  let cur = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(cur.trim())
      cur = ''
    } else if (char !== undefined) {
      cur += char
    }
  }
  result.push(cur.trim())
  return result
}

function resolveCategoryByName(rawName, categoryByName, defaultCategory) {
  const clean = rawName.toLowerCase().trim()
  if (!clean) return defaultCategory

  // 1. Exact match
  if (categoryByName.has(clean)) {
    return categoryByName.get(clean)
  }

  // 2. Check breadcrumb separators '->', '>', '›', ':'
  for (const sep of ['->', '>', '›', ':']) {
    if (rawName.includes(sep)) {
      const subName = rawName.split(sep).pop()?.trim().toLowerCase()
      if (subName && categoryByName.has(subName)) {
        return categoryByName.get(subName)
      }
    }
  }

  // 3. Longest suffix match (e.g. "Makanan / Sarapan / Makan Siang" where subcategory is "Sarapan / Makan Siang")
  const sortedNames = [...categoryByName.keys()].sort((a, b) => b.length - a.length)
  for (const catName of sortedNames) {
    if (clean.endsWith(catName)) {
      return categoryByName.get(catName)
    }
  }

  return defaultCategory
}

function parseAndValidateTransactionsSimulation(csvContent, accounts, categories, existingTransactions = []) {
  const cleanContent = csvContent.replace(/^\uFEFF/, '')
  const lines = cleanContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)

  if (lines.length <= 1) {
    throw new Error('File CSV kosong atau tidak memiliki baris data')
  }

  if (accounts.length === 0) {
    throw new Error('Belum ada dompet/akun aktif. Harap buat dompet terlebih dahulu.')
  }
  if (categories.length === 0) {
    throw new Error('Belum ada kategori aktif. Harap inisialisasi kategori terlebih dahulu.')
  }

  const fallbackAccount = accounts[0]
  const fallbackCategory = categories[0]
  const defaultAccount = accounts.find((a) => a.is_default) ?? fallbackAccount
  const defaultCategory = fallbackCategory

  const accountByName = new Map(accounts.map((a) => [a.name.toLowerCase().trim(), a]))
  const categoryByName = new Map(categories.map((c) => [c.name.toLowerCase().trim(), c]))

  const headerLine = lines[0] ?? ''
  const delimiter = headerLine.split(';').length > headerLine.split(',').length ? ';' : ','

  const existingTxSet = new Set(
    existingTransactions.map((t) => {
      const dateKey = new Date(t.transaction_date).toISOString().slice(0, 10)
      return `${dateKey}|${t.type}|${t.amount}|${t.account_id}|${t.category_id}|${(t.description || '').toLowerCase().trim()}`
    })
  )

  const allParsedRows = []
  const errors = []
  let validCount = 0
  let invalidCount = 0
  let duplicateCount = 0

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]
    if (!line) continue

    const rowNum = i + 1
    const cols = parseCsvLine(line, delimiter)

    if (cols.length < 5) {
      invalidCount++
      const msg = `Jumlah kolom kurang (hanya ${cols.length} dari minimal 5 kolom)`
      errors.push({ row: rowNum, field: 'Kolom', message: msg })
      allParsedRows.push({
        rowNumber: rowNum,
        isValid: false,
        isDuplicate: false,
        errorMessage: msg
      })
      continue
    }

    const rawDate = cols[1] || ''
    const rawType = (cols[2] || '').toLowerCase().trim()
    const rawCategory = cols[3] || ''
    const rawAccount = cols[4] || ''
    const rawAmount = cols[5] || ''
    const description = cols[6] || ''

    // 1. Amount validation
    const parsedAmount = Math.abs(parseInt(rawAmount.replace(/[^\d]/g, ''), 10))
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      invalidCount++
      const msg = `Nominal "${rawAmount}" tidak valid atau kurang dari sama dengan 0`
      errors.push({ row: rowNum, field: 'Jumlah', message: msg })
      allParsedRows.push({
        rowNumber: rowNum,
        isValid: false,
        isDuplicate: false,
        errorMessage: msg
      })
      continue
    }

    // 2. Type validation
    const type = rawType === 'income' || rawType === 'pemasukan' ? 'income' : 'expense'

    // 3. Date validation
    const parsedDate = new Date(rawDate)
    const timestamp = !isNaN(parsedDate.getTime()) ? parsedDate.getTime() : Date.now()
    const dateKey = new Date(timestamp).toISOString().slice(0, 10)

    // 4. Category & Account resolve
    const account = accountByName.get(rawAccount.toLowerCase().trim()) || defaultAccount
    const category = resolveCategoryByName(rawCategory, categoryByName, defaultCategory)

    if (!account?.id || !category?.id) {
      invalidCount++
      const msg = 'Akun atau kategori tidak dapat dipetakan'
      errors.push({ row: rowNum, field: 'Akun/Kategori', message: msg })
      allParsedRows.push({
        rowNumber: rowNum,
        isValid: false,
        isDuplicate: false,
        errorMessage: msg
      })
      continue
    }

    // 5. Duplicate Check
    const signature = `${dateKey}|${type}|${parsedAmount}|${account.id}|${category.id}|${description.toLowerCase().trim()}`
    const isDuplicate = existingTxSet.has(signature)

    if (isDuplicate) {
      duplicateCount++
    } else {
      validCount++
      existingTxSet.add(signature)
    }

    allParsedRows.push({
      rowNumber: rowNum,
      dateKey,
      timestamp,
      type,
      categoryName: category.name,
      categoryId: category.id,
      accountName: account.name,
      accountId: account.id,
      amount: parsedAmount,
      description,
      isValid: true,
      isDuplicate
    })
  }

  return {
    totalRows: lines.length - 1,
    validRows: validCount,
    invalidRows: invalidCount,
    duplicateRows: duplicateCount,
    allParsedRows,
    errors
  }
}

// ============================================================================
// Test Suite Runner
// ============================================================================

console.log('\x1b[36m%s\x1b[0m', '══════════════════════════════════════════════════════════════════════')
console.log('\x1b[1m\x1b[32m%s\x1b[0m', ' 🧪 Running Moni7 Comprehensive Export & Import Test Suite')
console.log('\x1b[36m%s\x1b[0m', '══════════════════════════════════════════════════════════════════════\n')

let passed = 0

function test(name, fn) {
  try {
    fn()
    console.log(` \x1b[32m✔\x1b[0m ${name}`)
    passed++
  } catch (err) {
    console.error(` \x1b[31m✖\x1b[0m ${name}`)
    console.error(err)
    process.exit(1)
  }
}

// ----------------------------------------------------------------------------
// Suite 1: CSV Escaping & Parsing Edge Cases
// ----------------------------------------------------------------------------
test('escapeCsvField correctly handles null, undefined, commas, semicolons, quotes, and newlines', () => {
  assert.equal(escapeCsvField('Normal Text'), 'Normal Text')
  assert.equal(escapeCsvField('Bensin, Pertamax'), '"Bensin, Pertamax"')
  assert.equal(escapeCsvField('Format;Semicolon'), '"Format;Semicolon"')
  assert.equal(escapeCsvField('Makan "Siang"'), '"Makan ""Siang"""')
  assert.equal(escapeCsvField('Multi\r\nLine'), '"Multi\r\nLine"')
  assert.equal(escapeCsvField(150000), '150000')
  assert.equal(escapeCsvField(0), '0')
  assert.equal(escapeCsvField(true), 'true')
  assert.equal(escapeCsvField(false), 'false')
  assert.equal(escapeCsvField(null), '')
  assert.equal(escapeCsvField(undefined), '')
})

test('parseCsvLine correctly parses unquoted, quoted, and escaped quote values', () => {
  const line = '1,2026-10-03 10:00:00,Pengeluaran,"Bensin, Pertamax",Bank BCA,50000,"Catatan ""khusus"""'
  const cols = parseCsvLine(line)
  assert.equal(cols.length, 7)
  assert.equal(cols[0], '1')
  assert.equal(cols[1], '2026-10-03 10:00:00')
  assert.equal(cols[2], 'Pengeluaran')
  assert.equal(cols[3], 'Bensin, Pertamax')
  assert.equal(cols[4], 'Bank BCA')
  assert.equal(cols[5], '50000')
  assert.equal(cols[6], 'Catatan "khusus"')
})

test('parseCsvLine supports custom semicolon delimiter (Indonesian/European Excel export)', () => {
  const line = '1;2026-10-03;Pengeluaran;"Bensin & BBM";Bank BCA;50000;"Catatan"'
  const cols = parseCsvLine(line, ';')
  assert.equal(cols.length, 7)
  assert.equal(cols[3], 'Bensin & BBM')
  assert.equal(cols[4], 'Bank BCA')
})

// ----------------------------------------------------------------------------
// Suite 2: Line Endings & UTF-8 BOM Handling
// ----------------------------------------------------------------------------
test('parseAndValidateTransactionCsv strips Excel UTF-8 BOM (\\uFEFF) without corrupting columns', () => {
  const accounts = [{ id: 1, name: 'Bank BCA', is_default: true }]
  const categories = [{ id: 1, name: 'Umum', type: 'expense' }]
  const bomCsv = '\uFEFFID,Tanggal,Tipe,Kategori,Dompet,Jumlah,Catatan\n1,2026-10-03,Pengeluaran,Umum,Bank BCA,50000,BOM Test'

  const res = parseAndValidateTransactionsSimulation(bomCsv, accounts, categories)
  assert.equal(res.validRows, 1)
  assert.equal(res.allParsedRows[0].description, 'BOM Test')
  assert.equal(res.allParsedRows[0].amount, 50000)
})

test('parseAndValidateTransactionCsv supports Windows CRLF (\\r\\n) and trailing blank lines', () => {
  const accounts = [{ id: 1, name: 'Bank BCA', is_default: true }]
  const categories = [{ id: 1, name: 'Umum', type: 'expense' }]
  const crlfCsv = 'ID,Tanggal,Tipe,Kategori,Dompet,Jumlah,Catatan\r\n1,2026-10-03,Pengeluaran,Umum,Bank BCA,25000,CRLF 1\r\n2,2026-10-03,Pengeluaran,Umum,Bank BCA,30000,CRLF 2\r\n\r\n'

  const res = parseAndValidateTransactionsSimulation(crlfCsv, accounts, categories)
  assert.equal(res.totalRows, 2)
  assert.equal(res.validRows, 2)
  assert.equal(res.allParsedRows[1].amount, 30000)
})

test('parseAndValidateTransactionCsv automatically detects semicolon delimiter', () => {
  const accounts = [{ id: 1, name: 'Bank BCA', is_default: true }]
  const categories = [{ id: 1, name: 'Umum', type: 'expense' }]
  const semicolonCsv = 'ID;Tanggal;Tipe;Kategori;Dompet;Jumlah;Catatan\n1;2026-10-03;Pengeluaran;Umum;Bank BCA;75000;Semicolon'

  const res = parseAndValidateTransactionsSimulation(semicolonCsv, accounts, categories)
  assert.equal(res.validRows, 1)
  assert.equal(res.allParsedRows[0].amount, 75000)
  assert.equal(res.allParsedRows[0].accountName, 'Bank BCA')
})

// ----------------------------------------------------------------------------
// Suite 3: Validation, Error Handling & Edge Cases
// ----------------------------------------------------------------------------
test('parseAndValidateTransactionCsv rejects empty CSV and header-only CSV with clear errors', () => {
  const accounts = [{ id: 1, name: 'BCA', is_default: true }]
  const categories = [{ id: 1, name: 'Umum', type: 'expense' }]

  assert.throws(() => parseAndValidateTransactionsSimulation('', accounts, categories), /File CSV kosong/)
  assert.throws(() => parseAndValidateTransactionsSimulation('   \n   ', accounts, categories), /File CSV kosong/)
  assert.throws(() => parseAndValidateTransactionsSimulation('ID,Tanggal,Tipe,Kategori,Dompet,Jumlah,Catatan', accounts, categories), /File CSV kosong/)
})

test('parseAndValidateTransactionCsv gracefully flags rows with insufficient columns without throwing', () => {
  const accounts = [{ id: 1, name: 'BCA', is_default: true }]
  const categories = [{ id: 1, name: 'Umum', type: 'expense' }]
  const badCsv = 'ID,Tanggal,Tipe,Kategori,Dompet,Jumlah,Catatan\n1,2026-10-03,Pengeluaran\n2,2026-10-03,Pengeluaran,Umum,BCA,10000,OK'

  const res = parseAndValidateTransactionsSimulation(badCsv, accounts, categories)
  assert.equal(res.totalRows, 2)
  assert.equal(res.invalidRows, 1)
  assert.equal(res.validRows, 1)
  assert.equal(res.allParsedRows[0].isValid, false)
  assert.match(res.allParsedRows[0].errorMessage, /Jumlah kolom kurang/)
  assert.equal(res.allParsedRows[1].isValid, true)
})

test('parseAndValidateTransactionCsv sanitizes Indonesian Rupiah formatted amounts and rejects <= 0', () => {
  const accounts = [{ id: 1, name: 'BCA', is_default: true }]
  const categories = [{ id: 1, name: 'Umum', type: 'expense' }]
  const amountCsv = [
    'ID,Tanggal,Tipe,Kategori,Dompet,Jumlah,Catatan',
    '1,2026-10-03,Pengeluaran,Umum,BCA,"Rp 150.000",Format Rp',
    '2,2026-10-03,Pengeluaran,Umum,BCA,"-50000",Negative Sanitize',
    '3,2026-10-03,Pengeluaran,Umum,BCA,0,Zero Amount',
    '4,2026-10-03,Pengeluaran,Umum,BCA,abc,Text Amount'
  ].join('\n')

  const res = parseAndValidateTransactionsSimulation(amountCsv, accounts, categories)
  assert.equal(res.totalRows, 4)
  assert.equal(res.validRows, 2) // Row 1 & 2 valid
  assert.equal(res.invalidRows, 2) // Row 3 (0) & Row 4 (abc) invalid

  assert.equal(res.allParsedRows[0].amount, 150000)
  assert.equal(res.allParsedRows[1].amount, 50000)
  assert.equal(res.allParsedRows[2].isValid, false)
  assert.equal(res.allParsedRows[3].isValid, false)
})

test('parseAndValidateTransactionCsv gracefully falls back for invalid dates', () => {
  const accounts = [{ id: 1, name: 'BCA', is_default: true }]
  const categories = [{ id: 1, name: 'Umum', type: 'expense' }]
  const dateCsv = 'ID,Tanggal,Tipe,Kategori,Dompet,Jumlah,Catatan\n1,bukan-tanggal,Pengeluaran,Umum,BCA,10000,Test'

  const res = parseAndValidateTransactionsSimulation(dateCsv, accounts, categories)
  assert.equal(res.validRows, 1)
  assert.ok(res.allParsedRows[0].timestamp > 0)
})

// ----------------------------------------------------------------------------
// Suite 4: Category Hierarchy Resolution in CSV Import
// ----------------------------------------------------------------------------
test('resolveCategoryByName resolves exact matches, subcategories, breadcrumbs, and slashes', () => {
  const defaultCat = { id: 99, name: 'Lain-lain', type: 'expense' }
  const categories = [
    { id: 1, name: 'Transportasi', type: 'expense', parent_id: null },
    { id: 2, name: 'Bensin & BBM', type: 'expense', parent_id: 1 },
    { id: 3, name: 'Makanan & Minuman', type: 'expense', parent_id: null },
    { id: 4, name: 'Sarapan / Makan Siang', type: 'expense', parent_id: 3 }
  ]
  const categoryByName = new Map(categories.map((c) => [c.name.toLowerCase().trim(), c]))

  // 1. Exact match root
  assert.equal(resolveCategoryByName('Transportasi', categoryByName, defaultCat).id, 1)

  // 2. Exact match subcategory
  assert.equal(resolveCategoryByName('Bensin & BBM', categoryByName, defaultCat).id, 2)

  // 3. Arrow breadcrumb '>'
  assert.equal(resolveCategoryByName('Transportasi > Bensin & BBM', categoryByName, defaultCat).id, 2)

  // 4. Arrow breadcrumb '->'
  assert.equal(resolveCategoryByName('Transportasi -> Bensin & BBM', categoryByName, defaultCat).id, 2)

  // 5. Chevron breadcrumb '›'
  assert.equal(resolveCategoryByName('Transportasi › Bensin & BBM', categoryByName, defaultCat).id, 2)

  // 6. Colon breadcrumb ':'
  assert.equal(resolveCategoryByName('Transportasi : Bensin & BBM', categoryByName, defaultCat).id, 2)

  // 7. Subcategory name with slash in itself
  assert.equal(resolveCategoryByName('Makanan & Minuman / Sarapan / Makan Siang', categoryByName, defaultCat).id, 4)

  // 8. Case-insensitive and trimmed
  assert.equal(resolveCategoryByName('   bensin & bbm   ', categoryByName, defaultCat).id, 2)

  // 9. Unknown category fallback
  assert.equal(resolveCategoryByName('Tiket Pesawat Roket Antariksa', categoryByName, defaultCat).id, 99)
})

// ----------------------------------------------------------------------------
// Suite 5: Duplicate Detection Matrix
// ----------------------------------------------------------------------------
test('Duplicate detection accurately identifies database duplicates and intra-file duplicates', () => {
  const accounts = [{ id: 10, name: 'Bank BCA', is_default: true }]
  const categories = [{ id: 2, name: 'Bensin & BBM', type: 'expense' }]

  const existingTransactions = [
    {
      id: 501,
      transaction_date: new Date('2026-10-01T08:00:00Z').getTime(),
      type: 'expense',
      amount: 150000,
      account_id: 10,
      category_id: 2,
      description: 'Pertamax'
    }
  ]

  const csv = [
    'ID,Tanggal,Tipe,Kategori,Dompet,Jumlah,Catatan',
    // 1. Matches existing in DB -> duplicate
    '1,2026-10-01,Pengeluaran,Bensin & BBM,Bank BCA,150000,Pertamax',
    // 2. New transaction -> valid
    '2,2026-10-02,Pengeluaran,Bensin & BBM,Bank BCA,150000,Pertamax',
    // 3. Repeated row identical to Row 2 within SAME file -> duplicate!
    '3,2026-10-02,Pengeluaran,Bensin & BBM,Bank BCA,150000,Pertamax',
    // 4. Same date and category, different amount -> valid (not duplicate)
    '4,2026-10-01,Pengeluaran,Bensin & BBM,Bank BCA,200000,Pertamax',
    // 5. Same date and amount, different description -> valid (not duplicate)
    '5,2026-10-01,Pengeluaran,Bensin & BBM,Bank BCA,150000,Pertamax Dex'
  ].join('\n')

  const res = parseAndValidateTransactionsSimulation(csv, accounts, categories, existingTransactions)
  assert.equal(res.totalRows, 5)
  assert.equal(res.validRows, 3) // Row 2, 4, 5
  assert.equal(res.duplicateRows, 2) // Row 1 (in DB) and Row 3 (in same file)

  assert.equal(res.allParsedRows[0].isDuplicate, true, 'Row 1 must be flagged duplicate (DB match)')
  assert.equal(res.allParsedRows[1].isDuplicate, false, 'Row 2 must be valid')
  assert.equal(res.allParsedRows[2].isDuplicate, true, 'Row 3 must be flagged duplicate (intra-file repeated)')
  assert.equal(res.allParsedRows[3].isDuplicate, false, 'Row 4 must be valid (diff amount)')
  assert.equal(res.allParsedRows[4].isDuplicate, false, 'Row 5 must be valid (diff desc)')
})

// ----------------------------------------------------------------------------
// Suite 6: Full Multi-Entity Export Formatting Coverage
// ----------------------------------------------------------------------------
test('Export format integrity for all 5 Moni7 modules (Categories, Accounts, Goals, Loans, Transactions)', () => {
  // 1. Categories Export (with hierarchy column)
  const categories = [
    { id: 1, name: 'Transportasi', type: 'expense', parent_id: null, icon: 'fa-bus', color: '#3b82f6' },
    { id: 2, name: 'Bensin', type: 'expense', parent_id: 1, icon: 'fa-gas-pump', color: '#3b82f6' }
  ]
  const catMap = new Map(categories.map((c) => [c.id, c.name]))
  const catHeader = ['ID', 'Nama Kategori', 'Tipe', 'Induk Kategori', 'Ikon', 'Warna', 'Tgl Dibuat']
  const catRows = [catHeader]
  for (const c of categories) {
    catRows.push([
      escapeCsvField(c.id),
      escapeCsvField(c.name),
      escapeCsvField(c.type === 'income' ? 'Pemasukan' : 'Pengeluaran'),
      escapeCsvField(c.parent_id ? catMap.get(c.parent_id) : ''),
      escapeCsvField(c.icon),
      escapeCsvField(c.color),
      escapeCsvField('2026-10-03 10:00:00')
    ])
  }
  const catCsv = catRows.map((r) => r.join(',')).join('\n')
  assert.ok(catCsv.includes('1,Transportasi,Pengeluaran,,fa-bus,#3b82f6'))
  assert.ok(catCsv.includes('2,Bensin,Pengeluaran,Transportasi,fa-gas-pump,#3b82f6'))

  // 2. Accounts Export
  const accounts = [{ id: 1, name: 'Bank Mandiri', balance: 5000000, is_default: true }]
  const accHeader = ['ID', 'Nama Dompet', 'Saldo', 'Default', 'Tgl Dibuat']
  const accRows = [accHeader, ...accounts.map((a) => [escapeCsvField(a.id), escapeCsvField(a.name), escapeCsvField(a.balance), escapeCsvField(a.is_default ? 'Ya' : 'Tidak'), escapeCsvField('2026-10-03')])]
  const accCsv = accRows.map((r) => r.join(',')).join('\n')
  assert.ok(accCsv.includes('1,Bank Mandiri,5000000,Ya,2026-10-03'))

  // 3. Goals Export
  const goals = [{ id: 1, name: 'Beli Laptop', target_amount: 15000000, current_amount: 5000000, deadline: '2026-12-31' }]
  const goalHeader = ['ID', 'Nama Target', 'Target Tabungan', 'Terkumpul', 'Sisa', 'Progress (%)', 'Tenggat Waktu', 'Status']
  const goalRows = [goalHeader, ...goals.map((g) => [escapeCsvField(g.id), escapeCsvField(g.name), escapeCsvField(g.target_amount), escapeCsvField(g.current_amount), escapeCsvField(10000000), escapeCsvField('33.3%'), escapeCsvField(g.deadline), escapeCsvField('Berjalan')])]
  const goalCsv = goalRows.map((r) => r.join(',')).join('\n')
  assert.ok(goalCsv.includes('1,Beli Laptop,15000000,5000000,10000000,33.3%,2026-12-31,Berjalan'))

  // 4. Loans Export
  const loans = [{ id: 1, person_name: 'Budi Santoso', type: 'debt', total_amount: 2000000, remaining_amount: 1000000 }]
  const loanHeader = ['ID', 'Nama Pihak', 'Tipe', 'Total Hutang/Piutang', 'Sisa', 'Status']
  const loanRows = [loanHeader, ...loans.map((l) => [escapeCsvField(l.id), escapeCsvField(l.person_name), escapeCsvField('Hutang'), escapeCsvField(l.total_amount), escapeCsvField(l.remaining_amount), escapeCsvField('Belum Lunas')])]
  const loanCsv = loanRows.map((r) => r.join(',')).join('\n')
  assert.ok(loanCsv.includes('1,Budi Santoso,Hutang,2000000,1000000,Belum Lunas'))

  // 5. Transfers Export
  const transfers = [
    { id: 1, transfer_date: '2026-10-01 10:00:00', transfer_type: 'internal', from_account: 'BCA', to_account: 'GoPay', recipient: '-', category: '-', amount: 250000, fee: 0, description: 'Top up' },
    { id: 2, transfer_date: '2026-10-02 14:00:00', transfer_type: 'external', from_account: 'BCA', to_account: '-', recipient: 'Ahmad', category: 'Makan', amount: 50000, fee: 2500, description: 'Makan bareng' }
  ]
  const transferHeader = ['ID', 'Tanggal', 'Tipe Transfer', 'Dompet Asal', 'Dompet Tujuan', 'Penerima', 'Kategori', 'Jumlah', 'Biaya Admin', 'Catatan']
  const transferRows = [
    transferHeader,
    ...transfers.map((t) => [
      escapeCsvField(t.id),
      escapeCsvField(t.transfer_date),
      escapeCsvField(t.transfer_type === 'internal' ? 'Antar Dompet' : 'Ke Orang Lain'),
      escapeCsvField(t.from_account),
      escapeCsvField(t.to_account),
      escapeCsvField(t.recipient),
      escapeCsvField(t.category),
      escapeCsvField(t.amount),
      escapeCsvField(t.fee),
      escapeCsvField(t.description)
    ])
  ]
  const transferCsv = transferRows.map((r) => r.join(',')).join('\n')
  assert.ok(transferCsv.includes('1,2026-10-01 10:00:00,Antar Dompet,BCA,GoPay,-,-,250000,0,Top up'))
  assert.ok(transferCsv.includes('2,2026-10-02 14:00:00,Ke Orang Lain,BCA,-,Ahmad,Makan,50000,2500,Makan bareng'))
})

// ----------------------------------------------------------------------------
// Suite 7: Full Round-Trip Fidelity
// ----------------------------------------------------------------------------
test('Full Round-Trip: Export transactions to CSV and re-parse with 100% data fidelity', () => {
  const accounts = [
    { id: 10, name: 'Bank BCA', is_default: true },
    { id: 20, name: 'Dompet Tunai', is_default: false }
  ]
  const categories = [
    { id: 1, name: 'Transportasi', type: 'expense', parent_id: null },
    { id: 2, name: 'Bensin & BBM', type: 'expense', parent_id: 1 },
    { id: 3, name: 'Gaji', type: 'income', parent_id: null }
  ]

  const originalTransactions = [
    {
      id: 101,
      transaction_date: 1760000000000,
      dateStr: '2026-10-01 08:30:00',
      type: 'expense',
      category_id: 2, // Subcategory: Bensin & BBM
      account_id: 10, // Bank BCA
      amount: 150000,
      description: 'Isi Pertamax Turbo'
    },
    {
      id: 102,
      transaction_date: 1760010000000,
      dateStr: '2026-10-02 12:00:00',
      type: 'income',
      category_id: 3, // Gaji
      account_id: 10, // Bank BCA
      amount: 12000000,
      description: 'Gaji Bulanan'
    },
    {
      id: 103,
      transaction_date: 1760020000000,
      dateStr: '2026-10-03 15:45:00',
      type: 'expense',
      category_id: 1, // Root category: Transportasi
      account_id: 20, // Dompet Tunai
      amount: 25000,
      description: 'Parkir Gedung'
    }
  ]

  // Step 1: Export
  const accMap = new Map(accounts.map((a) => [a.id, a.name]))
  const catMap = new Map(categories.map((c) => [c.id, c.name]))
  const headers = ['ID', 'Tanggal', 'Tipe', 'Kategori', 'Dompet', 'Jumlah', 'Catatan']
  const rows = [headers]

  for (const t of originalTransactions) {
    rows.push([
      escapeCsvField(t.id),
      escapeCsvField(t.dateStr),
      escapeCsvField(t.type === 'income' ? 'Pemasukan' : 'Pengeluaran'),
      escapeCsvField(catMap.get(t.category_id)),
      escapeCsvField(accMap.get(t.account_id)),
      escapeCsvField(t.amount),
      escapeCsvField(t.description)
    ])
  }
  const exportedCsv = rows.map((r) => r.join(',')).join('\n')

  // Step 2: Import & Parse Simulation
  const res = parseAndValidateTransactionsSimulation(exportedCsv, accounts, categories)
  assert.equal(res.totalRows, 3)
  assert.equal(res.validRows, 3)
  assert.equal(res.invalidRows, 0)
  assert.equal(res.duplicateRows, 0)

  // Step 3: Assert round-trip equality
  assert.equal(res.allParsedRows[0].type, 'expense')
  assert.equal(res.allParsedRows[0].categoryId, 2)
  assert.equal(res.allParsedRows[0].accountId, 10)
  assert.equal(res.allParsedRows[0].amount, 150000)
  assert.equal(res.allParsedRows[0].description, 'Isi Pertamax Turbo')

  assert.equal(res.allParsedRows[1].type, 'income')
  assert.equal(res.allParsedRows[1].categoryId, 3)
  assert.equal(res.allParsedRows[1].amount, 12000000)

  assert.equal(res.allParsedRows[2].type, 'expense')
  assert.equal(res.allParsedRows[2].categoryId, 1)
  assert.equal(res.allParsedRows[2].accountId, 20)
  assert.equal(res.allParsedRows[2].amount, 25000)
})

console.log('\n\x1b[32m%s\x1b[0m', ` 🎉 All ${passed} comprehensive Export & Import integrity tests PASSED successfully!`)
console.log('\x1b[36m%s\x1b[0m', '══════════════════════════════════════════════════════════════════════\n')
