import { CheckCircle2, ChevronDown, ChevronRight, Folder, Lock, Star } from 'lucide-react'
import { useState } from 'react'
import { COURSE_LEVELS, COURSE_MODULES, LESSONS, getAvailableLessons } from '../data/curriculum'
import { useLessonLocalizer, useLocalizedCurriculum, useT } from '../i18n'
import { useAppStore } from '../store/useAppStore'

interface CourseSidebarProps {
  onSelectLesson?: () => void
}

const FOLDER_TONE: Record<string, string> = {
  amber: 'text-[var(--amber)]',
  blue: 'text-[var(--blue)]',
  olive: 'text-[var(--olive)]',
  lavender: 'text-[var(--lavender)]',
  coral: 'text-[var(--coral)]',
  neutral: 'text-[var(--text-secondary)]',
}

export function CourseSidebar({ onSelectLesson }: CourseSidebarProps) {
  const activeModuleId = useAppStore((s) => s.activeModuleId)
  const activeLessonId = useAppStore((s) => s.activeLessonId)
  const completedLessons = useAppStore((s) => s.completedLessons)
  const favoriteLessonIds = useAppStore((s) => s.favoriteLessonIds)
  const openModule = useAppStore((s) => s.openModule)
  const openLesson = useAppStore((s) => s.openLesson)
  const t = useT()
  const localize = useLessonLocalizer()
  const curriculum = useLocalizedCurriculum()

  const favoriteLessons = favoriteLessonIds
    .map((id) => LESSONS.find((l) => l.id === id && l.available))
    .filter((l): l is NonNullable<typeof l> => !!l)

  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({
    '01-fundamentos': true,
    '02-comunicacion': true,
  })

  const availableCount = getAvailableLessons().length
  const completedAvailableCount = completedLessons.filter((id) =>
    LESSONS.some((l) => l.id === id && l.available),
  ).length
  const progressPct = availableCount > 0 ? Math.round((completedAvailableCount / availableCount) * 100) : 0

  const toggleModuleOnly = (modId: string) => {
    setExpandedModules((prev) => ({
      ...prev,
      [modId]: !prev[modId],
    }))
  }

  const handleModuleTitleClick = (modId: string) => {
    const isAlreadyActive = activeModuleId === modId
    setExpandedModules((prev) => ({
      ...prev,
      [modId]: isAlreadyActive ? !prev[modId] : true,
    }))
    openModule(modId)
  }

  return (
    <aside
      aria-label={t('Árbol del curso')}
      className="flex h-full flex-col justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] w-[270px] shrink-0 overflow-hidden"
    >
      {/* Top Course Tree */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <div className="flex items-center justify-between px-1">
          <span className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
            {t('Curso')}
          </span>
          <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
            {t('{active} activas · {total} total', { active: availableCount, total: LESSONS.length })}
          </span>
        </div>

        {favoriteLessons.length > 0 && (
          <div className="space-y-1 rounded-lg border border-[var(--amber-border)] bg-[var(--amber-soft)]/50 p-2">
            <div className="flex items-center justify-between px-1 text-[10px] font-mono-tech uppercase tracking-wider font-semibold text-[var(--amber)]">
              <span className="inline-flex items-center gap-1">
                <Star className="h-3 w-3 fill-current" />
                {t('Favoritas')}
              </span>
              <span>{favoriteLessons.length}</span>
            </div>
            <div className="space-y-0.5">
              {favoriteLessons.map((fav) => {
                const isActive = !activeModuleId && fav.id === activeLessonId
                return (
                  <button
                    key={fav.id}
                    type="button"
                    onClick={() => {
                      openLesson(fav.id, undefined, fav.defaultSim)
                      onSelectLesson?.()
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-xs transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[var(--olive-soft)] text-[var(--olive)] border border-[var(--olive-border)] font-medium'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    <span className="truncate">{localize(fav).title}</span>
                    {completedLessons.includes(fav.id) && (
                      <CheckCircle2 className="h-3 w-3 shrink-0 text-[var(--olive)]" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {COURSE_LEVELS.map((level) => {
          const levelModules = COURSE_MODULES.filter((m) => m.levelId === level.id)
          return (
            <div key={level.id} className="space-y-1">
              <div className="px-1.5 pt-1 text-[10px] font-mono-tech uppercase tracking-wider text-[var(--text-muted)]">
                {curriculum.level(level).badge}
              </div>

              {levelModules.map((mod) => {
                const modLessons = LESSONS.filter((l) => l.moduleId === mod.id)
                const doneInMod = modLessons.filter((l) => completedLessons.includes(l.id)).length
                const isOpen = !!expandedModules[mod.id]
                const isModActive = activeModuleId === mod.id

                return (
                  <div key={mod.id} className="space-y-0.5">
                    <div
                      className={`flex w-full items-center gap-0.5 rounded-lg px-1 py-0.5 transition-colors ${
                        isModActive
                          ? 'bg-[var(--olive-soft)] border border-[var(--olive-border)] text-[var(--olive)] font-semibold'
                          : 'hover:bg-[var(--bg-elevated)] border border-transparent'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleModuleOnly(mod.id)}
                        aria-expanded={isOpen}
                        aria-label={isOpen ? `Replegar ${mod.title}` : `Desplegar ${mod.title}`}
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModuleTitleClick(mod.id)}
                        aria-current={isModActive ? 'page' : undefined}
                        className="flex flex-1 min-w-0 items-center justify-between py-1 pr-1.5 text-left text-xs cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <Folder className={`h-3.5 w-3.5 shrink-0 ${FOLDER_TONE[mod.color]}`} />
                          <span className="truncate font-medium text-[var(--text-primary)]">
                            {mod.number}. {curriculum.module(mod).title}
                          </span>
                        </span>
                        <span className="font-mono-tech text-[10px] text-[var(--text-muted)] ml-1 shrink-0">
                          {doneInMod}/{modLessons.length}
                        </span>
                      </button>
                    </div>

                    {isOpen && (
                      <div className="ml-4 border-l border-[var(--border-subtle)] pl-2 space-y-0.5 py-0.5">
                        {modLessons.map((lesson) => {
                          const isActive = !activeModuleId && lesson.id === activeLessonId
                          const isDone = completedLessons.includes(lesson.id)

                          return (
                            <button
                              key={lesson.id}
                              type="button"
                              disabled={!lesson.available}
                              onClick={() => {
                                if (!lesson.available) return
                                openLesson(lesson.id, undefined, lesson.defaultSim)
                                onSelectLesson?.()
                              }}
                              className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                                !lesson.available
                                  ? 'opacity-50 cursor-not-allowed text-[var(--text-muted)]'
                                  : isActive
                                    ? 'bg-[var(--olive-soft)] text-[var(--olive)] border border-[var(--olive-border)] font-medium cursor-pointer'
                                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer'
                              }`}
                            >
                              <span className="truncate">{localize(lesson).title}</span>
                              {!lesson.available ? (
                                <Lock className="h-3 w-3 shrink-0" />
                              ) : isDone ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--olive)]" />
                              ) : null}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>

      {/* Bottom Progress Panel (matches designed-to-scale) */}
      <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-stage)]/60 p-3 space-y-2">
        <div className="flex items-center justify-between text-[11px] font-mono-tech">
          <span className="uppercase tracking-wider text-[var(--text-secondary)]">{t('Progreso del curso')}</span>
          <span className="font-semibold text-[var(--olive)]">
            {completedAvailableCount} / {availableCount} ({progressPct}%)
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
          <div
            className="h-full rounded-full bg-[var(--olive)] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </aside>
  )
}
