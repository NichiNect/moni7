<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import BaseButton from '@/components/base/button/BaseButton.vue'

interface Props {
  show: boolean
  title: string
  description?: string
  confirmText?: string
  cancelText?: string
  type?: 'info' | 'danger' | 'warning'
  variant?: 'info' | 'danger' | 'warning'
  loading?: boolean
  teleport?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  confirmText: 'Konfirmasi',
  cancelText: 'Batal',
  type: 'info',
  variant: undefined,
  description: '',
  loading: false,
  teleport: true
})

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'confirm'): void
  (e: 'cancel'): void
}>()

const effectiveType = computed(() => props.variant || props.type || 'info')

const close = () => {
  if (props.loading) return
  emit('update:show', false)
  emit('cancel')
}

const confirm = () => {
  if (props.loading) return
  if (!props.loading) {
    emit('update:show', false)
  }
  emit('confirm')
}

// Close dialog on escape key press
const handleKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && props.show && !props.loading) {
    close()
  }
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleKeyDown)
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeyDown)
  }
})
</script>

<template>
  <Teleport to="body" :disabled="!teleport">
    <div
      v-if="show"
      class="fixed inset-0 z-[60] flex items-center justify-center p-6"
    >
      <!-- Backdrop overlay -->
      <Transition name="fade" appear>
        <div
          class="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px] transition-opacity duration-200"
          aria-hidden="true"
          @click="close"
        ></div>
      </Transition>

      <!-- Dialog modal box -->
      <Transition name="fade" appear>
        <div
          class="relative z-10 bg-white w-full max-w-[320px] rounded-3xl p-6 shadow-soft-lg border border-slate-100/50 flex flex-col items-center text-center transform scale-100 transition-all pointer-events-auto"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="`${title}-title`"
        >
          <!-- Custom header icon based on type -->
          <div
            class="w-12 h-12 rounded-full flex items-center justify-center mb-4 text-lg"
            :class="[
              effectiveType === 'info' ? 'bg-brand-50 text-brand-500' : '',
              effectiveType === 'danger' ? 'bg-rose-50 text-rose-500' : '',
              effectiveType === 'warning' ? 'bg-amber-50 text-amber-500' : ''
            ]"
          >
            <i v-if="effectiveType === 'info'" class="fa-solid fa-circle-info"></i>
            <i v-else-if="effectiveType === 'danger'" class="fa-solid fa-triangle-exclamation"></i>
            <i v-else-if="effectiveType === 'warning'" class="fa-solid fa-circle-exclamation"></i>
          </div>

          <!-- Dialog Title -->
          <h3 :id="`${title}-title`" class="text-base font-bold text-slate-800 mb-1 select-none">
            {{ title }}
          </h3>

          <!-- Dialog Description -->
          <p v-if="description" class="text-xs text-slate-500 font-medium leading-relaxed mb-4 select-none">
            {{ description }}
          </p>

          <!-- Custom Content Slot -->
          <slot />

          <!-- Action buttons layout -->
          <div class="flex gap-2 w-full mt-4">
            <BaseButton
              variant="secondary"
              size="sm"
              full-width
              :disabled="loading"
              @click="close"
            >
              {{ cancelText }}
            </BaseButton>
            <BaseButton
              :variant="effectiveType === 'danger' ? 'danger' : 'primary'"
              size="sm"
              full-width
              :loading="loading"
              @click="confirm"
            >
              {{ confirmText }}
            </BaseButton>
          </div>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
