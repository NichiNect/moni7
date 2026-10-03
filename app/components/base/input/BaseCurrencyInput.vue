<script setup lang="ts">
import { ref, watch, onMounted, nextTick } from 'vue'

interface Props {
  modelValue?: number | string | null
  label?: string
  placeholder?: string
  error?: string
  helper?: string
  disabled?: boolean
  required?: boolean
  prefix?: string
  id?: string
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: 0,
  label: '',
  placeholder: '0',
  error: '',
  helper: '',
  disabled: false,
  required: false,
  prefix: 'Rp',
  id: () => `currency-input-${Math.random().toString(36).substring(2, 9)}`
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: number): void
  (e: 'blur', event: FocusEvent): void
  (e: 'focus', event: FocusEvent): void
}>()

const inputRef = ref<HTMLInputElement | null>(null)
const displayValue = ref('')

const formatNumber = (num: number): string => {
  if (isNaN(num) || num === 0) return ''
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0
  }).format(num)
}

const syncFromModel = (val: number | string | null | undefined) => {
  if (val === undefined || val === null || val === '') {
    displayValue.value = ''
    return
  }
  const numeric = typeof val === 'number' ? val : parseInt(val.toString().replace(/\D/g, ''), 10)
  displayValue.value = isNaN(numeric) || numeric === 0 ? '' : formatNumber(numeric)
}

watch(
  () => props.modelValue,
  (newVal) => {
    // Only resync if the parsed numeric value differs from the current input value
    const currentNum = parseInt(displayValue.value.replace(/\D/g, ''), 10) || 0
    const nextNum = typeof newVal === 'number' ? newVal : parseInt((newVal || '').toString().replace(/\D/g, ''), 10) || 0
    if (currentNum !== nextNum) {
      syncFromModel(newVal)
    }
  }
)

onMounted(() => {
  syncFromModel(props.modelValue)
})

const handleInput = (event: Event) => {
  const input = event.target as HTMLInputElement
  const rawValue = input.value
  const cursorPos = input.selectionStart || 0

  // Count how many numeric digits existed before current cursor
  const digitsBeforeCursor = rawValue.slice(0, cursorPos).replace(/\D/g, '').length

  // Extract all digits
  const cleanDigits = rawValue.replace(/\D/g, '')
  const numericVal = cleanDigits ? parseInt(cleanDigits, 10) : 0

  // Format new display value
  const formatted = cleanDigits && numericVal > 0 ? formatNumber(numericVal) : ''
  displayValue.value = formatted
  input.value = formatted

  // Recalculate cursor position to keep cursor next to the same typed digit
  let newCursorPos = 0
  let digitCount = 0
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i]!)) {
      digitCount++
    }
    if (digitCount === digitsBeforeCursor) {
      newCursorPos = i + 1
      break
    }
  }
  if (digitCount < digitsBeforeCursor || newCursorPos === 0) {
    newCursorPos = formatted.length
  }

  nextTick(() => {
    input.setSelectionRange(newCursorPos, newCursorPos)
  })

  emit('update:modelValue', numericVal)
}

const handleKeydown = (event: KeyboardEvent) => {
  // Enhanced backspace handling when cursor is immediately after a dot separator
  if (event.key === 'Backspace') {
    const input = event.target as HTMLInputElement
    const start = input.selectionStart || 0
    const end = input.selectionEnd || 0

    if (start === end && start > 0 && input.value[start - 1] === '.') {
      event.preventDefault()
      // Skip the dot and remove the preceding digit
      const before = input.value.slice(0, start - 2)
      const after = input.value.slice(start)
      const combined = before + after
      const cleanDigits = combined.replace(/\D/g, '')
      const numericVal = cleanDigits ? parseInt(cleanDigits, 10) : 0
      const formatted = cleanDigits && numericVal > 0 ? formatNumber(numericVal) : ''

      displayValue.value = formatted
      input.value = formatted

      const digitsBefore = before.replace(/\D/g, '').length
      let newCursorPos = 0
      let digitCount = 0
      for (let i = 0; i < formatted.length; i++) {
        if (/\d/.test(formatted[i]!)) digitCount++
        if (digitCount === digitsBefore) {
          newCursorPos = i + 1
          break
        }
      }

      nextTick(() => {
        input.setSelectionRange(newCursorPos, newCursorPos)
      })

      emit('update:modelValue', numericVal)
    }
  }
}

const handleFocus = (event: FocusEvent) => {
  emit('focus', event)
}

const handleBlur = (event: FocusEvent) => {
  emit('blur', event)
}
</script>

<template>
  <div class="flex flex-col gap-1.5 w-full">
    <!-- Input Label -->
    <label
      v-if="label"
      :for="id"
      class="text-xs font-bold text-slate-400 uppercase tracking-wider select-none"
    >
      {{ label }}
      <span v-if="required" class="text-rose-500 ml-0.5" aria-hidden="true">*</span>
    </label>

    <!-- Input Box Wrapper with Static Currency Prefix -->
    <div class="relative w-full flex items-center">
      <span
        v-if="prefix"
        class="absolute left-4 text-sm font-bold text-slate-400 select-none pointer-events-none"
        aria-hidden="true"
      >
        {{ prefix }}
      </span>

      <input
        :id="id"
        ref="inputRef"
        type="text"
        inputmode="numeric"
        :value="displayValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :required="required"
        :aria-invalid="!!error"
        :aria-describedby="error ? `${id}-error` : (helper ? `${id}-helper` : undefined)"
        class="w-full pl-12 pr-4 py-3.5 border rounded-2xl text-sm font-bold text-slate-800 bg-slate-50/50 hover:bg-slate-100/30 transition-all focus:outline-none focus:bg-white focus:ring-2 disabled:opacity-50 disabled:bg-slate-100 disabled:cursor-not-allowed"
        :class="[
          error 
            ? 'border-red-500 focus:border-red-500 focus:ring-red-100' 
            : 'border-slate-100 hover:border-slate-200 focus:border-brand-500 focus:ring-brand-100'
        ]"
        @input="handleInput"
        @keydown="handleKeydown"
        @focus="handleFocus"
        @blur="handleBlur"
      />
    </div>

    <!-- Error text -->
    <span
      v-if="error"
      :id="`${id}-error`"
      class="text-xs font-semibold text-red-500 mt-0.5"
      role="alert"
    >
      {{ error }}
    </span>

    <!-- Helper text -->
    <span
      v-else-if="helper"
      :id="`${id}-helper`"
      class="text-xs text-slate-400 font-medium mt-0.5"
    >
      {{ helper }}
    </span>
  </div>
</template>
