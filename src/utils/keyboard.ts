export interface ShortcutTargetLike {
  tagName?: string
  isContentEditable?: boolean
  getAttribute?: (name: string) => string | null
  closest?: (selector: string) => unknown
}

/**
 * Prevents global lesson keyboard shortcuts (← →, R, Space) from hijacking
 * text inputs, Radix sliders, or focused buttons.
 */
export function shouldIgnoreLessonShortcut(
  target: ShortcutTargetLike | null,
  key: string,
): boolean {
  if (!target) return false

  if (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.isContentEditable ||
    target.getAttribute?.('role') === 'slider' ||
    Boolean(target.closest?.('[role="slider"]'))
  ) {
    return true
  }

  if (key === ' ' && target.tagName === 'BUTTON') {
    return true
  }

  return false
}
