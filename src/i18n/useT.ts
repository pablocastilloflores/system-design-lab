import { useCallback } from 'react'
import { useLocale, useLocaleStore } from './locale'
import { type TranslateVars, translate } from './translate'

export type TFunction = (source: string, vars?: TranslateVars) => string

/** Hook de traducción de la interfaz: `const t = useT()` y luego `t('Texto en español')`. */
export function useT(): TFunction {
  const locale = useLocale()
  return useCallback((source: string, vars?: TranslateVars) => translate(locale, source, vars), [locale])
}

/** Traducción fuera de componentes de función (clases, callbacks): usa el idioma actual. */
export function tNow(source: string, vars?: TranslateVars): string {
  return translate(useLocaleStore.getState().locale, source, vars)
}

/**
 * Traduce un texto fuente con variables que vino de fuera de la interfaz (por ejemplo, los
 * diagnósticos del simulador). Las variables de texto también se traducen (etiquetas de protocolo).
 */
export function tSource(t: TFunction, text: { source: string; vars?: Record<string, string | number> }): string {
  if (!text.vars) return t(text.source)
  const vars: Record<string, string | number> = {}
  for (const [key, value] of Object.entries(text.vars)) vars[key] = typeof value === 'string' ? t(value) : value
  return t(text.source, vars)
}
