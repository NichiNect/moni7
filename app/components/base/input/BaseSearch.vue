<script setup lang="ts">
import { ref } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: string
    placeholder?: string
    loading?: boolean
    clearable?: boolean
    autofocus?: boolean
    id?: string
  }>(),
  {
    placeholder: 'Cari...',
    loading: false,
    clearable: true,
    autofocus: false,
    id: 'base-search-input'
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'search', value: string): void
  (e: 'clear'): void
  (e: 'focus', event: Event): void
  (e: 'blur', event: Event): void
}>()

const isFocused = ref(false)
const inputRef = ref<globalThis.HTMLInputElement | null>(null)

const handleInput = (event: Event) => {
  const target = event.target as globalThis.HTMLInputElement
  emit('update:modelValue', target.value)
}

const handleClear = () => {
  emit('update:modelValue', '')
  emit('clear')
  if (inputRef.value) {
    inputRef.value.focus()
  }
}

const handleKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Enter') {
    emit('search', props.modelValue)
  }
}

const handleFocus = (event: Event) => {
  isFocused.value = true
  emit('focus', event)
}

const handleBlur = (event: Event) => {
  isFocused.value = false
  emit('blur', event)
}
</script>

<template>
  <div
    class="relative w-full flex items-center bg-white rounded-2xl border transition-all duration-200 shadow-soft-sm"
    :class="[
      isFocused
        ? 'border-brand-500 ring-2 ring-brand-100 shadow-soft-md'
        : 'border-slate-200 hover:border-slate-300'
    ]"
  >
    <!-- Search Icon -->
    <div class="pl-3.5 pr-2 flex items-center pointer-events-none transition-colors" :class="isFocused ? 'text-brand-500' : 'text-slate-400'">
      <i class="fa-solid fa-magnifying-glass text-sm"></i>
    </div>

    <!-- Text Input -->
    <input
      :id="id"
      ref="inputRef"
      type="text"
      :value="modelValue"
      :placeholder="placeholder"
      :autofocus="autofocus"
      class="w-full py-2.5 pr-2 bg-transparent text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
      @input="handleInput"
      @keydown="handleKeyDown"
      @focus="handleFocus"
      @blur="handleBlur"
    />

    <!-- Right Actions (Loading Spinner & Clear Button) -->
    <div class="pr-3 flex items-center gap-1.5 flex-shrink-0">
      <div v-if="loading" class="text-brand-500 text-xs">
        <i class="fa-solid fa-circle-notch fa-spin"></i>
      </div>

      <button
        v-if="clearable && modelValue && !loading"
        type="button"
        class="w-5 h-5 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors text-[10px]"
        aria-label="Hapus pencarian"
        @click="handleClear"
      >
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>
  </div>
</template>
