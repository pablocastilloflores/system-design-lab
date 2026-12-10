export type ActiveTheme = 'light' | 'dark'

const STORAGE_KEY = 'color-scheme'

export function getStoredTheme(): ActiveTheme | null {
  try {
    const val = localStorage.getItem(STORAGE_KEY)
    if (val === 'light' || val === 'dark') return val
  } catch {
    // localStorage unavailable
  }
  return null
}

/** Light warm parchment is the default unless the user explicitly chose dark */
export function getRenderedTheme(): ActiveTheme {
  return getStoredTheme() ?? 'light'
}

function applyMetaScheme(theme: ActiveTheme): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
  if (meta) {
    meta.content = theme
  }
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme
  }
}

export function toggleThemeWithTransition(
  event?: { clientX: number; clientY: number },
): ActiveTheme {
  const current = getRenderedTheme()
  const next: ActiveTheme = current === 'light' ? 'dark' : 'light'

  const commit = () => {
    try {
      if (next === 'light') {
        localStorage.removeItem(STORAGE_KEY)
      } else {
        localStorage.setItem(STORAGE_KEY, 'dark')
      }
    } catch {
      // still apply visually even if storage is blocked
    }
    applyMetaScheme(next)
  }

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (event) {
    document.documentElement.style.setProperty('--theme-x', `${event.clientX}px`)
    document.documentElement.style.setProperty('--theme-y', `${event.clientY}px`)
  }

  const docWithTransition = document as Document & {
    startViewTransition?: (cb: () => void) => void
  }

  if (typeof docWithTransition.startViewTransition === 'function' && !reducedMotion) {
    docWithTransition.startViewTransition(commit)
  } else {
    commit()
  }

  return next
}

export function subscribeThemeSync(onChange: (theme: ActiveTheme) => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return
    const next = getRenderedTheme()
    applyMetaScheme(next)
    onChange(next)
  }

  window.addEventListener('storage', handleStorage)
  return () => window.removeEventListener('storage', handleStorage)
}
