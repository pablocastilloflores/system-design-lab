import { X } from 'lucide-react'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { CommandPalette } from './components/CommandPalette'
import { CourseSidebar } from './components/CourseSidebar'
import { TopBar } from './components/TopBar'
import { getLessonById } from './data/curriculum'
import { type AppView, useAppStore } from './store/useAppStore'
import { buildHashRoute, parseHashRoute } from './utils/hashRouter'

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
const CheatsheetsView = lazy(() =>
  import('./components/SecondaryViews').then((m) => ({ default: m.CheatsheetsView })),
)

const MOBILE_TABS: Array<{ id: AppView; label: string }> = [
  { id: 'roadmap', label: 'Mapa' },
  { id: 'learn', label: 'Aprender' },
  { id: 'practice', label: 'Práctica' },
  { id: 'lab', label: 'Laboratorio' },
  { id: 'cheatsheets', label: 'Chuletas' },
]

export default function App() {
  const activeView = useAppStore((s) => s.activeView)
  const activeLessonId = useAppStore((s) => s.activeLessonId)
  const activeStepIndex = useAppStore((s) => s.activeStepIndex)
  const setView = useAppStore((s) => s.setView)
  const openLesson = useAppStore((s) => s.openLesson)

  const [searchOpen, setSearchOpen] = useState(false)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const hydratedHashRef = useRef(false)

  // Hydrate initial route from URL hash and listen for browser Back/Forward
  useEffect(() => {
    const syncFromHash = () => {
      const parsed = parseHashRoute(window.location.hash)
      if (!parsed) return
      if (parsed.view === 'learn' && parsed.lessonId) {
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
  }, [openLesson, setView])

  // Reflect state changes cleanly into URL hash (#/leccion/paso) only after initial hydration
  useEffect(() => {
    if (!hydratedHashRef.current) return
    const targetHash = buildHashRoute(activeView, activeLessonId, activeStepIndex)
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash)
    }
  }, [activeView, activeLessonId, activeStepIndex])

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="flex min-h-screen lg:h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:overflow-hidden">
      <TopBar
        activeView={activeView}
        onSelectView={setView}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenMobileMenu={() => setMobileDrawerOpen(true)}
      />

      {/* Mobile / Compact Slide-Over Course Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 flex h-full flex-col bg-[var(--bg-surface)] border-r border-[var(--border-strong)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2.5">
              <div className="flex flex-wrap gap-1">
                {MOBILE_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setView(t.id)
                      setMobileDrawerOpen(false)
                    }}
                    className={`rounded px-2 py-1 text-[11px] font-mono-tech cursor-pointer ${
                      activeView === t.id
                        ? 'bg-[var(--olive-soft)] text-[var(--olive)] font-semibold'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Cerrar menú"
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

      {/* Main Active View (code-split per route with perceived-latency skeleton fallback) */}
      <Suspense
        fallback={
          <div
            className="flex flex-1 flex-col gap-4 p-6 max-w-6xl w-full mx-auto animate-pulse"
            aria-busy="true"
            aria-label="Cargando vista interactiva"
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
        {activeView === 'roadmap' && <RoadmapView />}
        {activeView === 'learn' && <LessonWorkspace />}
        {activeView === 'cheatsheets' && <CheatsheetsView />}
        {activeView === 'practice' && <PracticeView />}
        {activeView === 'lab' && <DesignLabView />}
      </Suspense>

      {/* Native <dialog closedby="any"> Search Command Palette */}
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}
