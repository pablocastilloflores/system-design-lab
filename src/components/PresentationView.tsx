import { ArrowRight, Compass, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAppStore } from '../store/useAppStore'

interface SceneSpec {
  id: string
  bg: string
  bgAlt: string
  midSprite?: {
    src: string
    className: string
    speedX: number
    speedY: number
    pointerMul: number
  }
  nearSprite?: {
    src: string
    className: string
    speedX: number
    speedY: number
    pointerMul: number
  }
  headline: string
  body: string
  align: 'cover' | 'left' | 'right' | 'finale'
}

const SCENES: SceneSpec[] = [
  {
    id: 'cover',
    bg: '/assets/dioramas/01-fundamentos.webp',
    bgAlt: 'Maqueta 3D de Fundamentos: cliente, gateway, servidor y base de datos',
    midSprite: {
      src: '/assets/sprites/client-normal.webp',
      className: 'bottom-[4%] left-[2%] w-[26vw] max-w-[300px] min-w-[140px]',
      speedX: -36,
      speedY: -22,
      pointerMul: 14,
    },
    nearSprite: {
      src: '/assets/sprites/api-normal.webp',
      className: 'bottom-[2%] right-[3%] w-[30vw] max-w-[360px] min-w-[160px]',
      speedX: 52,
      speedY: -40,
      pointerMul: -24,
    },
    headline: 'SYSTEM DESIGN LAB',
    body: 'Aprende arquitectura de sistemas viendo cada paquete, cuello de botella y decisión en vivo.',
    align: 'cover',
  },
  {
    id: 'network',
    bg: '/assets/dioramas/02-comunicacion.webp',
    bgAlt: 'Maqueta 3D de Comunicación en Red: HTTP/3, QUIC, gRPC y WebSockets',
    midSprite: {
      src: '/assets/sprites/dns-normal.webp',
      className: 'bottom-[8%] right-[22%] w-[20vw] max-w-[230px] min-w-[110px]',
      speedX: -28,
      speedY: -18,
      pointerMul: 12,
    },
    nearSprite: {
      src: '/assets/sprites/cdn-normal.webp',
      className: 'bottom-[2%] right-[2%] w-[26vw] max-w-[310px] min-w-[140px]',
      speedX: 48,
      speedY: -34,
      pointerMul: -22,
    },
    headline: 'Cada salto de red decide la velocidad',
    body: 'Comprende DNS, TLS, REST, gRPC, WebSockets y HTTP/3 observando cómo viajan las peticiones en tiempo real.',
    align: 'left',
  },
  {
    id: 'scale',
    bg: '/assets/dioramas/04-almacenamiento.webp',
    bgAlt: 'Maqueta 3D de Almacenamiento: índices B-Tree, sharding, caché y replicación',
    midSprite: {
      src: '/assets/sprites/cache-normal.webp',
      className: 'bottom-[10%] left-[22%] w-[19vw] max-w-[220px] min-w-[105px]',
      speedX: 26,
      speedY: -18,
      pointerMul: 12,
    },
    nearSprite: {
      src: '/assets/sprites/db-normal.webp',
      className: 'bottom-[2%] left-[2%] w-[27vw] max-w-[320px] min-w-[145px]',
      speedX: -48,
      speedY: -36,
      pointerMul: -22,
    },
    headline: 'De un servidor a millones de consultas',
    body: 'Domina balanceo de carga, caché Redis, índices B-Tree frente a LSM, sharding y consenso distribuido.',
    align: 'right',
  },
  {
    id: 'resilience',
    bg: '/assets/dioramas/06-arquitectura.webp',
    bgAlt: 'Maqueta 3D de Arquitectura moderna: eventos, colas, RAG y agentes con MCP',
    midSprite: {
      src: '/assets/sprites/otel-normal.webp',
      className: 'bottom-[9%] right-[24%] w-[19vw] max-w-[220px] min-w-[105px]',
      speedX: -24,
      speedY: -20,
      pointerMul: 12,
    },
    nearSprite: {
      src: '/assets/sprites/llm-normal.webp',
      className: 'bottom-[2%] right-[3%] w-[26vw] max-w-[310px] min-w-[140px]',
      speedX: 46,
      speedY: -34,
      pointerMul: -22,
    },
    headline: 'Resiliencia real e inteligencia artificial',
    body: 'Aplica Circuit Breakers, Outbox, colas de eventos, OpenTelemetry, sistemas RAG y agentes con MCP.',
    align: 'left',
  },
  {
    id: 'finale',
    bg: '/assets/dioramas/09-sistemas-completos.webp',
    bgAlt: 'Maqueta panorámica completa de un sistema distribuido de extremo a extremo',
    midSprite: {
      src: '/assets/sprites/lb-normal.webp',
      className: 'bottom-[3%] left-[3%] w-[21vw] max-w-[240px] min-w-[115px]',
      speedX: -22,
      speedY: -16,
      pointerMul: 10,
    },
    nearSprite: {
      src: '/assets/sprites/auth-normal.webp',
      className: 'bottom-[3%] right-[3%] w-[21vw] max-w-[240px] min-w-[115px]',
      speedX: 26,
      speedY: -18,
      pointerMul: -14,
    },
    headline: '41 lecciones animadas y 12 retos en vivo',
    body: 'Gratis, interactivo y listo en tu navegador. Entra al mapa curricular o prueba el simulador ahora mismo.',
    align: 'finale',
  },
]

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

export function PresentationView() {
  const setView = useAppStore((s) => s.setView)
  const openModule = useAppStore((s) => s.openModule)

  const [progress, setProgress] = useState(0)
  const [pointer, setPointer] = useState({ x: 0, y: 0 })
  const [reducedMotion, setReducedMotion] = useState(false)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReducedMotion(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (reducedMotion) return
    const scroller = scrollRef.current
    if (!scroller) return

    let rafId = 0
    const onScroll = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(() => {
        rafId = 0
        const maxScroll = Math.max(1, scroller.scrollHeight - scroller.clientHeight)
        setProgress(clamp01(scroller.scrollTop / maxScroll))
      })
    }

    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      scroller.removeEventListener('scroll', onScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [reducedMotion])

  useEffect(() => {
    if (reducedMotion) return
    if (window.matchMedia('(pointer: coarse)').matches) return

    let rafId = 0
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2
      if (rafId) return
      rafId = window.requestAnimationFrame(() => {
        rafId = 0
        setPointer({ x: nx, y: ny })
      })
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [reducedMotion])

  const jumpToScene = (idx: number) => {
    const scroller = scrollRef.current
    if (!scroller) return
    const maxScroll = Math.max(1, scroller.scrollHeight - scroller.clientHeight)
    const targetP = idx / (SCENES.length - 1)
    scroller.scrollTo({ top: targetP * maxScroll, behavior: reducedMotion ? 'auto' : 'smooth' })
  }

  // Accessible static editorial layout when prefers-reduced-motion is enabled
  if (reducedMotion) {
    return (
      <div className="min-h-[100dvh] bg-[#efeae0] text-[#1e1b17] overflow-y-auto">
        <header className="sticky top-0 z-20 flex items-center justify-between px-5 py-3.5 bg-[#efeae0]/90 backdrop-blur-xs border-b border-[#d5ccbc]">
          <span className="font-mono-tech font-bold text-sm tracking-tight">System Design Lab</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setView('roadmap')}
              className="rounded-lg border border-[#3f5d38] bg-[#4f7246] px-3.5 py-1.5 text-xs font-semibold text-[#faf6ee] cursor-pointer"
            >
              Ir al Mapa
            </button>
            <button
              type="button"
              onClick={() => openModule('01-fundamentos')}
              className="rounded-lg border border-[#c5baa6] bg-[#faf6ee] px-3.5 py-1.5 text-xs font-semibold text-[#1e1b17] cursor-pointer"
            >
              Empezar Módulo 1
            </button>
          </div>
        </header>

        <div className="mx-auto max-w-5xl px-5 py-10 space-y-12">
          {SCENES.map((scene) => (
            <section
              key={scene.id}
              className="overflow-hidden rounded-2xl border border-[#d5ccbc] bg-[#faf6ee] shadow-sm"
            >
              <img src={scene.bg} alt={scene.bgAlt} className="w-full h-auto block" />
              <div className="p-6 space-y-2">
                <h2 className="font-display text-2xl font-bold text-[#1e1b17]">{scene.headline}</h2>
                <p className="text-sm text-[#4a4338] leading-relaxed">{scene.body}</p>
              </div>
            </section>
          ))}
        </div>
      </div>
    )
  }

  const showHeader = progress > 0.04
  const segmentSize = 1 / (SCENES.length - 1)
  const activeIdx = Math.min(SCENES.length - 1, Math.round(progress / segmentSize))

  return (
    <div
      ref={scrollRef}
      className="relative h-[100dvh] w-full overflow-y-auto overflow-x-hidden bg-[#efeae0] text-[#1e1b17]"
    >
      {/* Scroll-height spacer driving 5 scenes smoothly */}
      <div className="h-[520vh] w-full pointer-events-none" aria-hidden="true" />

      {/* Fixed Full-Viewport 2.5D Stage (zero sticky clip issues) */}
      <div className="fixed inset-0 overflow-hidden select-none">
        {/* Corner Header: hidden at p = 0 so the monumental Z-sandwiched cover lands clean */}
        <header
          className={`fixed top-0 inset-x-0 z-40 flex items-center justify-between px-5 sm:px-8 pt-5 transition-opacity duration-300 ${
            showHeader ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          aria-hidden={!showHeader}
        >
          <button
            type="button"
            tabIndex={showHeader ? 0 : -1}
            onClick={() => jumpToScene(0)}
            className="font-mono-tech text-sm font-bold tracking-tight text-[#1e1b17] bg-[#faf6ee]/80 backdrop-blur-xs border border-[#d5ccbc] rounded-lg px-3 py-1.5 cursor-pointer hover:border-[#4f7246]"
          >
            System Design Lab
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              tabIndex={showHeader ? 0 : -1}
              onClick={() => setView('roadmap')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#3f5d38] bg-[#4f7246] px-3.5 py-1.5 text-xs font-semibold text-[#faf6ee] shadow-xs hover:brightness-110 cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5" />
              Ir al Mapa
            </button>
            <button
              type="button"
              tabIndex={showHeader ? 0 : -1}
              onClick={() => setView('practice')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#c5baa6] bg-[#faf6ee]/90 backdrop-blur-xs px-3.5 py-1.5 text-xs font-semibold text-[#1e1b17] shadow-xs hover:border-[#4f7246] cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current text-[#4f7246]" />
              Simulador 3D
            </button>
          </div>
        </header>

        {/* Subtle Skip/Direct Entry on frame 1 (bottom-center discrete action, accessible via Tab) */}
        {!showHeader && (
          <div className="fixed bottom-6 right-6 z-40">
            <button
              type="button"
              onClick={() => setView('roadmap')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3f5d38] bg-[#4f7246] px-4 py-2 text-xs font-semibold text-[#faf6ee] shadow-md hover:brightness-110 cursor-pointer"
            >
              Entrar al Mapa
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* 5 Multi-Plane 2.5D Scenes */}
        {SCENES.map((scene, idx) => {
          const center = idx * segmentSize
          const local = (progress - center) / segmentSize // -1 (entering) -> 0 (center) -> +1 (leaving)

          // One-way wipe window: scene enters cleanly via vertical clip-path from bottom
          const enterT = idx === 0 ? 1 : clamp01((progress - (center - segmentSize * 0.55)) / (segmentSize * 0.45))
          const isVisible = idx === 0 ? progress < segmentSize * 1.15 : enterT > 0 && local < 1.15

          if (!isVisible) return null

          const clipInsetTop = idx === 0 ? 0 : Math.round((1 - enterT) * 100)
          const bgScale = 1.08 + clamp01(1 - Math.abs(local)) * 0.04
          const bgTx = -local * 24 + pointer.x * -6
          const bgTy = -local * 14 + pointer.y * -4

          const copyOpacity = clamp01(1 - Math.abs(local) * 1.45)
          const copyTy = -local * 44

          return (
            <section
              key={scene.id}
              aria-label={scene.headline}
              style={{
                zIndex: 10 + idx,
                clipPath: clipInsetTop > 0 ? `inset(${clipInsetTop}% 0 0 0)` : undefined,
              }}
              className="absolute inset-0 flex items-center justify-center bg-[#efeae0]"
            >
              {/* Layer 1: z-scene (full-bleed 16:9 Estilo B diorama with subtle overscan pan) */}
              <div
                className="absolute inset-0 will-change-transform"
                style={{
                  transform: `translate3d(${bgTx}px, ${bgTy}px, 0) scale(${bgScale})`,
                }}
              >
                <img
                  src={scene.bg}
                  alt={scene.bgAlt}
                  className="h-full w-full object-cover object-center"
                />
                {/* Soft natural parchment veil only where needed for high WCAG text contrast */}
                <div
                  aria-hidden="true"
                  className={
                    scene.align === 'cover'
                      ? 'absolute inset-0 bg-gradient-to-b from-[#faf6ee]/88 via-[#faf6ee]/35 to-transparent'
                      : scene.align === 'finale'
                        ? 'absolute inset-0 bg-gradient-to-b from-[#faf6ee]/92 via-[#faf6ee]/55 to-transparent'
                        : scene.align === 'left'
                          ? 'absolute inset-0 bg-gradient-to-r from-[#faf6ee]/92 via-[#faf6ee]/68 to-transparent'
                          : 'absolute inset-0 bg-gradient-to-l from-[#faf6ee]/92 via-[#faf6ee]/68 to-transparent'
                  }
                />
              </div>

              {/* Layer 2: z-mid (midground 3D maquette drifting at medium speed) */}
              {scene.midSprite && (
                <img
                  src={scene.midSprite.src}
                  alt=""
                  aria-hidden="true"
                  className={`pointer-events-none absolute z-10 mix-blend-multiply drop-shadow-xl will-change-transform ${scene.midSprite.className}`}
                  style={{
                    maskImage: 'radial-gradient(ellipse 68% 68% at 50% 50%, #000 58%, transparent 100%)',
                    WebkitMaskImage:
                      'radial-gradient(ellipse 68% 68% at 50% 50%, #000 58%, transparent 100%)',
                    transform: `translate3d(${local * scene.midSprite.speedX + pointer.x * scene.midSprite.pointerMul}px, ${local * scene.midSprite.speedY + pointer.y * (scene.midSprite.pointerMul * 0.5)}px, 0)`,
                  }}
                />
              )}

              {/* Layer 2.5: Z-Sandwiched Typography (sits BETWEEN z-mid and z-near!) */}
              <div
                className={`relative z-20 w-full max-w-6xl px-6 sm:px-10 will-change-transform ${
                  scene.align === 'cover'
                    ? 'self-start pt-[11dvh] text-center'
                    : scene.align === 'finale'
                      ? 'self-start pt-[13dvh] text-center'
                      : scene.align === 'left'
                        ? 'self-center text-left'
                        : 'self-center text-right flex flex-col items-end'
                }`}
                style={{
                  opacity: copyOpacity,
                  transform: `translate3d(0, ${copyTy}px, 0)`,
                }}
              >
                {scene.align === 'cover' ? (
                  <div className="space-y-4">
                    <h1
                      className="font-display font-bold tracking-tight text-[#1d1915] leading-[0.95]"
                      style={{ fontSize: 'clamp(2.8rem, min(9.5vw, 14dvh), 8.2rem)' }}
                    >
                      {scene.headline}
                    </h1>
                    <p className="mx-auto max-w-xl text-sm sm:text-lg text-[#383229] font-medium leading-relaxed">
                      {scene.body}
                    </p>
                  </div>
                ) : (
                  <div className="max-w-lg space-y-3">
                    <h2
                      className="font-display font-bold tracking-tight text-[#1d1915] leading-[1.08]"
                      style={{ fontSize: 'clamp(1.75rem, min(4.2vw, 6.2dvh), 3.4rem)' }}
                    >
                      {scene.headline}
                    </h2>
                    <p className="text-sm sm:text-base text-[#383229] leading-relaxed">
                      {scene.body}
                    </p>

                    {scene.align === 'finale' && (
                      <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
                        <button
                          type="button"
                          onClick={() => setView('roadmap')}
                          className="inline-flex items-center gap-2 rounded-xl border border-[#3f5d38] bg-[#4f7246] px-5 py-3 text-sm font-semibold text-[#faf6ee] shadow-md hover:brightness-110 transition-all cursor-pointer"
                        >
                          <Compass className="h-4 w-4" />
                          Explorar el Mapa (9 Módulos)
                        </button>
                        <button
                          type="button"
                          onClick={() => openModule('01-fundamentos')}
                          className="inline-flex items-center gap-2 rounded-xl border border-[#bfb49f] bg-[#faf6ee] px-5 py-3 text-sm font-semibold text-[#1e1b17] shadow-sm hover:border-[#4f7246] transition-all cursor-pointer"
                        >
                          <Play className="h-4 w-4 fill-current text-[#4f7246]" />
                          Empezar Módulo 1
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Layer 3: z-near (closest foreground 3D maquette overlapping edge at 2.5x speed!) */}
              {scene.nearSprite && (
                <img
                  src={scene.nearSprite.src}
                  alt=""
                  aria-hidden="true"
                  className={`pointer-events-none absolute z-30 mix-blend-multiply drop-shadow-2xl will-change-transform ${scene.nearSprite.className}`}
                  style={{
                    maskImage: 'radial-gradient(ellipse 68% 68% at 50% 50%, #000 58%, transparent 100%)',
                    WebkitMaskImage:
                      'radial-gradient(ellipse 68% 68% at 50% 50%, #000 58%, transparent 100%)',
                    transform: `translate3d(${local * scene.nearSprite.speedX + pointer.x * scene.nearSprite.pointerMul}px, ${local * scene.nearSprite.speedY + pointer.y * (scene.nearSprite.pointerMul * 0.5)}px, 0)`,
                  }}
                />
              )}
            </section>
          )
        })}

        {/* Minimal vertical progress rail on right edge (clickable scene dots) */}
        <nav
          aria-label="Escenas de presentación"
          className="fixed right-4 top-1/2 -translate-y-1/2 z-40 hidden sm:flex flex-col gap-2.5"
        >
          {SCENES.map((scene, idx) => (
            <button
              key={scene.id}
              type="button"
              onClick={() => jumpToScene(idx)}
              aria-label={`Ir a escena: ${scene.headline}`}
              aria-current={activeIdx === idx ? 'step' : undefined}
              className={`h-2.5 w-2.5 rounded-full border transition-all cursor-pointer ${
                activeIdx === idx
                  ? 'bg-[#4f7246] border-[#3f5d38] scale-125'
                  : 'bg-[#faf6ee]/80 border-[#a99e8b] hover:border-[#4f7246]'
              }`}
            />
          ))}
        </nav>
      </div>
    </div>
  )
}
