import { Languages } from 'lucide-react'
import { useLocale, useT } from '../i18n'

interface ContentLanguageNoticeProps {
  /** Texto del aviso (fuente en español; se traduce con t). */
  text: string
  className?: string
}

/**
 * Aviso discreto cuando el idioma elegido no es español y el contenido de esta sección
 * todavía no está traducido (se muestra el original en español).
 */
export function ContentLanguageNotice({ text, className = '' }: ContentLanguageNoticeProps) {
  const locale = useLocale()
  const t = useT()
  if (locale === 'es') return null
  return (
    <div
      role="note"
      className={`flex items-start gap-2 rounded-lg border border-[var(--amber-border)] bg-[var(--amber-soft)] px-3 py-2 text-[11.5px] leading-snug text-[var(--text-primary)] ${className}`}
    >
      <Languages className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[var(--amber)]" aria-hidden="true" />
      <span>{t(text)}</span>
    </div>
  )
}
