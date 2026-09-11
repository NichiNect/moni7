<script setup lang="ts">
import BaseSearch from '~/components/base/input/BaseSearch.vue'

withDefaults(
  defineProps<{
    modelValue: string
    placeholder?: string
    loading?: boolean
  }>(),
  {
    placeholder: 'Cari transaksi berdasarkan deskripsi...',
    loading: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'search', value: string): void
  (e: 'clear'): void
}>()
</script>

<template>
  <div class="w-full">
    <BaseSearch
      id="search-transaction"
      :model-value="modelValue"
      :placeholder="placeholder"
      :loading="loading"
      @update:model-value="emit('update:modelValue', $event)"
      @search="emit('search', $event)"
      @clear="emit('clear')"
    />
  </div>
</template>

