import { EN } from './en'
import type { Locale } from './locale'

export type TranslateVars = Record<string, string | number>

/**
 * Catálogos por idioma, con el texto en español como clave (estilo gettext).
 * Ventajas: el código sigue leyéndose en español, cualquier texto sin traducir cae al
 * español y `src/i18n/i18n.test.ts` comprueba que cada t('…') / msg('…') tenga traducción.
 */
const CATALOGS: Record<Exclude<Locale, 'es'>, Record<string, string>> = {
  en: EN,
}

function interpolate(text: string, vars?: TranslateVars): string {
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in vars ? String(vars[name]) : whole,
  )
}

/** Traduce un texto fuente (español). Variables con llaves: t('{n} lecciones', { n: 3 }). */
export function translate(locale: Locale, source: string, vars?: TranslateVars): string {
  const text = locale === 'es' ? source : (CATALOGS[locale][source] ?? source)
  return interpolate(text, vars)
}

/**
 * Marca un texto fuente que se traduce más tarde con t(variable) (por ejemplo, etiquetas en
 * constantes de módulo). No traduce nada: solo permite que el test encuentre el texto.
 */
export function msg(source: string): string {
  return source
}
