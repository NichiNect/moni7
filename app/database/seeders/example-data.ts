import { STORES } from '@/config/database.config'
import type { AccountInterface } from '@/models/account.model'
import type { TransactionInterface } from '@/models/transaction.model'
import type { GoalInterface } from '@/models/goal.model'
import type { LoanInterface } from '@/models/loan.model'
import { triggerDataRefresh } from '@/composables/useDataEvents'
import moment from 'moment'

export interface SeedExampleResult {
  accountsAdded: number
  transactionsAdded: number
  goalsAdded: number
  loansAdded: number
}

/**
 * Seeds rich example data (accounts, transactions, goals, loans) for demonstration and testing.
 * This function is NEVER executed as part of the default application initialization.
 * It is only executed on explicit manual command or user action.
 */
export async function seedExampleData(db: IDBDatabase, userId: number): Promise<SeedExampleResult> {
  const now = Date.now()

  // 1. Fetch category map for accurate category IDs
  const categories: Array<{ id: number; name: string; type: string }> = await new Promise((resolve) => {
    const tx = db.transaction(STORES.CATEGORIES, 'readonly')
    const store = tx.objectStore(STORES.CATEGORIES)
    const index = store.index('user_id')
    const req = index.getAll(IDBKeyRange.only(userId))
    req.onsuccess = () => resolve(req.result || [])
    req.onerror = () => resolve([])
  })

  const getCatId = (name: string, fallbackType: 'income' | 'expense') => {
    const q = name.toLowerCase()
    const exact = categories.find((c) => c.name.toLowerCase() === q)
    if (exact?.id) return exact.id
    const partial = categories.find((c) => c.name.toLowerCase().includes(q))
    if (partial?.id) return partial.id
    const fallback = categories.find((c) => c.type === fallbackType)
    return fallback?.id ?? 1
  }

  // 2. Insert Demo Accounts
  const demoAccounts: Array<Omit<AccountInterface, 'id'>> = [
    {
      user_id: userId,
      name: 'Bank BCA',
      icon: 'fa-building-columns',
      color: '#00529b',
      balance: 14750000,
      is_default: false,
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      name: 'Dompet GoPay',
      icon: 'fa-mobile-screen',
      color: '#00aed6',
      balance: 650000,
      is_default: false,
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      name: 'Rekening Mandiri',
      icon: 'fa-credit-card',
      color: '#f59e0b',
      balance: 5200000,
      is_default: false,
      created_at: now,
      updated_at: now
    }
  ]

  const accountIds: number[] = []
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORES.ACCOUNTS, 'readwrite')
    const store = tx.objectStore(STORES.ACCOUNTS)
    for (const acc of demoAccounts) {
      const req = store.add(acc)
      req.onsuccess = () => {
        if (typeof req.result === 'number') accountIds.push(req.result)
      }
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(new Error('Gagal menambahkan akun demo'))
  })

  // Primary active account id to bind transactions
  const primaryAccId = accountIds[0] ?? 1
  const secondaryAccId = accountIds[1] ?? primaryAccId

  // 3. Generate Realistic Transactions (Current Month & Last Month)
  const currentMonth = moment()
  const lastMonth = moment().subtract(1, 'month')

  const demoTransactions: Array<Omit<TransactionInterface, 'id'>> = [
    // This Month - Incomes
    {
      user_id: userId,
      account_id: primaryAccId,
      category_id: getCatId('Gaji', 'income'),
      type: 'income',
      amount: 12500000,
      description: 'Gaji Bulanan Utama',
      transaction_date: currentMonth.clone().date(1).hour(9).valueOf(),
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      account_id: primaryAccId,
      category_id: getCatId('Bonus', 'income'),
      type: 'income',
      amount: 2500000,
      description: 'Bonus Performa Proyek',
      transaction_date: currentMonth.clone().date(5).hour(14).valueOf(),
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      account_id: secondaryAccId,
      category_id: getCatId('Investasi', 'income'),
      type: 'income',
      amount: 750000,
      description: 'Dividen Reksadana Pasar Uang',
      transaction_date: currentMonth.clone().date(8).hour(10).valueOf(),
      created_at: now,
      updated_at: now
    },

    // This Month - Expenses
    {
      user_id: userId,
      account_id: primaryAccId,
      category_id: getCatId('Tagihan', 'expense'),
      type: 'expense',
      amount: 1200000,
      description: 'Listrik PLN & Internet Rumah',
      transaction_date: currentMonth.clone().date(2).hour(8).valueOf(),
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      account_id: secondaryAccId,
      category_id: getCatId('Makanan', 'expense'),
      type: 'expense',
      amount: 185000,
      description: 'Makan Siang Bersama Tim',
      transaction_date: currentMonth.clone().date(3).hour(12).valueOf(),
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      account_id: primaryAccId,
      category_id: getCatId('Belanja', 'expense'),
      type: 'expense',
      amount: 650000,
      description: 'Belanja Bulanan Supermarket',
      transaction_date: currentMonth.clone().date(4).hour(19).valueOf(),
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      account_id: secondaryAccId,
      category_id: getCatId('Bensin & BBM', 'expense'),
      type: 'expense',
      amount: 150000,
      description: 'Bensin & Saldo Kartu Tol',
      transaction_date: currentMonth.clone().date(6).hour(16).valueOf(),
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      account_id: secondaryAccId,
      category_id: getCatId('Ojek & Taksi Online', 'expense'),
      type: 'expense',
      amount: 35000,
      description: 'Ojol Berangkat ke Kantor',
      transaction_date: currentMonth.clone().date(7).hour(8).valueOf(),
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      account_id: secondaryAccId,
      category_id: getCatId('Camilan & Kopi', 'expense'),
      type: 'expense',
      amount: 45000,
      description: 'Kopi Susu Gula Aren',
      transaction_date: currentMonth.clone().date(7).hour(15).valueOf(),
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      account_id: primaryAccId,
      category_id: getCatId('Hiburan', 'expense'),
      type: 'expense',
      amount: 180000,
      description: 'Tiket Nonton Bioskop Akhir Pekan',
      transaction_date: currentMonth.clone().date(8).hour(20).valueOf(),
      created_at: now,
      updated_at: now
    },

    // Last Month - Incomes
    {
      user_id: userId,
      account_id: primaryAccId,
      category_id: getCatId('Gaji', 'income'),
      type: 'income',
      amount: 12000000,
      description: 'Gaji Bulan Lalu',
      transaction_date: lastMonth.clone().date(1).hour(9).valueOf(),
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      account_id: secondaryAccId,
      category_id: getCatId('Cashback', 'income'),
      type: 'income',
      amount: 250000,
      description: 'Cashback Promo Belanja',
      transaction_date: lastMonth.clone().date(15).hour(11).valueOf(),
      created_at: now,
      updated_at: now
    },

    // Last Month - Expenses
    {
      user_id: userId,
      account_id: primaryAccId,
      category_id: getCatId('Tagihan', 'expense'),
      type: 'expense',
      amount: 1150000,
      description: 'Tagihan Air & Listrik Bulan Lalu',
      transaction_date: lastMonth.clone().date(3).hour(10).valueOf(),
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      account_id: primaryAccId,
      category_id: getCatId('Belanja', 'expense'),
      type: 'expense',
      amount: 850000,
      description: 'Belanja Pakaian & Kebutuhan Rumah',
      transaction_date: lastMonth.clone().date(12).hour(14).valueOf(),
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      account_id: secondaryAccId,
      category_id: getCatId('Makanan', 'expense'),
      type: 'expense',
      amount: 520000,
      description: 'Makan Malam Keluarga',
      transaction_date: lastMonth.clone().date(20).hour(19).valueOf(),
      created_at: now,
      updated_at: now
    }
  ]

  let txInserted = 0
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORES.TRANSACTIONS, 'readwrite')
    const store = tx.objectStore(STORES.TRANSACTIONS)
    for (const item of demoTransactions) {
      store.add(item)
      txInserted++
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(new Error('Gagal menambahkan transaksi demo'))
  })

  // 4. Demo Goals (Impian / Target Menabung)
  const demoGoals: Array<Omit<GoalInterface, 'id'>> = [
    {
      user_id: userId,
      title: 'Dana Darurat 6 Bulan',
      target_amount: 30000000,
      current_amount: 18000000,
      target_date: moment().add(6, 'months').valueOf(),
      icon: 'fa-shield-halved',
      color: '#10b981',
      completed: false,
      contributions: [
        {
          id: `contrib_demo_1`,
          amount: 8000000,
          date: moment().subtract(10, 'days').valueOf(),
          note: 'Tabungan awal bulan & dividen'
        },
        {
          id: `contrib_demo_2`,
          amount: 10000000,
          date: moment().subtract(35, 'days').valueOf(),
          note: 'Bonus tengah tahun'
        }
      ],
      created_at: moment().subtract(40, 'days').valueOf(),
      updated_at: now
    },
    {
      user_id: userId,
      title: 'Liburan Akhir Tahun ke Jepang',
      target_amount: 25000000,
      current_amount: 12500000,
      target_date: moment().add(3, 'months').valueOf(),
      icon: 'fa-plane',
      color: '#3b82f6',
      completed: false,
      contributions: [
        {
          id: `contrib_demo_3`,
          amount: 4500000,
          date: moment().subtract(5, 'days').valueOf(),
          note: 'Hasil jualan barang bekas'
        },
        {
          id: `contrib_demo_4`,
          amount: 8000000,
          date: moment().subtract(20, 'days').valueOf(),
          note: 'Gaji pokok disisihkan'
        }
      ],
      created_at: moment().subtract(25, 'days').valueOf(),
      updated_at: now
    }
  ]

  let goalsInserted = 0
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORES.GOALS, 'readwrite')
    const store = tx.objectStore(STORES.GOALS)
    for (const goal of demoGoals) {
      store.add(goal)
      goalsInserted++
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(new Error('Gagal menambahkan target impian demo'))
  })

  // 5. Demo Loans (Hutang / Piutang)
  const demoLoans: Array<Omit<LoanInterface, 'id'>> = [
    {
      user_id: userId,
      type: 'debt', // Hutang ke pihak lain
      name: 'Cicilan Laptop Kantor',
      total_amount: 12000000,
      paid_amount: 8000000,
      remaining_amount: 4000000,
      loan_date: moment().subtract(1, 'month').valueOf(),
      due_date: moment().add(2, 'months').valueOf(),
      status: 'active',
      description: 'Sisa 2 kali pembayaran',
      created_at: now,
      updated_at: now
    },
    {
      user_id: userId,
      type: 'receivable', // Piutang (orang lain berhutang ke kita)
      name: 'Pinjaman Teman (Budi)',
      total_amount: 1500000,
      paid_amount: 500000,
      remaining_amount: 1000000,
      loan_date: moment().subtract(15, 'days').valueOf(),
      due_date: moment().add(1, 'month').valueOf(),
      status: 'active',
      description: 'Pinjaman keperluan mendesak',
      created_at: now,
      updated_at: now
    }
  ]

  let loansInserted = 0
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORES.LOANS, 'readwrite')
    const store = tx.objectStore(STORES.LOANS)
    for (const loan of demoLoans) {
      store.add(loan)
      loansInserted++
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(new Error('Gagal menambahkan data hutang piutang demo'))
  })

  triggerDataRefresh()

  return {
    accountsAdded: accountIds.length,
    transactionsAdded: txInserted,
    goalsAdded: goalsInserted,
    loansAdded: loansInserted
  }
}
