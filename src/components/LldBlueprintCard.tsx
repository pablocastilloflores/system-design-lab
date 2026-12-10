import { Check, ClipboardCopy, Code2, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import type { LldBlueprint } from '../data/lldBlueprints'
import { useT } from '../i18n'

interface LldBlueprintCardProps {
  blueprint: LldBlueprint
}

export function LldBlueprintCard({ blueprint }: LldBlueprintCardProps) {
  const t = useT()
  const [tab, setTab] = useState<'sql' | 'api' | 'invariants'>('sql')
  const [copied, setCopied] = useState(false)

  const codeToCopy = tab === 'sql' ? blueprint.sql : blueprint.apiContract

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeToCopy)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <details
      open
      className="rounded-xl border border-[var(--lavender-border)] bg-[var(--bg-surface)] overflow-hidden text-xs"
    >
      <summary className="cursor-pointer px-3.5 py-2.5 bg-[var(--lavender-soft)]/60 flex items-center justify-between gap-2 font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--lavender)]">
        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
          <Code2 className="h-3.5 w-3.5 shrink-0" />
          {t('Artefactos LLD de Producción')}
        </span>
        <span className="text-[10px] font-normal text-[var(--text-muted)] shrink-0">
          SQL · API · Invariantes
        </span>
      </summary>

      <div className="p-3 space-y-2.5 border-t border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-0.5 font-mono-tech text-[10.5px]">
            <button
              type="button"
              onClick={() => setTab('sql')}
              className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                tab === 'sql'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-2xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              SQL / Índices
            </button>
            <button
              type="button"
              onClick={() => setTab('api')}
              className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                tab === 'api'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-2xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Contrato API
            </button>
            <button
              type="button"
              onClick={() => setTab('invariants')}
              className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                tab === 'invariants'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-2xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Invariantes
            </button>
          </div>

          {tab !== 'invariants' && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 font-mono-tech text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--olive)] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-[var(--olive)]" />
                  {t('Copiado')}
                </>
              ) : (
                <>
                  <ClipboardCopy className="h-3 w-3" />
                  {t('Copiar')}
                </>
              )}
            </button>
          )}
        </div>

        {tab === 'invariants' ? (
          <ul className="space-y-1.5">
            {blueprint.invariants.map((inv, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-stage)]/70 px-2.5 py-2 text-[11.5px] text-[var(--text-primary)] leading-relaxed"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--olive)] shrink-0 mt-0.5" />
                <span>{inv}</span>
              </li>
            ))}
          </ul>
        ) : (
          <pre className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-2.5 font-mono-tech text-[10.5px] leading-relaxed text-[var(--text-primary)]">
            <code>{codeToCopy}</code>
          </pre>
        )}
      </div>
    </details>
  )
}
