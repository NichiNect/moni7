import { ref } from 'vue'

const refreshSignal = ref(0)

export const triggerDataRefresh = (): void => {
  refreshSignal.value++
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('moni7:refresh'))
  }
}

export const useDataEvents = () => {
  return {
    refreshSignal,
    triggerDataRefresh
  }
}
