import { BookOpen, FlaskConical, Languages, Map, Menu, Moon, Search, Sparkles, Sun, Table2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { LOCALES, msg, useLocaleStore, useT } from '../i18n'
import type { AppView } from '../store/useAppStore'
import { getRenderedTheme, subscribeThemeSync, toggleThemeWithTransition } from '../utils/theme'

interface TopBarProps {
  activeView: AppView
  onSelectView: (view: AppView) => void
  onOpenTrailer: () => void
  onOpenSearch: () => void
  onOpenMobileMenu: () => void
}

const NAV_TABS: Array<{ id: AppView; label: string; icon: typeof Map }> = [
  { id: 'roadmap', label: msg('Mapa'), icon: Map },
  { id: 'learn', label: msg('Aprender'), icon: BookOpen },
  { id: 'practice', label: msg('Práctica'), icon: Sparkles },
  { id: 'lab', label: msg('Laboratorio'), icon: FlaskConical },
  { id: 'cheatsheets', label: msg('Referencia'), icon: Table2 },
]

export function TopBar({
  activeView,
  onSelectView,
  onOpenTrailer,
  onOpenSearch,
  onOpenMobileMenu,
}: TopBarProps) {
  const t = useT()
  const locale = useLocaleStore((s) => s.locale)
  const setLocale = useLocaleStore((s) => s.setLocale)
  const [renderedTheme, setRenderedTheme] = useState<'light' | 'dark'>(() => getRenderedTheme())

  useEffect(() => {
    const sync = () => setRenderedTheme(getRenderedTheme())
    const unsub = subscribeThemeSync(sync)
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', sync)
    return () => {
      unsub()
      mq.removeEventListener('change', sync)
    }
  }, [])

  const handleToggleTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = toggleThemeWithTransition(e)
    setRenderedTheme(next)
  }

  return (
    <header className="h-13 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 lg:px-4 flex items-center justify-between gap-3">
      {/* Left: Mobile Menu + Brand + Nav Tabs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          aria-label={t('Abrir índice del curso')}
        >
          <Menu className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenTrailer}
          title="Ver tráiler de System Design Lab"
          aria-label="System Design — ver tráiler de presentación"
          className="flex items-center gap-2 shrink-0 cursor-pointer group"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            className="shrink-0"
            aria-hidden="true"
          >
            <rect x="9" y="2" width="6" height="6" rx="1.5" fill="var(--amber)" />
            <rect x="2" y="15" width="6" height="6" rx="1.5" fill="var(--olive)" />
            <rect x="16" y="15" width="6" height="6" rx="1.5" fill="var(--lavender)" />
            <path
              d="M12 8V12M12 12H5V15M12 12H19V15"
              stroke="var(--text-secondary)"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <span className="font-mono-tech font-bold text-sm tracking-tight text-[var(--text-primary)]">
            System{' '}
            <span className="px-1.5 py-0.5 rounded bg-[var(--amber-soft)] text-[var(--amber)] border border-[var(--amber-border)]">
              Design
            </span>
          </span>
        </button>

        <nav className="hidden lg:flex items-center gap-1 ml-3" aria-label={t('Secciones principales')}>
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon
            const isActive = activeView === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectView(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--olive-soft)] text-[var(--olive)] border border-[var(--olive-border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t(tab.label)}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Right: Search Ctrl+K + Language + Theme Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-xs text-[var(--text-secondary)] cursor-pointer transition-colors"
          aria-label={t('Buscar lecciones y conceptos')}
        >
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span className="hidden sm:inline">{t('Buscar lecciones y conceptos…')}</span>
          <kbd className="hidden sm:inline-block font-mono-tech text-[10px] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
            Ctrl K
          </kbd>
        </button>

        <div
          role="group"
          aria-label={t('Idioma')}
          title={t('Idioma')}
          className="flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5"
        >
          <Languages className="w-3.5 h-3.5 mx-1 text-[var(--text-muted)] hidden sm:block" aria-hidden="true" />
          {LOCALES.map((option) => {
            const isActive = option.id === locale
            return (
              <button
                key={option.id}
                type="button"
                lang={option.id}
                onClick={() => setLocale(option.id)}
                aria-pressed={isActive}
                aria-label={option.name}
                title={option.name}
                className={`px-1.5 py-1 rounded-md font-mono-tech text-[10.5px] font-bold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--olive-soft)] text-[var(--olive)] border border-[var(--olive-border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {option.label}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={handleToggleTheme}
          className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
          aria-label={renderedTheme === 'dark' ? t('Cambiar a tema claro') : t('Cambiar a tema oscuro')}
          title={renderedTheme === 'dark' ? t('Cambiar a tema claro') : t('Cambiar a tema oscuro')}
        >
          {renderedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  )
}
