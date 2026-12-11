import { Play, RotateCcw, Sparkles, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

interface TrailerModalProps {
  open: boolean
  onClose: () => void
  onStartCourse: () => void
}

const CHAPTERS = [
  { label: '0:00 · El clic (180 ms)', time: 0 },
  { label: '0:10 · Tormenta 3D', time: 10 },
  { label: '0:20 · Código IA', time: 20 },
  { label: '0:30 · Rescate y Cierre', time: 30 },
] as const

export function TrailerModal({ open, onClose, onStartCourse }: TrailerModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [needsSoundClick, setNeedsSoundClick] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [hasEnded, setHasEnded] = useState(false)
  const [activeChapter, setActiveChapter] = useState(0)

  useEffect(() => {
    const dialog = dialogRef.current
    const video = videoRef.current
    if (!dialog) return

    if (open) {
      if (!dialog.open) {
        dialog.showModal()
      }
      if (video) {
        video.currentTime = 0
        video.muted = false
        video
          .play()
          .then(() => {
            setNeedsSoundClick(false)
            setIsMuted(false)
            setHasEnded(false)
          })
          .catch(() => {
            // Browser blocked unmuted autoplay on initial load without prior click
            setNeedsSoundClick(true)
            setHasEnded(false)
          })
      }
    } else {
      if (video) {
        video.pause()
      }
      if (dialog.open) {
        dialog.close()
      }
    }
  }, [open])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const handleClose = () => {
      videoRef.current?.pause()
      onClose()
    }
    dialog.addEventListener('close', handleClose)

    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target !== dialog) return
      const rect = dialog.getBoundingClientRect()
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width
      if (!inside) {
        dialog.close()
      }
    }

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('click', handleBackdropClick)
    }

    return () => {
      dialog.removeEventListener('close', handleClose)
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        dialog.removeEventListener('click', handleBackdropClick)
      }
    }
  }, [onClose])

  const handlePlayWithSound = () => {
    const video = videoRef.current
    if (!video) return
    video.muted = false
    if (hasEnded) {
      video.currentTime = 0
    }
    video
      .play()
      .then(() => {
        setNeedsSoundClick(false)
        setIsMuted(false)
        setHasEnded(false)
      })
      .catch(() => {
        setNeedsSoundClick(true)
      })
  }

  const handleToggleMute = () => {
    const video = videoRef.current
    if (!video) return
    const nextMuted = !video.muted
    video.muted = nextMuted
    setIsMuted(nextMuted)
  }

  const handleReplay = () => {
    const video = videoRef.current
    if (!video) return
    video.currentTime = 0
    video.muted = false
    video
      .play()
      .then(() => {
        setNeedsSoundClick(false)
        setIsMuted(false)
        setHasEnded(false)
        setActiveChapter(0)
      })
      .catch(() => {
        setNeedsSoundClick(true)
      })
  }

  const handleJumpChapter = (idx: number, time: number) => {
    const video = videoRef.current
    if (!video) return
    video.currentTime = time
    video.muted = false
    video
      .play()
      .then(() => {
        setNeedsSoundClick(false)
        setIsMuted(false)
        setHasEnded(false)
        setActiveChapter(idx)
      })
      .catch(() => {
        setNeedsSoundClick(true)
      })
  }

  const handleTimeUpdate = () => {
    const t = videoRef.current?.currentTime ?? 0
    let idx = 0
    for (let i = CHAPTERS.length - 1; i >= 0; i--) {
      if (t >= CHAPTERS[i].time) {
        idx = i
        break
      }
    }
    if (idx !== activeChapter) {
      setActiveChapter(idx)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="trailer-modal-title"
      className="m-auto w-[min(96vw,980px)] max-h-[94dvh] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-0 text-[var(--text-primary)] shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-xs overflow-hidden"
    >
      <div className="flex flex-col max-h-[94dvh] trailer-modal-shell">
        {/* Header */}
        <div className="trailer-modal-header flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-stage)] px-4 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--olive-border)] bg-[var(--olive-soft)] px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase text-[var(--olive)] shrink-0">
              <Sparkles className="h-3 w-3" />
              Tráiler · 0:46
            </span>
            <h2
              id="trailer-modal-title"
              className="font-display text-sm font-bold text-[var(--text-primary)] truncate"
            >
              System Design Lab — Cómo respira la arquitectura real
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Activar sonido' : 'Silenciar'}
              title={isMuted ? 'Activar sonido' : 'Silenciar'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleReplay}
              aria-label="Reiniciar tráiler"
              title="Reiniciar tráiler"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Cerrar tráiler"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 16:9 Cinema Viewport (shrinks cleanly in landscape mobile so nothing gets clipped) */}
        <div className="trailer-video-stage relative flex-1 min-h-0 aspect-video w-full bg-[#12100d] overflow-hidden">
          <video
            ref={videoRef}
            poster="/media/poster.webp"
            playsInline
            controls={!needsSoundClick}
            preload="none"
            onTimeUpdate={handleTimeUpdate}
            onEnded={() => setHasEnded(true)}
            onPlay={() => {
              setNeedsSoundClick(false)
              setHasEnded(false)
            }}
            className="h-full w-full object-contain"
          >
            {open && (
              <>
                <source src="/media/trailer.webm" type="video/webm" />
                <source src="/media/trailer.mp4" type="video/mp4" />
              </>
            )}
          </video>

          {/* Clean 1-click sound-unlock overlay if browser blocked unmuted autoplay on page load */}
          {needsSoundClick && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/55 backdrop-blur-[2px] p-6 text-center">
              <button
                type="button"
                onClick={handlePlayWithSound}
                className="group inline-flex items-center gap-3 rounded-2xl border border-[var(--olive-border)] bg-[var(--olive)] px-6 py-3.5 text-sm sm:text-base font-display font-bold text-[#181613] shadow-2xl hover:brightness-110 transition-all cursor-pointer"
              >
                <Play className="h-5 w-5 fill-current transition-transform group-hover:scale-110" />
                Reproducir tráiler con sonido
              </button>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="font-mono-tech text-xs text-[#ece5d8]/85 hover:text-white underline underline-offset-4 cursor-pointer"
              >
                Saltar e ir directo al curso
              </button>
            </div>
          )}

          {/* Clean End-of-Video Action Overlay */}
          {hasEnded && !needsSoundClick && (
            <div className="absolute inset-x-0 bottom-14 flex flex-wrap items-center justify-center gap-2.5 px-4">
              <button
                type="button"
                onClick={onStartCourse}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--olive-border)] bg-[var(--olive)] px-5 py-2.5 text-sm font-semibold text-[#181613] shadow-xl hover:brightness-110 transition-all cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Empezar Módulo 1 ahora
              </button>
              <button
                type="button"
                onClick={handleReplay}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/70 px-4 py-2.5 text-xs font-mono-tech text-white hover:bg-black/85 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Ver de nuevo
              </button>
            </div>
          )}
        </div>

        {/* Chapters + Direct CTA Footer */}
        <div className="trailer-chapters-footer flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-stage)] px-4 py-2.5">
          <div className="trailer-chapters-list flex flex-wrap items-center gap-1.5">
            {CHAPTERS.map((ch, idx) => (
              <button
                key={ch.label}
                type="button"
                onClick={() => handleJumpChapter(idx, ch.time)}
                className={`rounded-md px-2.5 py-1 font-mono-tech text-[11px] transition-colors cursor-pointer ${
                  activeChapter === idx
                    ? 'border border-[var(--olive-border)] bg-[var(--olive-soft)] text-[var(--olive)] font-semibold'
                    : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onStartCourse}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--olive-border)] bg-[var(--olive)] px-3.5 py-1.5 text-xs font-semibold text-[#181613] hover:brightness-110 transition-all cursor-pointer shrink-0"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Entrar al curso
          </button>
        </div>
      </div>
    </dialog>
  )
}
