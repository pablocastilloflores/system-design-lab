import { BookOpen, FlaskConical, Map, Sparkles, Table2, X } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode, Suspense, lazy, useEffect, useRef, useState } from 'react'
import { CommandPalette } from './components/CommandPalette'
import { CourseSidebar } from './components/CourseSidebar'
import { TopBar } from './components/TopBar'
import { getLessonById } from './data/curriculum'
import { msg, tNow, useLocale, useT } from './i18n'
import { type AppView, useAppStore } from './store/useAppStore'
import { buildHashRoute, parseHashRoute } from './utils/hashRouter'

const CHUNK_RELOAD_KEY = 'sdlab-chunk-reload-ts'

// Auto-recover when a new Vercel deploy invalidates old lazy-chunk hashes in an already-open tab
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', () => {
    try {
      const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? '0')
      if (Date.now() - last > 15_000) {
        sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()))
        window.location.reload()
      }
    } catch {
      window.location.reload()
    }
  })
}

class ViewErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || tNow('Error inesperado al cargar esta vista.') }
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    // If a lazy chunk failed after a fresh deploy, recover automatically once
    if (/dynamically imported module|Loading chunk|Failed to fetch/i.test(error?.message ?? '')) {
      try {
        const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? '0')
        if (Date.now() - last > 15_000) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()))
          window.location.reload()
        }
      } catch {
        window.location.reload()
      }
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-md rounded-xl border border-[var(--coral-border)] bg-[var(--bg-surface)] p-5 space-y-3 text-center shadow-sm">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              {tNow('Nueva versión desplegada o error al cargar la vista')}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {tNow(
                'Si dejaste la pestaña abierta durante un despliegue nuevo en Vercel, recarga para obtener los archivos actualizados.',
              )}
            </p>
            <p className="rounded bg-[var(--bg-stage)] px-2.5 py-1.5 font-mono-tech text-[11px] text-[var(--coral)] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center rounded-lg border border-[var(--olive-border)] bg-[var(--olive)] px-4 py-2 text-xs font-mono-tech font-bold text-[#fcf9f2] hover:brightness-105 cursor-pointer"
            >
              {tNow('Recargar aplicación')}
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

const PresentationView = lazy(() =>
  import('./components/PresentationView').then((m) => ({ default: m.PresentationView })),
)
const RoadmapView = lazy(() =>
  import('./components/RoadmapView').then((m) => ({ default: m.RoadmapView })),
)
const LessonWorkspace = lazy(() =>
  import('./components/LessonWorkspace').then((m) => ({ default: m.LessonWorkspace })),
)
const PracticeView = lazy(() =>
  import('./components/PracticeView').then((m) => ({ default: m.PracticeView })),
)
const DesignLabView = lazy(() =>
  import('./components/DesignLabView').then((m) => ({ default: m.DesignLabView })),
)
const ReferenceView = lazy(() =>
  import('./components/SecondaryViews').then((m) => ({ default: m.ReferenceView })),
)
const TrailerModal = lazy(() =>
  import('./components/TrailerModal').then((m) => ({ default: m.TrailerModal })),
)

const MOBILE_TABS: Array<{ id: AppView; label: string; icon: typeof Map }> = [
  { id: 'roadmap', label: msg('Mapa'), icon: Map },
  { id: 'learn', label: msg('Aprender'), icon: BookOpen },
  { id: 'practice', label: msg('Práctica'), icon: Sparkles },
  { id: 'lab', label: msg('Lab'), icon: FlaskConical },
  { id: 'cheatsheets', label: msg('Guías'), icon: Table2 },
]

export default function App() {
  const activeView = useAppStore((s) => s.activeView)
  const activeModuleId = useAppStore((s) => s.activeModuleId)
  const activeLessonId = useAppStore((s) => s.activeLessonId)
  const activeStepIndex = useAppStore((s) => s.activeStepIndex)
  const setView = useAppStore((s) => s.setView)
  const openModule = useAppStore((s) => s.openModule)
  const openLesson = useAppStore((s) => s.openLesson)

  const t = useT()
  const locale = useLocale()
  const [searchOpen, setSearchOpen] = useState(false)
  const [trailerOpen, setTrailerOpen] = useState(false)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const hydratedHashRef = useRef(false)

  // Idioma de la página (lectores de pantalla, traductor del navegador) y título de la pestaña
  useEffect(() => {
    document.documentElement.lang = locale
    document.title = t('System Design Lab · Arquitectura Interactiva')
  }, [locale, t])

  // Hydrate initial route from URL hash and listen for browser Back/Forward
  useEffect(() => {
    const syncFromHash = () => {
      const parsed = parseHashRoute(window.location.hash)
      if (!parsed) return
      if (parsed.view === 'learn' && parsed.moduleId) {
        openModule(parsed.moduleId)
      } else if (parsed.view === 'learn' && parsed.lessonId) {
        const lesson = getLessonById(parsed.lessonId)
        openLesson(lesson.id, parsed.stepIndex ?? 0, lesson.defaultSim)
      } else {
        setView(parsed.view)
      }
    }

    if (window.location.hash) {
      syncFromHash()
    }
    hydratedHashRef.current = true

    window.addEventListener('hashchange', syncFromHash)
    return () => window.removeEventListener('hashchange', syncFromHash)
  }, [openLesson, openModule, setView])

  // Reflect state changes cleanly into URL hash (#/leccion/paso o #/modulo/id) only after initial hydration
  useEffect(() => {
    if (!hydratedHashRef.current) return
    const targetHash = buildHashRoute(activeView, activeLessonId, activeStepIndex, activeModuleId)
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash)
    }
  }, [activeView, activeLessonId, activeStepIndex, activeModuleId])

  // Global Ctrl+K / Cmd+K shortcut for Command Palette + Escape closes mobile drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      } else if (e.key === 'Escape' && mobileDrawerOpen) {
        setMobileDrawerOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileDrawerOpen])

  const isPresentation = activeView === 'presentation'

  return (
    <div
      className={`flex min-h-[100dvh] flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] ${
        isPresentation
          ? ''
          : 'lg:[@media(min-height:640px)]:h-screen pb-16 lg:pb-0 lg:[@media(min-height:640px)]:overflow-hidden'
      }`}
    >
      <a href="#contenido-principal" className="skip-link">
        {t('Saltar al contenido principal')}
      </a>
      {!isPresentation && (
        <TopBar
          activeView={activeView}
          onSelectView={setView}
          onOpenTrailer={() => setTrailerOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenMobileMenu={() => setMobileDrawerOpen(true)}
        />
      )}

      {/* Mobile / Compact Slide-Over Course Drawer */}
      {mobileDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('Índice del curso')}
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 flex h-full flex-col bg-[var(--bg-surface)] border-r border-[var(--border-strong)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2.5">
              <div className="flex flex-wrap gap-1">
                {MOBILE_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setView(tab.id)
                      setMobileDrawerOpen(false)
                    }}
                    className={`rounded px-2 py-1 text-[11px] font-mono-tech cursor-pointer ${
                      activeView === tab.id
                        ? 'bg-[var(--olive-soft)] text-[var(--olive)] font-semibold'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {t(tab.label)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label={t('Cerrar menú')}
                className="p-1 text-[var(--text-secondary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <CourseSidebar onSelectLesson={() => setMobileDrawerOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {/* Main Active View (code-split per route with perceived-latency skeleton + chunk-error recovery) */}
      <div id="contenido-principal" className="flex flex-1 min-h-0 flex-col">
        <ViewErrorBoundary key={`${activeView}-${activeModuleId ?? activeLessonId}`}>
          <Suspense
            fallback={
              <div
                className="flex flex-1 flex-col gap-4 p-6 max-w-6xl w-full mx-auto animate-pulse"
                aria-busy="true"
                aria-label={t('Cargando vista interactiva')}
              >
                <div className="h-7 w-64 rounded-lg bg-[var(--border-subtle)]" />
                <div className="h-4 w-96 max-w-full rounded bg-[var(--border-subtle)]/70" />
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 flex-1 min-h-[380px]">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)]" />
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
                </div>
              </div>
            }
          >
            {activeView === 'presentation' && <PresentationView />}
            {activeView === 'roadmap' && (
              <RoadmapView onOpenTrailer={() => setTrailerOpen(true)} />
            )}
            {activeView === 'learn' && <LessonWorkspace />}
            {activeView === 'cheatsheets' && <ReferenceView />}
            {activeView === 'practice' && <PracticeView />}
            {activeView === 'lab' && <DesignLabView />}
          </Suspense>
        </ViewErrorBoundary>
      </div>

      {/* Thumb-friendly Fixed Bottom Navigation Bar for Smartphones (< lg) */}
      {!isPresentation && (
        <nav
          aria-label={t('Navegación móvil')}
          className="mobile-bottom-nav fixed bottom-0 inset-x-0 z-40 lg:hidden border-t border-[var(--border-strong)] bg-[var(--bg-surface)]/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5">
            {MOBILE_TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = activeView === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-0.5 min-h-[54px] px-1 text-[10.5px] font-mono-tech transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[var(--olive)] font-semibold bg-[var(--olive-soft)]/60'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{t(tab.label)}</span>
                </button>
              )
            })}
          </div>
        </nav>
      )}

      {/* Native <dialog closedby="any"> Search Command Palette */}
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Cinema Trailer Modal: loaded strictly on demand (0 MB video transfer on page load) */}
      {trailerOpen && (
        <Suspense fallback={null}>
          <TrailerModal
            open={trailerOpen}
            onClose={() => setTrailerOpen(false)}
            onStartCourse={() => {
              setTrailerOpen(false)
              openModule('01-fundamentos')
            }}
          />
        </Suspense>
      )}
    </div>
  )
}
