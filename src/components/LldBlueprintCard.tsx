import { Check, ClipboardCopy, Code2, ShieldCheck, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import type { LldBlueprint } from '../data/lldBlueprints'
import { useT } from '../i18n'

interface LldBlueprintCardProps {
  blueprint: LldBlueprint
}

export function LldBlueprintCard({ blueprint }: LldBlueprintCardProps) {
  const t = useT()
  const [tab, setTab] = useState<'sql' | 'api' | 'invariants' | 'evolution'>('sql')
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
          SQL · API · Día 1 → Escala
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
            <button
              type="button"
              onClick={() => setTab('evolution')}
              className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                tab === 'evolution'
                  ? 'bg-[var(--bg-surface)] text-[var(--olive)] font-semibold shadow-2xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Día 1 → Escala
            </button>
          </div>

          {tab !== 'invariants' && tab !== 'evolution' && (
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

        {tab === 'evolution' ? (
          <div className="space-y-2">
            {blueprint.evolution.map((ev) => (
              <div
                key={ev.stage}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-stage)]/70 p-2.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-mono-tech text-[11px] font-bold text-[var(--olive)]">
                    <TrendingUp className="h-3 w-3" />
                    {ev.stage}
                  </span>
                  <span className="font-mono-tech text-[10px] text-[var(--amber)] font-semibold">
                    {ev.budget}
                  </span>
                </div>
                <p className="text-[11.5px] text-[var(--text-primary)] leading-snug">{ev.setup}</p>
                <p className="text-[10.5px] text-[var(--text-muted)] leading-snug">
                  <strong>Cuándo pasar aquí:</strong> {ev.trigger}
                </p>
              </div>
            ))}
          </div>
        ) : tab === 'invariants' ? (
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
