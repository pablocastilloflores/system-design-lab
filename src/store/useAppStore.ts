import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_SIM_PARAMS, type SimParams } from '../engine/simulator'

export type AppView = 'presentation' | 'roadmap' | 'learn' | 'practice' | 'lab' | 'cheatsheets'

interface AppState {
  activeView: AppView
  activeModuleId: string | null
  activeLessonId: string
  activeStepIndex: number
  completedSteps: Record<string, number[]>
  completedLessons: string[]
  favoriteLessonIds: string[]
  lastStepByLesson: Record<string, number>
  recentLessonIds: string[]
  isPlaying: boolean
  replayCounter: number
  showWhatIf: boolean
  focusMode: boolean
  semesterFocusOnly: boolean
  simParams: SimParams
  /** Reto o auditoría a abrir al entrar a Práctica desde una lección. */
  practiceFocusId: string | null

  setView: (view: AppView) => void
  openModule: (moduleId: string) => void
  openPractice: (challengeOrAuditId: string) => void
  clearPracticeFocus: () => void
  openLesson: (lessonId: string, stepIndex?: number, defaultSim?: Partial<SimParams>) => void
  toggleFavoriteLesson: (lessonId: string) => void
  importProgress: (data: {
    completedLessons?: string[]
    completedSteps?: Record<string, number[]>
    favoriteLessonIds?: string[]
    lastStepByLesson?: Record<string, number>
  }) => void
  setStepIndex: (stepIndex: number, totalSteps: number) => void
  togglePlay: () => void
  triggerReplay: () => void
  toggleWhatIf: () => void
  toggleFocusMode: () => void
  setSemesterFocusOnly: (value: boolean) => void
  updateSimParams: (patch: Partial<SimParams>) => void
  resetSimParams: (defaults?: Partial<SimParams>) => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      activeView: 'roadmap',
      activeModuleId: '01-fundamentos',
      activeLessonId: 'como-viaja-una-peticion',
      activeStepIndex: 0,
      completedSteps: {},
      completedLessons: [],
      favoriteLessonIds: [],
      lastStepByLesson: {},
      recentLessonIds: ['como-viaja-una-peticion'],
      isPlaying: true,
      replayCounter: 0,
      showWhatIf: false,
      focusMode: false,
      semesterFocusOnly: false,
      simParams: { ...DEFAULT_SIM_PARAMS },
      practiceFocusId: null,

      setView: (view) => set({ activeView: view }),
      openModule: (moduleId) => set({ activeView: 'learn', activeModuleId: moduleId }),
      openPractice: (id) => set({ activeView: 'practice', practiceFocusId: id }),
      clearPracticeFocus: () => set({ practiceFocusId: null }),

      openLesson: (lessonId, stepIndex, defaultSim) => {
        const state = get()
        const resolvedStep = stepIndex ?? state.lastStepByLesson[lessonId] ?? 0
        const existingSteps = state.completedSteps[lessonId] ?? []
        const updatedSteps = existingSteps.includes(resolvedStep)
          ? existingSteps
          : [...existingSteps, resolvedStep]

        const recent = [lessonId, ...state.recentLessonIds.filter((id) => id !== lessonId)].slice(
          0,
          6,
        )

        set({
          activeView: 'learn',
          activeModuleId: null,
          activeLessonId: lessonId,
          activeStepIndex: resolvedStep,
          isPlaying: true,
          replayCounter: state.replayCounter + 1,
          recentLessonIds: recent,
          lastStepByLesson: {
            ...state.lastStepByLesson,
            [lessonId]: resolvedStep,
          },
          completedSteps: {
            ...state.completedSteps,
            [lessonId]: updatedSteps,
          },
          simParams: {
            ...DEFAULT_SIM_PARAMS,
            ...defaultSim,
          },
        })
      },

      toggleFavoriteLesson: (lessonId) =>
        set((s) => ({
          favoriteLessonIds: s.favoriteLessonIds.includes(lessonId)
            ? s.favoriteLessonIds.filter((id) => id !== lessonId)
            : [lessonId, ...s.favoriteLessonIds],
        })),

      importProgress: (data) =>
        set((s) => ({
          completedLessons: Array.isArray(data.completedLessons)
            ? data.completedLessons.filter((x): x is string => typeof x === 'string')
            : s.completedLessons,
          completedSteps:
            data.completedSteps && typeof data.completedSteps === 'object'
              ? data.completedSteps
              : s.completedSteps,
          favoriteLessonIds: Array.isArray(data.favoriteLessonIds)
            ? data.favoriteLessonIds.filter((x): x is string => typeof x === 'string')
            : s.favoriteLessonIds,
          lastStepByLesson:
            data.lastStepByLesson && typeof data.lastStepByLesson === 'object'
              ? data.lastStepByLesson
              : s.lastStepByLesson,
        })),

      setStepIndex: (stepIndex, totalSteps) => {
        const state = get()
        const clamped = Math.max(0, Math.min(totalSteps - 1, stepIndex))
        const lessonId = state.activeLessonId
        const prev = state.completedSteps[lessonId] ?? []
        const nextVisited = prev.includes(clamped) ? prev : [...prev, clamped]
        const finished = clamped === totalSteps - 1
        const nextCompletedLessons =
          finished && !state.completedLessons.includes(lessonId)
            ? [...state.completedLessons, lessonId]
            : state.completedLessons

        set({
          activeStepIndex: clamped,
          replayCounter: state.replayCounter + 1,
          lastStepByLesson: {
            ...state.lastStepByLesson,
            [lessonId]: clamped,
          },
          completedSteps: {
            ...state.completedSteps,
            [lessonId]: nextVisited,
          },
          completedLessons: nextCompletedLessons,
        })
      },

      togglePlay: () => set((s) => ({ isPlaying: !s.isPlaying })),
      triggerReplay: () => set((s) => ({ replayCounter: s.replayCounter + 1, isPlaying: true })),
      toggleWhatIf: () => set((s) => ({ showWhatIf: !s.showWhatIf })),
      toggleFocusMode: () => set((s) => ({ focusMode: !s.focusMode })),
      setSemesterFocusOnly: (value) => set({ semesterFocusOnly: value }),
      updateSimParams: (patch) => set((s) => ({ simParams: { ...s.simParams, ...patch } })),
      resetSimParams: (defaults) =>
        set({
          simParams: {
            ...DEFAULT_SIM_PARAMS,
            ...defaults,
          },
        }),
    }),
    {
      name: 'system-design-lab-state-v1',
      partialize: (state) => ({
        activeLessonId: state.activeLessonId,
        completedSteps: state.completedSteps,
        completedLessons: state.completedLessons,
        favoriteLessonIds: state.favoriteLessonIds,
        lastStepByLesson: state.lastStepByLesson,
        recentLessonIds: state.recentLessonIds,
        focusMode: state.focusMode,
        semesterFocusOnly: state.semesterFocusOnly,
      }),
    },
  ),
)
