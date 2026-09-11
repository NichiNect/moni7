import { ref, onMounted } from 'vue'

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed'
    platform: string
  }>
  prompt(): Promise<void>
}

const deferredPrompt = ref<BeforeInstallPromptEvent | null>(null)
const isInstallable = ref(false)
const isInstalled = ref(false)
const isIos = ref(false)
const showIosInstruction = ref(false)

export function usePwaInstall() {
  const checkInstalled = () => {
    if (typeof window === 'undefined') return false

    // Check display-mode standalone (PWA window)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
    // iOS Safari standalone flag
    const isIosStandalone = (navigator as unknown as { standalone?: boolean }).standalone === true

    return isStandalone || isIosStandalone
  }

  const checkIos = () => {
    if (typeof window === 'undefined') return false
    const ua = window.navigator.userAgent.toLowerCase()
    return /iphone|ipad|ipod/.test(ua)
  }

  onMounted(() => {
    if (typeof window === 'undefined') return

    isInstalled.value = checkInstalled()
    isIos.value = checkIos()

    // Listen for beforeinstallprompt event (Chromium browsers)
    window.addEventListener('beforeinstallprompt', (e: Event) => {
      e.preventDefault()
      deferredPrompt.value = e as BeforeInstallPromptEvent
      isInstallable.value = true
    })

    // Listen for app installed event
    window.addEventListener('appinstalled', () => {
      deferredPrompt.value = null
      isInstallable.value = false
      isInstalled.value = true
    })
  })

  /**
   * Prompts the user to install the PWA.
   * If on iOS, shows step-by-step instructions.
   */
  const installApp = async (): Promise<boolean> => {
    if (isInstalled.value) return true

    if (deferredPrompt.value) {
      deferredPrompt.value.prompt()
      const choice = await deferredPrompt.value.userChoice
      if (choice.outcome === 'accepted') {
        isInstallable.value = false
        deferredPrompt.value = null
        return true
      }
      return false
    }

    if (isIos.value) {
      showIosInstruction.value = true
      return false
    }

    return false
  }

  return {
    isInstallable,
    isInstalled,
    isIos,
    showIosInstruction,
    installApp
  }
}
