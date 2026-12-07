import * as Tooltip from '@radix-ui/react-tooltip'
import { useMemo } from 'react'
import { GLOSSARY_KEYS, resolveGlossaryEntry } from '../data/glossary'

interface RichTextProps {
  text: string
}

const REGEX = new RegExp(
  `\\b(${GLOSSARY_KEYS.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`,
  'g',
)

/**
 * Renders plain Spanish prose with subtle inline tooltips for unavoidable technical terms
 * so beginners never get stuck on vocabulary.
 */
export function RichText({ text }: RichTextProps) {
  const parts = useMemo(() => {
    const out: Array<{ text: string; key?: string }> = []
    let lastIndex = 0
    const regex = new RegExp(REGEX.source, 'g')
    let match: RegExpExecArray | null
    // Solo la primera aparición de cada concepto por bloque lleva tooltip: evita "subrayado por todas partes"
    const seen = new Set<string>()

    while ((match = regex.exec(text)) !== null) {
      const token = match[0]
      const canonical = resolveGlossaryEntry(token)?.term ?? token
      if (seen.has(canonical)) continue
      seen.add(canonical)
      if (match.index > lastIndex) {
        out.push({ text: text.slice(lastIndex, match.index) })
      }
      out.push({ text: token, key: token })
      lastIndex = match.index + token.length
    }
    if (lastIndex < text.length) {
      out.push({ text: text.slice(lastIndex) })
    }
    return out
  }, [text])

  return (
    <Tooltip.Provider delayDuration={120} skipDelayDuration={260} disableHoverableContent={false}>
      <>
        {parts.map((part, idx) => {
          const entry = part.key ? resolveGlossaryEntry(part.key) : undefined
          if (!entry) {
            return <span key={idx}>{part.text}</span>
          }
          return (
            <Tooltip.Root key={idx}>
              <Tooltip.Trigger asChild>
                <button
                  type="button"
                  className="inline font-semibold text-[var(--text-primary)] underline decoration-dotted decoration-[var(--amber)] underline-offset-3 hover:text-[var(--amber)] cursor-help bg-transparent border-0 p-0"
                >
                  {part.text}
                </button>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content
                  side="top"
                  sideOffset={5}
                  className="z-50 max-w-[268px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs shadow-lg"
                >
                  <div className="font-mono-tech text-[10px] font-bold uppercase text-[var(--amber)] mb-0.5">
                    {entry.term}
                  </div>
                  <div className="text-[var(--text-primary)] leading-relaxed">{entry.simple}</div>
                  <Tooltip.Arrow className="fill-[var(--border-strong)]" />
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          )
        })}
      </>
    </Tooltip.Provider>
  )
}
