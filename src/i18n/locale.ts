import { create } from 'zustand'

/**
 * Idiomas de la interfaz. El español es el idioma fuente: todo texto sin traducción
 * se muestra en español (fallback), así nada queda vacío.
 */
export type Locale = 'es' | 'en'

export const LOCALES: Array<{ id: Locale; label: string; name: string }> = [
  { id: 'es', label: 'ES', name: 'Español' },
  { id: 'en', label: 'EN', name: 'English' },
]

/** Misma clave que lee el script en línea de index.html para fijar <html lang> antes de React. */
export const LOCALE_STORAGE_KEY = 'sdlab-locale'

function readStoredLocale(): Locale {
  try {
    const val = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (val === 'es' || val === 'en') return val
  } catch {
    // localStorage no disponible (tests, modo privado estricto)
  }
  return 'es'
}

function applyDocumentLang(locale: Locale): void {
  if (typeof document !== 'undefined') document.documentElement.lang = locale
}

interface LocaleState {
  locale: Locale
  /** Sube cada vez que termina de cargar contenido traducido (lecciones), para re-renderizar. */
  contentVersion: number
  setLocale: (locale: Locale) => void
  bumpContentVersion: () => void
}

export const useLocaleStore = create<LocaleState>()((set) => ({
  locale: readStoredLocale(),
  contentVersion: 0,
  setLocale: (locale) => {
    try {
      if (locale === 'es') localStorage.removeItem(LOCALE_STORAGE_KEY)
      else localStorage.setItem(LOCALE_STORAGE_KEY, locale)
    } catch {
      // se aplica igual en pantalla aunque no se pueda guardar
    }
    applyDocumentLang(locale)
    set({ locale })
  },
  bumpContentVersion: () => set((s) => ({ contentVersion: s.contentVersion + 1 })),
}))

/** Mantiene sincronizadas varias pestañas abiertas del curso. */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== LOCALE_STORAGE_KEY) return
    const next = readStoredLocale()
    applyDocumentLang(next)
    useLocaleStore.setState({ locale: next })
  })
}

export function useLocale(): Locale {
  return useLocaleStore((s) => s.locale)
}
