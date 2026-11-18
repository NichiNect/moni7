<script setup lang="ts">
import type { AccountInterface } from '@/models/account.model'
import type { CategoryInterface } from '@/models/category.model'
import type { TransferInterface } from '@/models/transfer.model'
import { createTransfer, updateTransfer, findTransferById } from '@/services/transfer.service'
import { getAccounts } from '@/services/account.service'
import { getCategories } from '@/services/category.service'
import { useActiveUser } from '@/composables/useActiveUser'
import { useToast } from '@/composables/useToast'
import BaseLoading from '@/components/base/feedback/BaseLoading.vue'
import TransferForm from '@/components/scaffold/transfer/TransferForm.vue'
import type { TransferFormData } from '@/components/scaffold/transfer/TransferForm.vue'

const route = useRoute()
const router = useRouter()
const { activeUser } = useActiveUser()
const { showToast } = useToast()

const transferId = computed(() => {
  return route.query.id ? parseInt(route.query.id as string, 10) : undefined
})
const isEdit = computed(() => typeof transferId.value === 'number' && transferId.value > 0)

const accounts = ref<AccountInterface[]>([])
const categories = ref<CategoryInterface[]>([])
const initialData = ref<Partial<TransferInterface>>({})
const loading = ref(true)
const saving = ref(false)

const loadData = async () => {
  if (!activeUser.value?.id) return

  loading.value = true
  try {
    const [accList, catList] = await Promise.all([
      getAccounts(activeUser.value.id),
      getCategories(activeUser.value.id, 'expense')
    ])

    accounts.value = accList
    categories.value = catList

    if (accList.length === 0) {
      showToast('Anda belum memiliki akun / dompet. Silakan buat akun terlebih dahulu.', 'warning')
      router.push('/profile/settings/accounts/create')
      return
    }

    if (isEdit.value && transferId.value) {
      const existing = await findTransferById(transferId.value)
      if (!existing) {
        showToast('Data transfer tidak ditemukan', 'error')
        router.push('/transactions')
        return
      }
      initialData.value = existing
    } else if (route.query.from) {
      const fromId = parseInt(route.query.from as string, 10)
      if (!isNaN(fromId)) {
        initialData.value = { from_account_id: fromId }
      }
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memuat data transfer'
    showToast(msg, 'error')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadData()
})

const handleSubmit = async (formData: TransferFormData) => {
  if (!activeUser.value?.id) return

  saving.value = true
  try {
    if (isEdit.value && transferId.value) {
      await updateTransfer(transferId.value, {
        transfer_type: formData.transfer_type,
        from_account_id: formData.from_account_id,
        to_account_id: formData.to_account_id,
        recipient_name: formData.recipient_name,
        category_id: formData.category_id,
        amount: formData.amount,
        transfer_fee: formData.transfer_fee,
        transfer_date: formData.transfer_date,
        description: formData.description
      })
      showToast('Transfer berhasil diperbarui & saldo disesuaikan', 'success')
    } else {
      await createTransfer({
        user_id: activeUser.value.id,
        transfer_type: formData.transfer_type,
        from_account_id: formData.from_account_id,
        to_account_id: formData.to_account_id,
        recipient_name: formData.recipient_name,
        category_id: formData.category_id,
        amount: formData.amount,
        transfer_fee: formData.transfer_fee,
        transfer_date: formData.transfer_date,
        description: formData.description
      })
      showToast('Transfer berhasil dikirim & saldo diperbarui', 'success')
    }

    router.push('/transactions')
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memproses transfer'
    showToast(msg, 'error')
  } finally {
    saving.value = false
  }
}

const handleCancel = () => {
  router.push('/transactions')
}
</script>

<template>
  <div class="px-6 py-4 flex flex-col gap-6">
    <div v-if="loading" class="py-8">
      <BaseLoading type="skeleton" :skeleton-rows="5" />
    </div>

    <div v-else class="bg-white rounded-3xl p-6 shadow-soft-sm border border-slate-100/50">
      <h2 class="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
        <span class="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-sm shadow-xs">
          <i class="fa-solid fa-arrow-right-arrow-left"></i>
        </span>
        {{ isEdit ? 'Edit Transfer' : 'Catat Transfer Dana' }}
      </h2>

      <TransferForm
        :accounts="accounts"
        :categories="categories"
        :initial-data="initialData"
        :is-edit="isEdit"
        :loading="saving"
        @submit="handleSubmit"
        @cancel="handleCancel"
      />
    </div>
  </div>
</template>

