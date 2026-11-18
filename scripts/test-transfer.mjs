/**
 * Automated Verification Script for Moni7 Transfer Antar Dompet & Ke Orang Lain.
 * Tests:
 * 1. Internal Transfer (source deduction, destination credit, no expense distortion)
 * 2. Admin Fee Handling (separate expense transaction creation)
 * 3. Negative Balance Tolerance (allows balance < 0 without blocking)
 * 4. Transfer Validation Safeguards (amount, fee, self-transfer, required fields)
 * 5. External Transfer (primary expense transaction, recipient tracking, category link)
 * 6. Update Transfer Internal (balance delta adjustments & fee transaction sync)
 * 7. Update Transfer Accounts (swapping/changing destination account)
 * 8. Switch Transfer Mode (Internal <-> External transition)
 * 9. Delete Transfer Internal & External (full balance rollback & linked transaction cleanup)
 * 10. Query & Filter Transfers (by user, account, and date sorting)
 */

import assert from 'node:assert/strict'

console.log('\x1b[36m%s\x1b[0m', '══════════════════════════════════════════════════════════════════════')
console.log('\x1b[1m\x1b[32m%s\x1b[0m', ' 🧪 Running Moni7 Transfer Feature Verification Tests')
console.log('\x1b[36m%s\x1b[0m', '══════════════════════════════════════════════════════════════════════\n')

const tests = []
function test(name, fn) {
  tests.push({ name, fn })
}

// In-Memory Simulation of Stores & Transfer Engine
class TransferTestContext {
  constructor() {
    this.accounts = []
    this.categories = []
    this.transactions = []
    this.transfers = []
    this.nextAccId = 1
    this.nextCatId = 1
    this.nextTxId = 1
    this.nextTrId = 1
  }

  // Account Operations
  createAccount(name, type, initialBalance = 0, userId = 1) {
    const acc = {
      id: this.nextAccId++,
      user_id: userId,
      name,
      type,
      balance: initialBalance,
      created_at: Date.now()
    }
    this.accounts.push(acc)
    return acc
  }

  getAccount(id) {
    return this.accounts.find((a) => a.id === id) || null
  }

  updateAccountBalance(id, delta) {
    const acc = this.getAccount(id)
    if (!acc) throw new Error('Sumber dana tidak ditemukan')
    acc.balance += delta
    return acc
  }

  // Category Operations
  createCategory(name, type = 'expense', userId = 1, parentId = null) {
    const cat = {
      id: this.nextCatId++,
      user_id: userId,
      name,
      type,
      parent_id: parentId,
      created_at: Date.now()
    }
    this.categories.push(cat)
    return cat
  }

  getCategory(id) {
    return this.categories.find((c) => c.id === id) || null
  }

  getOrCreateAdminFeeCategory(userId = 1) {
    const found = this.categories.find(
      (c) => c.user_id === userId && c.type === 'expense' && (c.name.toLowerCase().includes('admin') || c.name.toLowerCase().includes('fee'))
    )
    if (found) return found.id
    const created = this.createCategory('Biaya Admin & Transfer', 'expense', userId)
    return created.id
  }

  // Transaction Operations
  createTransaction({ user_id, account_id, category_id, type, amount, description, transaction_date }) {
    const tx = {
      id: this.nextTxId++,
      user_id,
      account_id,
      category_id,
      type,
      amount,
      description,
      transaction_date: transaction_date || Date.now()
    }
    this.transactions.push(tx)
    // Auto-update balance as transaction.service does
    const delta = type === 'income' ? amount : -amount
    this.updateAccountBalance(account_id, delta)
    return tx
  }

  deleteTransaction(id) {
    const idx = this.transactions.findIndex((t) => t.id === id)
    if (idx === -1) return null
    const tx = this.transactions[idx]
    // Revert balance
    const revertDelta = tx.type === 'income' ? -tx.amount : tx.amount
    this.updateAccountBalance(tx.account_id, revertDelta)
    this.transactions.splice(idx, 1)
    return tx
  }

  // Transfer Service Operations
  validateTransfer(data) {
    if (data.amount <= 0) throw new Error('Nominal transfer harus lebih besar dari 0')
    if (data.transfer_fee !== undefined && data.transfer_fee < 0) {
      throw new Error('Biaya admin tidak boleh kurang dari 0')
    }

    const fromAcc = this.getAccount(data.from_account_id)
    if (!fromAcc) throw new Error('Sumber dana asal tidak ditemukan')

    if (data.transfer_type === 'internal') {
      if (!data.to_account_id) throw new Error('Pilih sumber dana tujuan')
      if (data.from_account_id === data.to_account_id) {
        throw new Error('Sumber dana asal dan tujuan tidak boleh sama')
      }
      const toAcc = this.getAccount(data.to_account_id)
      if (!toAcc) throw new Error('Sumber dana tujuan tidak ditemukan')
    } else {
      if (!data.recipient_name || !data.recipient_name.trim()) {
        throw new Error('Nama / rekening penerima harus diisi')
      }
      if (!data.category_id) throw new Error('Pilih kategori pengeluaran untuk transfer ke orang lain')
      const cat = this.getCategory(data.category_id)
      if (!cat) throw new Error('Kategori pengeluaran tidak ditemukan')
      if (cat.type !== 'expense') {
        throw new Error('Kategori untuk transfer ke orang lain harus berupa kategori Pengeluaran')
      }
    }
  }

  createTransfer(data) {
    const amount = Math.round(data.amount)
    const fee = Math.round(data.transfer_fee || 0)
    const transferDate = data.transfer_date || Date.now()

    this.validateTransfer({ ...data, amount, transfer_fee: fee })

    let feeTxId = null
    let expenseTxId = null

    if (data.transfer_type === 'internal') {
      // 1. Internal transfer: Deduct source, credit destination
      this.updateAccountBalance(data.from_account_id, -amount)
      this.updateAccountBalance(data.to_account_id, amount)

      // 2. If fee > 0, record fee expense transaction
      if (fee > 0) {
        const fromAcc = this.getAccount(data.from_account_id)
        const toAcc = this.getAccount(data.to_account_id)
        const feeCatId = this.getOrCreateAdminFeeCategory(data.user_id)
        const feeTx = this.createTransaction({
          user_id: data.user_id,
          account_id: data.from_account_id,
          category_id: feeCatId,
          type: 'expense',
          amount: fee,
          description: `Biaya Admin Transfer: ${fromAcc?.name} → ${toAcc?.name}`,
          transaction_date: transferDate
        })
        feeTxId = feeTx.id
      }
    } else {
      // External transfer
      // 1. Create primary expense transaction (auto-deducts amount from source)
      const recipient = data.recipient_name.trim()
      const expenseTx = this.createTransaction({
        user_id: data.user_id,
        account_id: data.from_account_id,
        category_id: data.category_id,
        type: 'expense',
        amount,
        description: `Transfer ke ${recipient}${data.description ? ` - ${data.description}` : ''}`,
        transaction_date: transferDate
      })
      expenseTxId = expenseTx.id

      // 2. If fee > 0, create fee expense transaction
      if (fee > 0) {
        const feeCatId = this.getOrCreateAdminFeeCategory(data.user_id)
        const feeTx = this.createTransaction({
          user_id: data.user_id,
          account_id: data.from_account_id,
          category_id: feeCatId,
          type: 'expense',
          amount: fee,
          description: `Biaya Admin Transfer ke ${recipient}`,
          transaction_date: transferDate
        })
        feeTxId = feeTx.id
      }
    }

    const record = {
      id: this.nextTrId++,
      user_id: data.user_id,
      transfer_type: data.transfer_type,
      from_account_id: data.from_account_id,
      to_account_id: data.transfer_type === 'internal' ? data.to_account_id : null,
      recipient_name: data.transfer_type === 'external' ? data.recipient_name.trim() : undefined,
      category_id: data.transfer_type === 'external' ? data.category_id : null,
      amount,
      transfer_fee: fee,
      fee_transaction_id: feeTxId,
      expense_transaction_id: expenseTxId,
      transfer_date: transferDate,
      description: data.description || '',
      created_at: Date.now(),
      updated_at: Date.now()
    }
    this.transfers.push(record)
    return record
  }

  revertTransferEffects(transfer) {
    if (transfer.transfer_type === 'internal') {
      // Refund source account
      this.updateAccountBalance(transfer.from_account_id, transfer.amount)
      // Deduct from destination account
      if (transfer.to_account_id) {
        this.updateAccountBalance(transfer.to_account_id, -transfer.amount)
      }
      // Delete fee transaction if any (which auto-refunds fee)
      if (transfer.fee_transaction_id) {
        this.deleteTransaction(transfer.fee_transaction_id)
      }
    } else {
      // External transfer: delete primary expense transaction (auto-refunds amount)
      if (transfer.expense_transaction_id) {
        this.deleteTransaction(transfer.expense_transaction_id)
      }
      // Delete fee transaction if any (auto-refunds fee)
      if (transfer.fee_transaction_id) {
        this.deleteTransaction(transfer.fee_transaction_id)
      }
    }
  }

  updateTransfer(id, patch) {
    const existing = this.transfers.find((t) => t.id === id)
    if (!existing) throw new Error('Transfer tidak ditemukan')

    // 1. Revert previous transfer effects completely
    this.revertTransferEffects(existing)

    // 2. Merge data & validate
    const transferType = patch.transfer_type || existing.transfer_type
    const fromAccountId = patch.from_account_id !== undefined ? patch.from_account_id : existing.from_account_id
    const toAccountId = patch.to_account_id !== undefined ? patch.to_account_id : existing.to_account_id
    const recipientName = patch.recipient_name !== undefined ? patch.recipient_name : existing.recipient_name
    const categoryId = patch.category_id !== undefined ? patch.category_id : existing.category_id
    const amount = patch.amount !== undefined ? Math.round(patch.amount) : existing.amount
    const fee = patch.transfer_fee !== undefined ? Math.round(patch.transfer_fee) : existing.transfer_fee
    const transferDate = patch.transfer_date !== undefined ? patch.transfer_date : existing.transfer_date
    const description = patch.description !== undefined ? patch.description : existing.description

    this.validateTransfer({
      transfer_type: transferType,
      from_account_id: fromAccountId,
      to_account_id: toAccountId,
      recipient_name: recipientName,
      category_id: categoryId,
      amount,
      transfer_fee: fee
    })

    // 3. Re-apply new effects
    let newFeeTxId = null
    let newExpenseTxId = null

    if (transferType === 'internal') {
      this.updateAccountBalance(fromAccountId, -amount)
      this.updateAccountBalance(toAccountId, amount)

      if (fee > 0) {
        const fromAcc = this.getAccount(fromAccountId)
        const toAcc = this.getAccount(toAccountId)
        const feeCatId = this.getOrCreateAdminFeeCategory(existing.user_id)
        const feeTx = this.createTransaction({
          user_id: existing.user_id,
          account_id: fromAccountId,
          category_id: feeCatId,
          type: 'expense',
          amount: fee,
          description: `Biaya Admin Transfer: ${fromAcc?.name} → ${toAcc?.name}`,
          transaction_date: transferDate
        })
        newFeeTxId = feeTx.id
      }
    } else {
      const recipient = recipientName.trim()
      const expenseTx = this.createTransaction({
        user_id: existing.user_id,
        account_id: fromAccountId,
        category_id: categoryId,
        type: 'expense',
        amount,
        description: `Transfer ke ${recipient}${description ? ` - ${description}` : ''}`,
        transaction_date: transferDate
      })
      newExpenseTxId = expenseTx.id

      if (fee > 0) {
        const feeCatId = this.getOrCreateAdminFeeCategory(existing.user_id)
        const feeTx = this.createTransaction({
          user_id: existing.user_id,
          account_id: fromAccountId,
          category_id: feeCatId,
          type: 'expense',
          amount: fee,
          description: `Biaya Admin Transfer ke ${recipient}`,
          transaction_date: transferDate
        })
        newFeeTxId = feeTx.id
      }
    }

    Object.assign(existing, {
      transfer_type: transferType,
      from_account_id: fromAccountId,
      to_account_id: transferType === 'internal' ? toAccountId : null,
      recipient_name: transferType === 'external' ? recipientName.trim() : undefined,
      category_id: transferType === 'external' ? categoryId : null,
      amount,
      transfer_fee: fee,
      fee_transaction_id: newFeeTxId,
      expense_transaction_id: newExpenseTxId,
      transfer_date: transferDate,
      description,
      updated_at: Date.now()
    })

    return existing
  }

  deleteTransfer(id) {
    const idx = this.transfers.findIndex((t) => t.id === id)
    if (idx === -1) throw new Error('Transfer tidak ditemukan')
    const existing = this.transfers[idx]
    this.revertTransferEffects(existing)
    this.transfers.splice(idx, 1)
  }

  getTransfers(userId, options = {}) {
    let list = this.transfers.filter((t) => t.user_id === userId)
    if (options.accountId) {
      list = list.filter((t) => t.from_account_id === options.accountId || t.to_account_id === options.accountId)
    }
    list.sort((a, b) => b.transfer_date - a.transfer_date)
    return list
  }
}

// --------------------------------------------------------------------
// TEST CASES
// --------------------------------------------------------------------

test('1. Internal Transfer: updates balances correctly without creating expense distortion', () => {
  const ctx = new TransferTestContext()
  const bca = ctx.createAccount('BCA', 'bank', 1_000_000)
  const gopay = ctx.createAccount('GoPay', 'e-wallet', 200_000)

  const tr = ctx.createTransfer({
    user_id: 1,
    transfer_type: 'internal',
    from_account_id: bca.id,
    to_account_id: gopay.id,
    amount: 300_000,
    transfer_fee: 0,
    description: 'Top up GoPay'
  })

  assert.equal(tr.amount, 300_000)
  assert.equal(bca.balance, 700_000, 'Source account BCA should be deducted by 300,000')
  assert.equal(gopay.balance, 500_000, 'Destination account GoPay should be credited by 300,000')
  assert.equal(ctx.transactions.length, 0, 'Internal transfer without fee must NOT create an expense transaction')
})

test('2. Admin Fee: records separate fee transaction and deducts fee from source account', () => {
  const ctx = new TransferTestContext()
  const bca = ctx.createAccount('BCA', 'bank', 500_000)
  const mandiri = ctx.createAccount('Mandiri', 'bank', 100_000)

  const tr = ctx.createTransfer({
    user_id: 1,
    transfer_type: 'internal',
    from_account_id: bca.id,
    to_account_id: mandiri.id,
    amount: 200_000,
    transfer_fee: 2_500, // BI-FAST fee
    description: 'Transfer antar bank'
  })

  assert.equal(tr.transfer_fee, 2_500)
  assert.ok(tr.fee_transaction_id, 'Should have linked fee_transaction_id')
  assert.equal(bca.balance, 500_000 - 200_000 - 2_500, 'BCA balance deducted by amount + fee')
  assert.equal(mandiri.balance, 100_000 + 200_000, 'Mandiri balance credited by exact amount')

  // Verify fee transaction details
  const feeTx = ctx.transactions.find((t) => t.id === tr.fee_transaction_id)
  assert.ok(feeTx)
  assert.equal(feeTx.amount, 2_500)
  assert.equal(feeTx.type, 'expense')
  assert.ok(feeTx.description.includes('Biaya Admin Transfer'))
})

test('3. Negative Balance Tolerance: allows transfer even when source balance falls below zero', () => {
  const ctx = new TransferTestContext()
  const wallet = ctx.createAccount('Dompet Fisik', 'cash', 50_000)
  const bank = ctx.createAccount('BCA', 'bank', 0)

  const tr = ctx.createTransfer({
    user_id: 1,
    transfer_type: 'internal',
    from_account_id: wallet.id,
    to_account_id: bank.id,
    amount: 100_000,
    transfer_fee: 0
  })

  assert.ok(tr)
  assert.equal(wallet.balance, -50_000, 'Source account can have a negative balance cleanly')
  assert.equal(bank.balance, 100_000, 'Target account receives full amount')
})

test('4. Validation Safeguards: rejects invalid transfer inputs gracefully', () => {
  const ctx = new TransferTestContext()
  const bca = ctx.createAccount('BCA', 'bank', 500_000)
  const gopay = ctx.createAccount('GoPay', 'e-wallet', 100_000)
  const catExpense = ctx.createCategory('Makan', 'expense')
  const catIncome = ctx.createCategory('Gaji', 'income')

  // Zero / negative amount
  assert.throws(() => {
    ctx.createTransfer({
      user_id: 1,
      transfer_type: 'internal',
      from_account_id: bca.id,
      to_account_id: gopay.id,
      amount: 0
    })
  }, /Nominal transfer harus lebih besar dari 0/)

  // Negative fee
  assert.throws(() => {
    ctx.createTransfer({
      user_id: 1,
      transfer_type: 'internal',
      from_account_id: bca.id,
      to_account_id: gopay.id,
      amount: 50_000,
      transfer_fee: -1000
    })
  }, /Biaya admin tidak boleh kurang dari 0/)

  // Self transfer (same source and destination)
  assert.throws(() => {
    ctx.createTransfer({
      user_id: 1,
      transfer_type: 'internal',
      from_account_id: bca.id,
      to_account_id: bca.id,
      amount: 50_000
    })
  }, /Sumber dana asal dan tujuan tidak boleh sama/)

  // External transfer without recipient name
  assert.throws(() => {
    ctx.createTransfer({
      user_id: 1,
      transfer_type: 'external',
      from_account_id: bca.id,
      recipient_name: '   ',
      category_id: catExpense.id,
      amount: 50_000
    })
  }, /Nama \/ rekening penerima harus diisi/)

  // External transfer without category
  assert.throws(() => {
    ctx.createTransfer({
      user_id: 1,
      transfer_type: 'external',
      from_account_id: bca.id,
      recipient_name: 'Budi Santoso',
      category_id: null,
      amount: 50_000
    })
  }, /Pilih kategori pengeluaran untuk transfer ke orang lain/)

  // External transfer with income category
  assert.throws(() => {
    ctx.createTransfer({
      user_id: 1,
      transfer_type: 'external',
      from_account_id: bca.id,
      recipient_name: 'Budi Santoso',
      category_id: catIncome.id,
      amount: 50_000
    })
  }, /Kategori untuk transfer ke orang lain harus berupa kategori Pengeluaran/)
})

test('5. External Transfer: creates primary expense transaction with category and recipient', () => {
  const ctx = new TransferTestContext()
  const bca = ctx.createAccount('BCA', 'bank', 1_000_000)
  const makanCat = ctx.createCategory('Makan Siang', 'expense')

  const tr = ctx.createTransfer({
    user_id: 1,
    transfer_type: 'external',
    from_account_id: bca.id,
    recipient_name: 'Restoran Enak',
    category_id: makanCat.id,
    amount: 150_000,
    transfer_fee: 2_500,
    description: 'Makan siang bareng tim'
  })

  assert.equal(bca.balance, 1_000_000 - 150_000 - 2_500, 'Source account deducted by amount and fee')
  assert.ok(tr.expense_transaction_id, 'Must record expense_transaction_id')
  assert.ok(tr.fee_transaction_id, 'Must record fee_transaction_id')

  const expenseTx = ctx.transactions.find((t) => t.id === tr.expense_transaction_id)
  assert.ok(expenseTx)
  assert.equal(expenseTx.amount, 150_000)
  assert.equal(expenseTx.category_id, makanCat.id)
  assert.ok(expenseTx.description.includes('Restoran Enak'))
})

test('6. Update Transfer: modifies amount and recalculates account balances accurately', () => {
  const ctx = new TransferTestContext()
  const bca = ctx.createAccount('BCA', 'bank', 1_000_000)
  const jago = ctx.createAccount('Bank Jago', 'bank', 500_000)

  const tr = ctx.createTransfer({
    user_id: 1,
    transfer_type: 'internal',
    from_account_id: bca.id,
    to_account_id: jago.id,
    amount: 200_000,
    transfer_fee: 0
  })

  assert.equal(bca.balance, 800_000)
  assert.equal(jago.balance, 700_000)

  // Edit amount from 200,000 to 350,000 and add fee 2,500
  const updated = ctx.updateTransfer(tr.id, {
    amount: 350_000,
    transfer_fee: 2_500
  })

  assert.equal(updated.amount, 350_000)
  assert.equal(bca.balance, 1_000_000 - 350_000 - 2_500, 'BCA balance correctly adjusted for new amount + fee')
  assert.equal(jago.balance, 500_000 + 350_000, 'Jago balance correctly adjusted for new amount')
  assert.ok(updated.fee_transaction_id, 'Fee transaction created upon update')
})

test('7. Update Transfer Accounts: handles changing destination account properly', () => {
  const ctx = new TransferTestContext()
  const bca = ctx.createAccount('BCA', 'bank', 1_000_000)
  const gopay = ctx.createAccount('GoPay', 'e-wallet', 100_000)
  const ovo = ctx.createAccount('OVO', 'e-wallet', 50_000)

  const tr = ctx.createTransfer({
    user_id: 1,
    transfer_type: 'internal',
    from_account_id: bca.id,
    to_account_id: gopay.id,
    amount: 100_000
  })

  assert.equal(gopay.balance, 200_000)
  assert.equal(ovo.balance, 50_000)

  // Change destination from GoPay to OVO
  ctx.updateTransfer(tr.id, {
    to_account_id: ovo.id
  })

  assert.equal(gopay.balance, 100_000, 'Previous destination GoPay must be reverted to original 100,000')
  assert.equal(ovo.balance, 150_000, 'New destination OVO must be credited by 100,000')
  assert.equal(bca.balance, 900_000, 'Source BCA remains deducted by 100,000')
})

test('8. Switch Transfer Mode: switches seamlessly from Internal to External and vice versa', () => {
  const ctx = new TransferTestContext()
  const bca = ctx.createAccount('BCA', 'bank', 1_000_000)
  const gopay = ctx.createAccount('GoPay', 'e-wallet', 200_000)
  const belanjaCat = ctx.createCategory('Belanja', 'expense')

  // Create as internal transfer
  const tr = ctx.createTransfer({
    user_id: 1,
    transfer_type: 'internal',
    from_account_id: bca.id,
    to_account_id: gopay.id,
    amount: 100_000
  })
  assert.equal(gopay.balance, 300_000)

  // Switch to external transfer
  const switched = ctx.updateTransfer(tr.id, {
    transfer_type: 'external',
    recipient_name: 'Toko Elektronik',
    category_id: belanjaCat.id,
    to_account_id: null
  })

  assert.equal(switched.transfer_type, 'external')
  assert.equal(gopay.balance, 200_000, 'GoPay balance reverted because transfer is no longer internal')
  assert.equal(bca.balance, 900_000, 'BCA still deducted by 100,000 for the external transfer')
  assert.ok(switched.expense_transaction_id, 'External expense transaction created')

  // Now switch back from external to internal
  const switchedBack = ctx.updateTransfer(tr.id, {
    transfer_type: 'internal',
    to_account_id: gopay.id
  })
  assert.equal(switchedBack.transfer_type, 'internal')
  assert.equal(gopay.balance, 300_000, 'GoPay credited again as internal transfer destination')
  assert.equal(bca.balance, 900_000)
  assert.equal(switchedBack.expense_transaction_id, null, 'External expense transaction cleaned up')
})

test('9. Delete Transfer: completely restores balances and cleans up linked transactions', () => {
  const ctx = new TransferTestContext()
  const bca = ctx.createAccount('BCA', 'bank', 1_000_000)
  const makanCat = ctx.createCategory('Makan', 'expense')

  // 1. Test External Transfer Deletion
  const extTr = ctx.createTransfer({
    user_id: 1,
    transfer_type: 'external',
    from_account_id: bca.id,
    recipient_name: 'Warung Bu Siti',
    category_id: makanCat.id,
    amount: 75_000,
    transfer_fee: 2_500
  })
  assert.equal(bca.balance, 1_000_000 - 75_000 - 2_500)
  assert.equal(ctx.transactions.length, 2, 'Has primary expense + fee transaction')

  ctx.deleteTransfer(extTr.id)
  assert.equal(bca.balance, 1_000_000, 'BCA balance fully restored to 1,000,000')
  assert.equal(ctx.transactions.length, 0, 'Linked transactions completely deleted')
  assert.equal(ctx.transfers.length, 0, 'Transfer record deleted')

  // 2. Test Internal Transfer Deletion
  const gopay = ctx.createAccount('GoPay', 'e-wallet', 100_000)
  const intTr = ctx.createTransfer({
    user_id: 1,
    transfer_type: 'internal',
    from_account_id: bca.id,
    to_account_id: gopay.id,
    amount: 250_000,
    transfer_fee: 2_500
  })
  assert.equal(bca.balance, 1_000_000 - 250_000 - 2_500)
  assert.equal(gopay.balance, 100_000 + 250_000)

  ctx.deleteTransfer(intTr.id)
  assert.equal(bca.balance, 1_000_000, 'BCA balance fully restored')
  assert.equal(gopay.balance, 100_000, 'GoPay balance fully restored')
  assert.equal(ctx.transactions.length, 0, 'Fee transaction deleted')
  assert.equal(ctx.transfers.length, 0, 'Transfer record deleted')
})

test('10. Query & Filter Transfers: filters by user, account, and sorts by date descending', () => {
  const ctx = new TransferTestContext()
  const bca = ctx.createAccount('BCA', 'bank', 2_000_000)
  const gopay = ctx.createAccount('GoPay', 'e-wallet', 500_000)
  const ovo = ctx.createAccount('OVO', 'e-wallet', 300_000)

  const t1 = ctx.createTransfer({
    user_id: 1,
    transfer_type: 'internal',
    from_account_id: bca.id,
    to_account_id: gopay.id,
    amount: 100_000,
    transfer_date: 1000
  })

  const t2 = ctx.createTransfer({
    user_id: 1,
    transfer_type: 'internal',
    from_account_id: bca.id,
    to_account_id: ovo.id,
    amount: 200_000,
    transfer_date: 3000
  })

  const t3 = ctx.createTransfer({
    user_id: 2, // Other user
    transfer_type: 'internal',
    from_account_id: bca.id,
    to_account_id: gopay.id,
    amount: 50_000,
    transfer_date: 2000
  })

  const user1Transfers = ctx.getTransfers(1)
  assert.equal(user1Transfers.length, 2)
  assert.equal(user1Transfers[0].id, t2.id, 'Newest date (3000) must appear first')
  assert.equal(user1Transfers[1].id, t1.id, 'Older date (1000) appears second')

  const ovoTransfers = ctx.getTransfers(1, { accountId: ovo.id })
  assert.equal(ovoTransfers.length, 1)
  assert.equal(ovoTransfers[0].id, t2.id)

  const user2Transfers = ctx.getTransfers(2)
  assert.equal(user2Transfers.length, 1)
  assert.equal(user2Transfers[0].id, t3.id)
})

// --------------------------------------------------------------------
// RUNNER
// --------------------------------------------------------------------
async function runAll() {
  let passed = 0
  let failed = 0

  for (const { name, fn } of tests) {
    try {
      await fn()
      console.log(`  \x1b[32m✔\x1b[0m ${name}`)
      passed++
    } catch (err) {
      console.error(`  \x1b[31m✘\x1b[0m ${name}`)
      console.error('    \x1b[31mError:\x1b[0m', err.message)
      if (err.stack) {
        console.error('   ', err.stack.split('\n').slice(1, 4).join('\n    '))
      }
      failed++
    }
  }

  console.log('\n\x1b[36m%s\x1b[0m', '──────────────────────────────────────────────────────────────────────')
  if (failed === 0) {
    console.log(`\x1b[1m\x1b[32m🎉 ALL ${passed} TRANSFER TESTS PASSED PERFECTLY!\x1b[0m\n`)
  } else {
    console.log(`\x1b[1m\x1b[31m❌ ${failed} TEST(S) FAILED (${passed} passed)\x1b[0m\n`)
    process.exitCode = 1
  }
}

runAll()

