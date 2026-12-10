import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Scan,
  Sparkles,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  ChoreographyHop,
  DiagramEdge,
  DiagramNode,
  SemanticTone,
} from '../data/types'
import {
  type Point,
  type ResolvedEdgeLayout,
  type ViewBoxRect,
  evalPolylinePath,
  solveDiagramLayout,
} from '../engine/diagramLayout'
import type { SimResult } from '../engine/simulator'
import { useT } from '../i18n'

interface HudPill {
  label: string
  value: string
  tone?: SemanticTone
}

interface IsometricCanvasProps {
  stepKey: string
  nodes: DiagramNode[]
  edges: DiagramEdge[]
  sequence?: ChoreographyHop[]
  changedNodeIds?: string[]
  hudPills: HudPill[]
  diagramNote?: string
  isPlaying: boolean
  replayCounter: number
  onTogglePlay: () => void
  onReplay: () => void
  simResult?: SimResult
  showLiveMetrics?: boolean
  className?: string
  stageHeightClass?: string
}

interface ActivePacket {
  id: string
  edgeId: string
  type: DiagramEdge['type']
  progress: number
  x: number
  y: number
  trail: Point[]
}

interface ArrivalFx {
  id: string
  x: number
  y: number
  kind: 'ok' | 'fail'
}

const PACKET_STYLE: Record<
  DiagramEdge['type'],
  { fill: string; stroke: string; glow: string; shape: 'circle' | 'square' }
> = {
  request: { fill: '#ec9c55', stroke: '#2b2016', glow: 'rgba(236,156,85,0.42)', shape: 'circle' },
  response: { fill: '#79b859', stroke: '#1d3414', glow: 'rgba(121,184,89,0.44)', shape: 'circle' },
  event: { fill: '#f0b849', stroke: '#3a2909', glow: 'rgba(240,184,73,0.44)', shape: 'square' },
  error: { fill: '#e55a4f', stroke: '#541712', glow: 'rgba(229,90,79,0.48)', shape: 'square' },
}

const EDGE_ACCENT: Record<DiagramEdge['type'], string> = {
  request: 'var(--amber)',
  response: 'var(--olive)',
  event: 'var(--lavender)',
  error: 'var(--coral)',
}

const TONE_GRADIENT_KEY: Record<SemanticTone, string> = {
  olive: 'olive',
  amber: 'amber',
  lavender: 'lavender',
  blue: 'blue',
  coral: 'coral',
  neutral: 'slab',
}

const DEFAULT_INSPECTOR_ROLE: Record<DiagramNode['kind'], { role: string; analogy: string }> = {
  client: {
    role: 'Inicia peticiones (HTTP/gRPC/WS) hacia el sistema: puede ser un navegador web, app móvil, CLI, dispositivo IoT u otro servicio backend.',
    analogy: 'Es como el comensal o repartidor que hace un pedido al sistema.',
  },
  dns: {
    role: 'Traduce nombres legibles (api.app.com) a la dirección IP numérica del servidor.',
    analogy: 'La agenda telefónica de internet.',
  },
  lb: {
    role: 'Recibe todo el tráfico entrante y lo reparte de forma pareja entre los servidores API sanos.',
    analogy: 'Un recepcionista que asigna clientes a las cajas con menos fila.',
  },
  api: {
    role: 'Ejecuta la lógica de negocio, valida permisos y coordina consultas con caché y base de datos.',
    analogy: 'La cocina que prepara cada pedido siguiendo la receta.',
  },
  service: {
    role: 'Microservicio especializado en un dominio concreto (ej. Pagos, Pedidos o Usuarios).',
    analogy: 'Una estación especializada dentro de una cocina grande.',
  },
  cache: {
    role: 'Guarda respuestas frecuentes en memoria RAM para contestar en ~1–2 ms sin tocar disco.',
    analogy: 'Tener los platos más pedidos ya listos en la barra.',
  },
  db: {
    role: 'Almacena los datos permanentes en disco de forma confiable y estructurada.',
    analogy: 'La despensa y el libro oficial de registros del restaurante.',
  },
  pages: {
    role: 'Bloques físicos de 8 KB en disco donde la base de datos guarda las filas ordenadas.',
    analogy: 'Las páginas numeradas de un libro al que el índice B-Tree salta directamente.',
  },
  btree: {
    role: 'Árbol equilibrado de búsqueda que encuentra una fila en ~3 saltos en vez de leer toda la tabla.',
    analogy: 'El índice temático por niveles al final de un libro gigante.',
  },
  ring: {
    role: 'Anillo de Consistent Hashing con nodos virtuales: al sumar o quitar un shard solo se mueve ~1/N de las llaves.',
    analogy: 'Un reloj circular donde cada servidor atiende varios arcos; si llega uno nuevo, solo toma vecinos cercanos.',
  },
  storage: {
    role: 'Almacenamiento de objetos (S3/R2) para archivos grandes por clave, separado de los metadatos SQL.',
    analogy: 'Una bodega infinita de cajas etiquetadas fuera de la oficina principal.',
  },
  llm: {
    role: 'Motor de inferencia de modelos de lenguaje con cola acotada, límites por tokens y streaming SSE.',
    analogy: 'Un experto que cobra por páginas leídas y escritas; hay que darle solo la carpeta relevante.',
  },
  otel: {
    role: 'Telemetría OpenTelemetry (métricas RED/USE, trazas distribuidas con spans y logs estructurados).',
    analogy: 'El tablero del auto con velocímetro, temperatura del motor y GPS del recorrido.',
  },
  ws: {
    role: 'Mantiene túneles abiertos en ambos sentidos para empujar mensajes al instante.',
    analogy: 'Una llamada telefónica abierta en vez de enviar cartas.',
  },
  queue: {
    role: 'Recibe tareas en fila para procesarlas en segundo plano sin bloquear al usuario.',
    analogy: 'El riel de comandas en cocina para trabajos largos.',
  },
  cdn: {
    role: 'Copia imágenes y archivos estáticos cerca geográficamente de cada usuario.',
    analogy: 'Sucursales locales con copias de los productos más pedidos.',
  },
}

const SPEEDS = [0.5, 1, 1.5] as const

/** Detect whether a client node represents a crowd, a mobile app, or a single laptop */
function isCrowdClient(node: DiagramNode): boolean {
  if (node.kind !== 'client') return false
  return /usuarios|clientes|visitantes|tráfico|trafico|dau|compradores|10k|100|1,000/i.test(
    `${node.label} ${node.sublabel ?? ''}`,
  )
}

function isMobileClient(node: DiagramNode): boolean {
  if (node.kind !== 'client' || isCrowdClient(node)) return false
  return /móvil|movil|celular|3g|4g|ios|android/i.test(`${node.label} ${node.sublabel ?? ''}`)
}

function isBotClient(node: DiagramNode, isHot: boolean): boolean {
  if (/atacante|malicioso|bot abusiv/i.test(`${node.label} ${node.sublabel ?? ''}`)) return true
  if (node.kind !== 'client') return false
  return node.tone === 'coral' || isHot || /\bbot\b|abusiv/i.test(`${node.label} ${node.sublabel ?? ''}`)
}

function isAuthSecurityNode(node: DiagramNode): boolean {
  return /oidc|terminaci[oó]n tls|servicio auth|guardia rbac|waf|autorizaci[oó]n|secretos/i.test(
    `${node.label} ${node.sublabel ?? ''}`,
  )
}

/** Resolve Estilo B 3D tabletop maquette sprite for 100% of architecture nodes */
function getMaquetteSprite(
  node: DiagramNode,
  isHot: boolean,
  isDown: boolean,
): string | null {
  if (isBotClient(node, isHot)) return '/assets/sprites/bot-normal.webp'
  if (node.kind === 'client') {
    if (isCrowdClient(node)) return '/assets/sprites/crowd-normal.webp'
    if (isMobileClient(node)) return '/assets/sprites/mobile-normal.webp'
    return '/assets/sprites/client-normal.webp'
  }
  if (node.kind === 'btree') return '/assets/sprites/btree-normal.webp'
  if (node.kind === 'ring') return '/assets/sprites/ring-normal.webp'
  if (node.kind === 'pages') {
    if (/bloom/i.test(`${node.label} ${node.sublabel ?? ''}`)) return '/assets/sprites/bloom-normal.webp'
    return '/assets/sprites/pages-normal.webp'
  }
  if (isAuthSecurityNode(node) && (node.kind === 'api' || node.kind === 'service' || node.kind === 'lb')) {
    return '/assets/sprites/auth-normal.webp'
  }
  if (node.kind === 'dns') return '/assets/sprites/dns-normal.webp'
  if (node.kind === 'lb') return '/assets/sprites/lb-normal.webp'
  if (node.kind === 'cdn') return '/assets/sprites/cdn-normal.webp'
  if (node.kind === 'ws') return '/assets/sprites/ws-normal.webp'
  if (node.kind === 'api' || node.kind === 'service') {
    if (isDown) return '/assets/sprites/api-down.webp'
    if (isHot) return '/assets/sprites/api-hot.webp'
    return '/assets/sprites/api-normal.webp'
  }
  if (node.kind === 'cache') return '/assets/sprites/cache-normal.webp'
  if (node.kind === 'db') return '/assets/sprites/db-normal.webp'
  if (node.kind === 'queue') return '/assets/sprites/queue-normal.webp'
  if (node.kind === 'storage') return '/assets/sprites/storage-normal.webp'
  if (node.kind === 'otel') return '/assets/sprites/otel-normal.webp'
  if (node.kind === 'llm') return '/assets/sprites/llm-normal.webp'
  return null
}

type SpriteColorVariant = 'default' | 'blue' | 'green' | 'violet' | 'amber'

function resolveSpriteClass(variant: SpriteColorVariant): string {
  if (variant === 'blue') return 'iso-sprite-blue'
  if (variant === 'green') return 'iso-sprite-green'
  if (variant === 'violet') return 'iso-sprite-violet'
  if (variant === 'amber') return 'iso-sprite-amber'
  return 'iso-sprite-img'
}

/** Split prism label cleanly into 1 or 2 crisp lines to fit inside the rounded top face */
function splitBlockTitle(label: string): string[] {
  const clean = label.trim()
  if (clean.length <= 12 || !clean.includes(' ')) return [clean]
  const words = clean.split(' ')
  const mid = Math.ceil(clean.length / 2)
  let best = 1
  let bestDiff = Infinity
  let acc = 0
  for (let i = 0; i < words.length - 1; i++) {
    acc += words[i].length + (i > 0 ? 1 : 0)
    const d = Math.abs(acc - mid)
    if (d < bestDiff) {
      bestDiff = d
      best = i + 1
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')]
}

function NodeGlyph({ kind, yOffset = -27 }: { kind: DiagramNode['kind']; yOffset?: number }) {
  const props = {
    fill: 'none',
    stroke: 'var(--svg-ink)',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }

  const tf = `translate(-7.5 ${yOffset}) scale(0.62)`

  switch (kind) {
    case 'dns':
    case 'cdn':
      return (
        <g transform={tf} {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" />
        </g>
      )
    case 'lb':
      return (
        <g transform={tf} {...props}>
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="18" cy="6" r="2.5" />
          <circle cx="18" cy="18" r="2.5" />
          <path d="M8.5 11 15.5 7.2M8.5 13l7 3.8" />
        </g>
      )
    case 'cache':
      return (
        <g transform={tf} {...props}>
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </g>
      )
    case 'ws':
      return (
        <g transform={tf} {...props}>
          <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9M19.1 4.9c3.9 3.9 3.9 10.3 0 14.2" />
          <path d="M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7" />
          <circle cx="12" cy="12" r="1.5" fill="var(--svg-ink)" />
        </g>
      )
    case 'queue':
      return (
        <g transform={tf} {...props}>
          <rect x="3" y="6" width="5" height="12" rx="1.5" />
          <rect x="10" y="6" width="5" height="12" rx="1.5" />
          <rect x="17" y="6" width="4" height="12" rx="1.5" />
        </g>
      )
    case 'storage':
      return (
        <g transform={tf} {...props}>
          <path d="M4 7l8-4 8 4v10l-8 4-8-4z" />
          <path d="M4 7l8 4 8-4M12 11v10" />
        </g>
      )
    case 'llm':
      return (
        <g transform={tf} {...props}>
          <path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z" />
        </g>
      )
    case 'otel':
      return (
        <g transform={tf} {...props}>
          <polyline points="3 13 7 13 10 5 14 19 17 11 21 11" />
        </g>
      )
    default:
      return (
        <g transform={tf} {...props}>
          <rect x="3" y="4" width="18" height="6.5" rx="1.8" />
          <rect x="3" y="13.5" width="18" height="6.5" rx="1.8" />
          <circle cx="7" cy="7.25" r="0.9" fill="var(--svg-ink)" />
          <circle cx="7" cy="16.75" r="0.9" fill="var(--svg-ink)" />
        </g>
      )
  }
}

/** Tiny inline pill micro-icon (crowd users, db cylinder, bolt, shield, clock) */
function PillMicroIcon({
  kind,
}: {
  kind: 'users' | 'laptop' | 'phone' | 'db' | 'request' | 'response' | 'event' | 'error'
}) {
  const props = {
    fill: 'none',
    stroke: 'var(--svg-ink)',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }
  switch (kind) {
    case 'phone':
      return (
        <g transform="scale(0.5)" {...props}>
          <rect x="6" y="2" width="12" height="20" rx="2.5" />
          <line x1="11" y1="18" x2="13" y2="18" />
        </g>
      )
    case 'users':
      return (
        <g transform="scale(0.5)" {...props}>
          <circle cx="9" cy="7" r="3" />
          <path d="M3 19a6 6 0 0 1 12 0" />
          <circle cx="17" cy="8" r="2.2" />
          <path d="M16 19a4 4 0 0 1 5-3.5" />
        </g>
      )
    case 'laptop':
      return (
        <g transform="scale(0.5)" {...props}>
          <rect x="4" y="5" width="16" height="11" rx="2" />
          <path d="M2 19h20" />
        </g>
      )
    case 'db':
      return (
        <g transform="scale(0.5)" {...props}>
          <ellipse cx="12" cy="6" rx="7" ry="3" />
          <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
          <path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" />
        </g>
      )
    case 'response':
      return (
        <g transform="scale(0.5)" {...props}>
          <polyline points="5 12 10 17 19 7" />
        </g>
      )
    case 'error':
      return (
        <g transform="scale(0.5)" {...props}>
          <circle cx="12" cy="12" r="8" />
          <path d="M9 9l6 6M15 9l-6 6" />
        </g>
      )
    case 'event':
      return (
        <g transform="scale(0.5)" {...props}>
          <polygon points="13 2 4 14 12 14 11 22 20 10 12 10 13 2" />
        </g>
      )
    default:
      return (
        <g transform="scale(0.5)" {...props}>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </g>
      )
  }
}

/** Living Editorial 3D Isometric Entity (Crowd Platform, 3D Laptop, Glossy DB Cylinder, or In-Block Titled Prism) */
function IsometricEntity({
  node,
  isHot,
  isDown,
  isProcessing,
  isSelected,
  queueCount,
  liveCpuPct,
  clientScreenState,
  spriteVariant = 'default',
  onSelect,
}: {
  node: DiagramNode
  isHot: boolean
  isDown: boolean
  isProcessing: boolean
  isSelected: boolean
  queueCount: number
  liveCpuPct?: number
  clientScreenState: 'idle' | 'loading' | 'ok' | 'fail'
  spriteVariant?: SpriteColorVariant
  onSelect: () => void
}) {
  const effectiveTone: SemanticTone = isDown || isHot ? 'coral' : node.tone
  const gradKey = TONE_GRADIENT_KEY[effectiveTone]
  const isDimmed = node.status === 'dimmed' && !isSelected
  const opacity = isDimmed ? 0.58 : 1
  const crowd = isCrowdClient(node)
  const mobile = isMobileClient(node)
  const titleLines = splitBlockTitle(node.label)

  const cpuRatio =
    liveCpuPct !== undefined
      ? Math.max(0.12, Math.min(1, liveCpuPct / 100))
      : isProcessing
        ? 0.74
        : isHot
          ? 0.95
          : 0.28
  const cpuBarColor =
    cpuRatio >= 0.82 ? '#e55a4f' : cpuRatio >= 0.62 ? '#e6a84c' : '#65a846'

  return (
    <g
      transform={`translate(${node.x}, ${node.y})`}
      style={{
        opacity,
        cursor: 'pointer',
        transition: 'opacity 320ms ease',
      }}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      aria-label={`Inspeccionar ${node.label}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect()
        }
      }}
    >
      {/* Processing / Selection / Bottleneck floor halo */}
      {(isProcessing || isSelected || isHot) && (
        <ellipse
          cx="0"
          cy="15"
          rx="64"
          ry="34"
          fill="none"
          stroke={isHot || isDown ? 'var(--coral)' : isProcessing ? 'var(--olive)' : 'var(--blue)'}
          strokeWidth={isSelected ? '2.2' : '1.8'}
          strokeDasharray={isSelected ? undefined : '5 4'}
          className={isProcessing || isHot ? 'anim-node-halo' : undefined}
        />
      )}

      {(() => {
        const maquetteSprite = getMaquetteSprite(node, isHot, isDown)
        if (maquetteSprite) {
          const isBot = isBotClient(node, isHot)
          const spriteClass = isBot ? 'iso-sprite-img' : resolveSpriteClass(spriteVariant)
          const ledColor =
            isDown || isBot
              ? '#e55a4f'
              : isHot
                ? '#e88b3a'
                : spriteVariant === 'green'
                  ? '#79b859'
                  : spriteVariant === 'violet'
                    ? '#9c7bf2'
                    : spriteVariant === 'amber'
                      ? '#e88b3a'
                      : isProcessing
                        ? '#79b859'
                        : '#5a9be8'
          return (
            <g className={isProcessing && !isDown ? 'anim-maquette-active' : undefined}>
              {/* Solid inner core backing in Light Mode only (hidden in Dark Mode so no black hole appears) */}
              <ellipse
                cx="0"
                cy="-4"
                rx="34"
                ry="26"
                fill="var(--bg-stage)"
                className="iso-sprite-light-core"
              />

              {/* Subtle circular museum spotlight ring shown ONLY in Dark Mode (opacity: 0 in Light Mode) */}
              <circle
                cx="0"
                cy="-4"
                r="51"
                fill="#221e19"
                stroke="rgba(235, 224, 204, 0.24)"
                strokeWidth="1.2"
                className="iso-sprite-dark-pad"
              />

              <image
                href={maquetteSprite}
                x="-67"
                y="-68"
                width="134"
                height="128"
                preserveAspectRatio="xMidYMid meet"
                mask="url(#iso-sprite-feather)"
                className={spriteClass}
              />

              {/* Single crisp blinking telemetry LED (no duplicate dots) */}
              <g transform="translate(28, -36)">
                <circle
                  cx="0"
                  cy="0"
                  r="5.5"
                  fill={ledColor}
                  opacity="0.3"
                  filter="url(#blur-sm)"
                  className="anim-led"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="2.6"
                  fill={ledColor}
                  stroke="#fcf9f2"
                  strokeWidth="0.8"
                  className="anim-led"
                />
              </g>

              {/* Animated rising heat/steam wisps when node is overloaded (hot) */}
              {isHot && !isDown && (
                <g pointerEvents="none">
                  <path
                    d="M -8 -36 Q -12 -44 -6 -50 Q -2 -55 -7 -62"
                    fill="none"
                    stroke="var(--amber)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    opacity="0.75"
                    className="anim-steam-1"
                  />
                  <path
                    d="M 5 -34 Q 10 -43 4 -50 Q 0 -56 6 -63"
                    fill="none"
                    stroke="var(--coral)"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    opacity="0.7"
                    className="anim-steam-2"
                  />
                </g>
              )}

              {/* Subtle live CPU bar at base of maquette when What-If metrics are active */}
              {liveCpuPct !== undefined && !isDown && (
                <g transform="translate(-26, 36)">
                  <rect
                    x="0"
                    y="0"
                    width="52"
                    height="4.5"
                    rx="2.2"
                    fill="var(--bg-surface)"
                    stroke="var(--svg-ink)"
                    strokeWidth="0.8"
                  />
                  <rect
                    x="0.8"
                    y="0.8"
                    width={Math.max(3, Math.round((Math.min(100, liveCpuPct) / 100) * 50.4))}
                    height="2.9"
                    rx="1.4"
                    fill={liveCpuPct >= 82 ? 'var(--coral)' : liveCpuPct >= 62 ? 'var(--amber)' : 'var(--olive)'}
                  />
                </g>
              )}
            </g>
          )
        }
        return null
      })() ?? (node.kind === 'client' && crowd ? (
        /* ORIGINAL Multi-Device User Fleet Deck (strictly contained inside its isometric diamond!) */
        <g>
          {/* Soft drop shadow */}
          <path
            d="M -6 -25 Q 0 -28 6 -25 L 52 -2 Q 58 1 52 4 L 6 27 Q 0 30 -6 27 L -52 4 Q -58 1 -52 -2 Z"
            transform="translate(0 7)"
            fill="#000"
            opacity="var(--svg-shadow-opacity)"
            filter="url(#blur-lg)"
          />
          {/* Rounded slab side extrusion */}
          <path
            d="M -54 1 Q -54 4 -50 6 L -4 29 Q 0 31 4 29 L 50 6 Q 54 4 54 1 L 54 8 Q 54 11 50 13 L 4 36 Q 0 38 -4 36 L -50 13 Q -54 11 -54 8 Z"
            fill="url(#g-slab-side)"
            stroke="var(--svg-ink)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Rounded slab top */}
          <path
            d="M -4 -26 Q 0 -28 4 -26 L 50 -3 Q 56 0 50 3 L 4 26 Q 0 28 -4 26 L -50 3 Q -56 0 -50 -3 Z"
            fill="url(#g-slab-top)"
            stroke="var(--svg-ink)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Subtle inner circuit deck ring strictly inside top diamond */}
          <polygon
            points="0,-19 37,0 0,19 -37,0"
            fill="none"
            stroke="var(--amber)"
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          {/* Live concentric traffic signal pulse */}
          <ellipse
            cx="0"
            cy="-1"
            rx="16"
            ry="8"
            fill="var(--amber-soft)"
            stroke="var(--amber)"
            strokeWidth="1.1"
            className={isProcessing || isHot ? 'anim-node-halo' : undefined}
          />
          {/* 3 Original Mini Client Devices strictly contained INSIDE the slab: Mobile + Tablet + Desktop */}
          {/* Device 1 (Left): Smartphone */}
          <g transform="translate(-23, -1)">
            <rect
              x="-5.5"
              y="-10"
              width="11"
              height="18"
              rx="2.2"
              fill="url(#g-blue-top)"
              stroke="var(--svg-ink)"
              strokeWidth="1.25"
            />
            <rect x="-3.8" y="-7.5" width="7.6" height="11.5" rx="1" fill="#fbf8f4" />
            <circle cx="0" cy="6" r="0.9" fill="var(--svg-ink)" />
          </g>
          {/* Device 2 (Center-Top): Live Desktop Monitor */}
          <g transform="translate(0, -10)">
            <rect
              x="-12"
              y="-9"
              width="24"
              height="16"
              rx="2.4"
              fill="url(#g-amber-top)"
              stroke="var(--svg-ink)"
              strokeWidth="1.3"
            />
            <rect x="-9.5" y="-6.8" width="19" height="11.4" rx="1.1" fill="#fbf8f4" />
            <rect
              x="-7.5"
              y="-4.8"
              width="15"
              height="3.2"
              rx="0.7"
              fill={
                clientScreenState === 'ok'
                  ? '#68a64b'
                  : clientScreenState === 'fail'
                    ? '#e55a4f'
                    : '#ec9c55'
              }
            />
            <rect x="-7.5" y="0.2" width="10" height="1.8" rx="0.6" fill="#cfc3b2" />
            <path d="M -4 7 L 4 7 L 6 10.5 L -6 10.5 Z" fill="var(--svg-ink)" />
          </g>
          {/* Device 3 (Right): Tablet / Web Client */}
          <g transform="translate(22, 1)">
            <rect
              x="-7.5"
              y="-9"
              width="15"
              height="17"
              rx="2.2"
              fill="url(#g-olive-top)"
              stroke="var(--svg-ink)"
              strokeWidth="1.25"
            />
            <rect x="-5.5" y="-6.8" width="11" height="12" rx="1" fill="#fbf8f4" />
            <rect x="-3.8" y="-4.8" width="7.6" height="2.4" rx="0.6" fill="#79b859" />
            <rect x="-3.8" y="-1" width="5.5" height="1.6" rx="0.5" fill="#d5cab8" />
          </g>
          {/* Active user telemetry LEDs along the front deck edge */}
          <circle cx="-12" cy="14" r="2" fill="#79b859" className="anim-led" />
          <circle cx="0" cy="17" r="2" fill="#ec9c55" className="anim-led" />
          <circle cx="12" cy="14" r="2" fill="#6ca8f7" className="anim-led" />
        </g>
      ) : node.kind === 'client' && mobile ? (
        /* Dedicated 3D Isometric Smartphone on Pedestal Slab for App Móvil */
        <g>
          <polygon
            points="0,-24 50,1 0,26 -50,1"
            transform="translate(0 7)"
            fill="#000"
            opacity="var(--svg-shadow-opacity)"
            filter="url(#blur-lg)"
          />
          <path
            d="M -48 1 L 0 25 L 48 1 L 48 8 L 0 32 L -48 8 Z"
            fill="url(#g-slab-side)"
            stroke="var(--svg-ink)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <polygon
            points="0,-23 48,1 0,25 -48,1"
            fill="url(#g-slab-top)"
            stroke="var(--svg-ink)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Contact shadow */}
          <ellipse cx="0" cy="8" rx="16" ry="7" fill="#000" opacity="0.16" filter="url(#blur-sm)" />
          {/* Tilted 3D Smartphone Chassis */}
          <g transform="translate(0, -14)">
            {/* Phone thickness edge */}
            <rect
              x="-13"
              y="-22"
              width="29"
              height="44"
              rx="6"
              fill="#3d352d"
              stroke="var(--svg-ink)"
              strokeWidth="1.4"
            />
            {/* Front glass body */}
            <rect
              x="-15"
              y="-23"
              width="28"
              height="44"
              rx="5.5"
              fill="#26211c"
              stroke="var(--svg-ink)"
              strokeWidth="1.4"
            />
            {/* Bright mobile screen */}
            <rect x="-12.5" y="-19.5" width="23" height="36.5" rx="3" fill="#fbf8f4" />
            {/* Notch */}
            <rect x="-4.5" y="-19.5" width="7" height="2.4" rx="1.2" fill="#26211c" />
            {/* Live App Header reflecting real network state */}
            <rect
              x="-10.5"
              y="-14.5"
              width="19"
              height="9.5"
              rx="2"
              fill={
                clientScreenState === 'ok'
                  ? '#68a64b'
                  : clientScreenState === 'fail'
                    ? '#e55a4f'
                    : clientScreenState === 'loading'
                      ? '#ec9c55'
                      : 'url(#screen-grad)'
              }
              style={{ transition: 'fill 260ms ease' }}
            />
            {/* Mobile app cards */}
            <rect x="-10.5" y="-2.5" width="19" height="4.2" rx="1.2" fill="#dfd5c6" />
            <rect x="-10.5" y="3.5" width="13" height="3.2" rx="1" fill="#ebe3d5" />
            <rect x="-10.5" y="8.5" width="19" height="5" rx="1.5" fill="url(#g-amber-top)" />
            {/* Home indicator bar */}
            <rect x="-4.5" y="14.5" width="7" height="1.4" rx="0.7" fill="#9a8f80" />
            {/* Glass glare */}
            <polygon points="-12.5,-19.5 -2,-19.5 -9,17 -12.5,17" fill="url(#screen-glare)" />
          </g>
        </g>
      ) : node.kind === 'client' ? (
        /* Single-User 3D Isometric Laptop on Pedestal Slab with LIVE Browser Status Screen */
        <g>
          <polygon
            points="0,-24 54,3 0,30 -54,3"
            transform="translate(0 7)"
            fill="#000"
            opacity="var(--svg-shadow-opacity)"
            filter="url(#blur-lg)"
          />
          <path
            d="M -52 2 L 0 28 L 52 2 L 52 10 L 0 36 L -52 10 Z"
            fill="url(#g-slab-side)"
            stroke="var(--svg-ink)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <polygon points="0,28 52,2 52,10 0,36" fill="#000" opacity="0.06" />
          <polygon
            points="0,-24 52,2 0,28 -52,2"
            fill="url(#g-slab-top)"
            stroke="var(--svg-ink)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <polygon
            points="0,-16 34,1 0,18 -34,1"
            fill="#fff"
            opacity="0.24"
            filter="url(#blur-sm)"
          />
          <polygon
            points="-22,6 10,-10 34,2 2,18"
            transform="translate(0 3)"
            fill="#000"
            opacity="0.14"
            filter="url(#blur-sm)"
          />
          <g transform="matrix(1 -0.5 1 0.5 -10 1)">
            <rect
              x="-16"
              y="-10"
              width="32"
              height="22"
              rx="2.5"
              fill="#322d27"
              stroke="var(--svg-ink)"
              strokeWidth="1.2"
            />
            {[0, 4.2, 8.4].map((ry) => (
              <g key={ry} fill="#5c5347">
                {[0, 4.5, 9, 13.5, 18, 22.5].map((rx) => (
                  <rect key={rx} x={-13 + rx} y={-7 + ry} width="3.4" height="2.8" rx="0.6" />
                ))}
              </g>
            ))}
            <rect x="-5" y="6.2" width="10" height="4.2" rx="1" fill="#474037" />
          </g>
          <g transform="matrix(1 -0.5 0 1 -2 -18)">
            <rect
              x="-18"
              y="-20"
              width="34"
              height="24"
              rx="2.5"
              fill="#27231e"
              stroke="var(--svg-ink)"
              strokeWidth="1.3"
            />
            <rect x="-15.5" y="-17.5" width="29" height="19" rx="1.4" fill="#fbf8f4" />
            <rect x="-15.5" y="-17.5" width="29" height="4.2" rx="1.2" fill="#e5dacb" />
            <circle cx="-13" cy="-15.4" r="0.9" fill="#e5534b" />
            <circle cx="-10.2" cy="-15.4" r="0.9" fill="#efb041" />
            <circle cx="-7.4" cy="-15.4" r="0.9" fill="#7fc278" />
            <rect
              x="-13.5"
              y="-11.8"
              width="25"
              height="5.5"
              rx="1"
              fill={
                clientScreenState === 'ok'
                  ? '#68a64b'
                  : clientScreenState === 'fail'
                    ? '#df594d'
                    : clientScreenState === 'loading'
                      ? '#e09d3e'
                      : 'url(#screen-grad)'
              }
              style={{ transition: 'fill 260ms ease' }}
            />
            <rect x="-13.5" y="-4.8" width="16" height="2" rx="0.8" fill="#cfc3b2" />
            <rect x="-13.5" y="-1.5" width="22" height="2" rx="0.8" fill="#dfd5c7" />
            <polygon points="-15.5,-17.5 -2,-17.5 -10,1.5 -15.5,1.5" fill="url(#screen-glare)" />
          </g>
        </g>
      ) : node.kind === 'db' ? (
        /* Glossy 3D Database Cylinder with Animated Disk I/O Scan Ring */
        <g>
          <ellipse
            cx="0"
            cy="24"
            rx="38"
            ry="17"
            fill="#000"
            opacity="var(--svg-shadow-opacity)"
            filter="url(#blur-md)"
          />
          <path
            d="M -34 -16 L -34 18 A 34 15.5 0 0 0 34 18 L 34 -16 Z"
            fill={`url(#g-${gradKey}-side)`}
            stroke="var(--svg-ink)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M -34 -16 L -34 18 A 34 15.5 0 0 0 34 18 L 34 -16 Z"
            fill="url(#cyl-sheen)"
            opacity="0.46"
          />
          <path
            d="M -34 -3 A 34 15.5 0 0 0 34 -3"
            fill="none"
            stroke="var(--svg-ink)"
            strokeWidth="1"
            opacity="0.28"
          />
          <path
            d="M -34 8 A 34 15.5 0 0 0 34 8"
            fill="none"
            stroke="var(--svg-ink)"
            strokeWidth="1"
            opacity="0.28"
          />
          {(isProcessing || isHot) && (
            <path
              d="M -32 0 A 32 14 0 0 0 32 0"
              fill="none"
              stroke={isHot ? '#ffd0c9' : '#ffffff'}
              strokeWidth="2.4"
              strokeLinecap="round"
              className="anim-db-scan"
            />
          )}
          <ellipse
            cx="0"
            cy="-16"
            rx="34"
            ry="15.5"
            fill={`url(#g-${gradKey}-top)`}
            stroke="var(--svg-ink)"
            strokeWidth="1.6"
          />
          <path
            d="M -29 -13 A 30 12.5 0 0 0 29 -13"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.72"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <ellipse
            cx="-6"
            cy="-19"
            rx="14"
            ry="5"
            fill="#ffffff"
            opacity="0.28"
            filter="url(#blur-sm)"
          />
          {/* Crisp DB icon on front cylinder wall */}
          <g
            transform="translate(-6.5, 4) scale(0.55)"
            fill="none"
            stroke="var(--svg-ink)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.82"
          >
            <ellipse cx="12" cy="6" rx="7" ry="3" />
            <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
            <path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" />
          </g>
          <circle
            cx="20"
            cy="15"
            r="2.6"
            fill={cpuBarColor}
            stroke="var(--svg-ink)"
            strokeWidth="0.9"
            className={isProcessing || isHot ? 'anim-led' : undefined}
          />
        </g>
      ) : node.kind === 'pages' ? (
        /* Isometric Disk Pages Strip (6 tactile 8 KB blocks on dashed tray, highlighting target page!) */
        <g>
          {/* Dashed isometric tray */}
          <path
            d="M -68 -16 L -48 -26 L 74 20 L 54 30 Z"
            fill="none"
            stroke="var(--svg-ink)"
            strokeOpacity="0.35"
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />
          {Array.from({ length: 6 }).map((_, i) => {
            const px = -50 + i * 20
            const py = -14 + i * 8
            const isTarget = i === 3
            const pageGrad = isTarget ? 'olive' : 'lavender'
            return (
              <g key={i} transform={`translate(${px}, ${py})`}>
                <path
                  d="M -11 -2 L 0 4 L 11 -2 L 11 4 L 0 10 L -11 4 Z"
                  fill={`url(#g-${pageGrad}-side)`}
                  stroke="var(--svg-ink)"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <polygon
                  points="0,-8 11,-2 0,4 -11,-2"
                  fill={`url(#g-${pageGrad}-top)`}
                  stroke="var(--svg-ink)"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              </g>
            )
          })}
        </g>
      ) : node.kind === 'btree' ? (
        /* Bespoke 3D Editorial Visual B-Tree Index (Root 40|80 → Branches → Highlighted Leaf 50|65) */
        <g>
          <polygon
            points="0,-32 66,0 0,32 -66,0"
            transform="translate(0 7)"
            fill="#000"
            opacity="var(--svg-shadow-opacity)"
            filter="url(#blur-lg)"
          />
          <polygon
            points="0,-34 66,0 0,34 -66,0"
            fill="url(#g-slab-top)"
            stroke="var(--svg-ink)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Branch connectors */}
          <path
            d="M 0 -11 L -36 10 M 0 -11 L 0 11 M 0 -11 L 36 10"
            fill="none"
            stroke="var(--svg-ink)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          {/* Root Node 40|80 */}
          <rect
            x="-22"
            y="-24"
            width="44"
            height="14"
            rx="3.5"
            fill="url(#g-amber-top)"
            stroke="var(--svg-ink)"
            strokeWidth="1.3"
          />
          <text
            x="0"
            y="-14.5"
            textAnchor="middle"
            fill="var(--svg-ink)"
            fontSize="7.6"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
          >
            40 | 80
          </text>
          {/* Left Leaf 10|25 */}
          <rect
            x="-54"
            y="8"
            width="32"
            height="13"
            rx="3"
            fill="url(#g-lavender-top)"
            stroke="var(--svg-ink)"
            strokeWidth="1.15"
          />
          <text
            x="-38"
            y="17"
            textAnchor="middle"
            fill="var(--svg-ink)"
            fontSize="6.8"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="600"
          >
            10|25
          </text>
          {/* Highlighted Target Leaf 50|65 */}
          <rect
            x="-16"
            y="8"
            width="32"
            height="13"
            rx="3"
            fill="url(#g-olive-top)"
            stroke="var(--svg-ink)"
            strokeWidth="1.45"
          />
          <text
            x="0"
            y="17"
            textAnchor="middle"
            fill="var(--svg-ink)"
            fontSize="6.8"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
          >
            50|65
          </text>
          {/* Right Leaf 90|120 */}
          <rect
            x="22"
            y="8"
            width="34"
            height="13"
            rx="3"
            fill="url(#g-lavender-top)"
            stroke="var(--svg-ink)"
            strokeWidth="1.15"
          />
          <text
            x="39"
            y="17"
            textAnchor="middle"
            fill="var(--svg-ink)"
            fontSize="6.5"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="600"
          >
            90|120
          </text>
        </g>
      ) : node.kind === 'ring' ? (
        /* Bespoke 3D Isometric Consistent Hashing Ring with Virtual Nodes */
        <g>
          <ellipse
            cx="0"
            cy="10"
            rx="56"
            ry="29"
            fill="#000"
            opacity="var(--svg-shadow-opacity)"
            filter="url(#blur-lg)"
          />
          {/* Base isometric disc */}
          <path
            d="M -56 2 A 56 28 0 0 0 56 2 L 56 9 A 56 28 0 0 1 -56 9 Z"
            fill="url(#g-slab-side)"
            stroke="var(--svg-ink)"
            strokeWidth="1.3"
          />
          <ellipse
            cx="0"
            cy="2"
            rx="56"
            ry="28"
            fill="url(#g-slab-top)"
            stroke="var(--svg-ink)"
            strokeWidth="1.5"
          />
          {/* Hash Ring Track */}
          <ellipse
            cx="0"
            cy="1"
            rx="40"
            ry="19"
            fill="none"
            stroke="var(--olive)"
            strokeWidth="2.8"
            strokeDasharray="7 4"
            className={isProcessing ? 'anim-energy-march' : undefined}
          />
          {/* 6 Virtual Nodes distributed around the ring (S1, S2, S3 ×2 vnodes) */}
          {[
            { cx: 0, cy: -18, fill: '#6ca8f7', tag: 'S1' },
            { cx: 35, cy: -8, fill: '#79b859', tag: 'S2' },
            { cx: 35, cy: 10, fill: '#ac91fa', tag: 'S3' },
            { cx: 0, cy: 20, fill: '#6ca8f7', tag: 'S1' },
            { cx: -35, cy: 10, fill: '#79b859', tag: 'S2' },
            { cx: -35, cy: -8, fill: '#ac91fa', tag: 'S3' },
          ].map((vn, idx) => (
            <g key={idx} transform={`translate(${vn.cx}, ${vn.cy})`}>
              <circle r="7.5" fill={vn.fill} stroke="var(--svg-ink)" strokeWidth="1.2" />
              <text
                y="2.4"
                textAnchor="middle"
                fill="#1d1a16"
                fontSize="6.4"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
              >
                {vn.tag}
              </text>
            </g>
          ))}
          <text
            x="0"
            y="4"
            textAnchor="middle"
            fill="var(--svg-ink)"
            fontSize="7.4"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
          >
            hash(k)
          </text>
        </g>
      ) : (
        /* Editorial Rounded 3D Isometric Prism WITH ICON + TITLE DIRECTLY INSIDE TOP FACE */
        <g>
          {/* Soft drop shadow */}
          <path
            d="M 0 -37 L 54 -11 L 54 14 L 0 40 L -54 14 L -54 -11 Z"
            transform="translate(0 7)"
            fill="#000"
            opacity="var(--svg-shadow-opacity)"
            filter="url(#blur-lg)"
          />
          {/* Extruded rounded hex prism body */}
          <path
            d="M -54 -10 L 0 16 L 54 -10 L 54 13 Q 54 16.5 50 18.5 L 4 40 Q 0 42 -4 40 L -50 18.5 Q -54 16.5 -54 13 Z"
            fill={`url(#g-${gradKey}-side)`}
            stroke="var(--svg-ink)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Subtle right-face directional shade */}
          <path
            d="M 0 16 L 54 -10 L 54 13 Q 54 16.5 50 18.5 L 4 40 Q 0 42 0 40 Z"
            fill="#000"
            opacity="0.06"
          />
          {/* Sculpted Isometric Telemetry Load Bar + LED tucked neatly on lower front rim */}
          {!isDown &&
            (node.kind === 'api' ||
              node.kind === 'service' ||
              node.kind === 'cache' ||
              node.kind === 'lb') && (
              <g>
                <line
                  x1="-41"
                  y1="14"
                  x2="-12"
                  y2="28"
                  stroke="var(--svg-ink)"
                  strokeOpacity="0.28"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <line
                  x1="-41"
                  y1="14"
                  x2={-41 + 29 * cpuRatio}
                  y2={14 + 14 * cpuRatio}
                  stroke={cpuBarColor}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  style={{ transition: 'all 320ms ease' }}
                />
                <circle
                  cx="37"
                  cy="13"
                  r="2.2"
                  fill={cpuBarColor}
                  stroke="var(--svg-ink)"
                  strokeWidth="0.7"
                  className={isProcessing || isHot ? 'anim-led' : undefined}
                />
              </g>
            )}
          {/* Generous rounded top isometric diamond */}
          <path
            d="M 0 -38 Q 4 -40 8 -38 L 50 -17 Q 56 -14 50 -11 L 8 10 Q 0 14 -8 10 L -50 -11 Q -56 -14 -50 -17 L -8 -38 Q -4 -40 0 -38 Z"
            fill={`url(#g-${gradKey}-top)`}
            stroke="var(--svg-ink)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Top specular blur highlight */}
          <polygon
            points="0,-31 32,-14 0,2 -32,-14"
            fill="#ffffff"
            opacity={isProcessing ? '0.42' : '0.26'}
            filter="url(#blur-sm)"
            style={{ transition: 'opacity 220ms ease' }}
          />
          {/* Crisp white front-edge top bevel */}
          <path
            d="M -49 -11 L 0 13 L 49 -11"
            transform="translate(0 1.4)"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.74"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Icon + Bold Title cleanly centered inside top face */}
          <NodeGlyph kind={node.kind} yOffset={titleLines.length > 1 ? -34 : -30} />
          {titleLines.length === 1 ? (
            <text
              x="0"
              y="-6"
              textAnchor="middle"
              fill="var(--svg-ink)"
              fontSize="10.2"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              {titleLines[0]}
            </text>
          ) : (
            titleLines.map((ln, idx) => (
              <text
                key={idx}
                x="0"
                y={-12 + idx * 11}
                textAnchor="middle"
                fill="var(--svg-ink)"
                fontSize="9.4"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
              >
                {ln}
              </text>
            ))
          )}
        </g>
      ))}

      {/* Visual queueing dots stacking at overloaded ingress */}
      {queueCount > 0 && (
        <g transform="translate(-60, -2)">
          {Array.from({ length: Math.min(4, queueCount) }).map((_, i) => (
            <circle
              key={i}
              cx={-i * 9}
              cy={i * 3}
              r="3.8"
              fill="#e55a4f"
              stroke="#541712"
              strokeWidth="1.1"
            />
          ))}
        </g>
      )}

      {/* Red X Down Overlay */}
      {isDown && (
        <g stroke="#e55a4f" strokeWidth="3.5" strokeLinecap="round">
          <line x1="-18" y1="-22" x2="18" y2="14" />
          <line x1="18" y1="-22" x2="-18" y2="14" />
        </g>
      )}
    </g>
  )
}

function HardShadowPill({
  x,
  y,
  width,
  height,
  lines,
  bg,
  stroke,
  fontSize = 9.5,
  iconKind,
}: {
  x: number
  y: number
  width: number
  height: number
  lines: string[]
  bg: string
  stroke?: string
  fontSize?: number
  iconKind?: 'users' | 'laptop' | 'phone' | 'db' | 'request' | 'response' | 'event' | 'error'
}) {
  const rx = Math.min(11, height / 2)
  const textCenterX = iconKind ? 22 + (width - 26) / 2 : width / 2
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect x="0" y="2.2" width={width} height={height} rx={rx} fill="var(--svg-pill-shadow)" />
      <rect
        x="0"
        y="0"
        width={width}
        height={height}
        rx={rx}
        fill={bg}
        stroke={stroke ?? 'var(--svg-pill-stroke)'}
        strokeWidth="1.2"
      />
      {iconKind && (
        <g transform={`translate(7, ${height / 2 - 6})`}>
          <PillMicroIcon kind={iconKind} />
        </g>
      )}
      {lines.length === 1 ? (
        <text
          x={textCenterX}
          y={height / 2 + fontSize * 0.35}
          textAnchor="middle"
          fill="var(--text-primary)"
          fontSize={fontSize}
          fontFamily="JetBrains Mono, monospace"
          fontWeight="700"
        >
          {lines[0]}
        </text>
      ) : (
        lines.map((line, i) => (
          <text
            key={i}
            x={textCenterX}
            y={12.5 + i * 12}
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize={fontSize - 0.5}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
          >
            {line}
          </text>
        ))
      )}
    </g>
  )
}

function getPillBgForTone(tone: SemanticTone | DiagramEdge['type']): string {
  switch (tone) {
    case 'olive':
    case 'response':
      return 'var(--svg-pill-good-bg)'
    case 'amber':
    case 'request':
      return 'var(--svg-pill-warn-bg)'
    case 'coral':
    case 'error':
      return 'var(--svg-pill-bad-bg)'
    case 'blue':
      return 'var(--svg-pill-blue-bg)'
    case 'lavender':
    case 'event':
      return 'var(--svg-pill-purple-bg)'
    default:
      return 'var(--svg-pill-bg)'
  }
}

export function IsometricCanvas({
  stepKey,
  nodes,
  edges,
  sequence,
  changedNodeIds,
  hudPills,
  diagramNote,
  isPlaying,
  replayCounter,
  onTogglePlay,
  onReplay,
  simResult,
  showLiveMetrics,
  className = '',
  stageHeightClass = 'h-[355px] sm:h-[400px] lg:h-[430px]',
}: IsometricCanvasProps) {
  const t = useT()
  const containerRef = useRef<HTMLDivElement>(null)
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(0.5)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [burstBoost, setBurstBoost] = useState(0)

  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 })
  const [prevStepKey, setPrevStepKey] = useState(stepKey)
  if (prevStepKey !== stepKey) {
    setPrevStepKey(stepKey)
    setZoom(1)
    setPan({ x: 0, y: 0 })
    setSelectedNodeId(null)
    setBurstBoost(0)
  }

  const dragRef = useRef<{ active: boolean; startX: number; startY: number; panX: number; panY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    panX: 0,
    panY: 0,
  })

  const liveBadges = useMemo<Record<string, string | undefined>>(() => {
    if (!showLiveMetrics || !simResult) return {}
    const badges: Record<string, string | undefined> = {}
    for (const n of nodes) {
      if (n.kind === 'api' || n.kind === 'service') {
        badges[n.id] = simResult.bottleneck === 'outage' ? 'CAÍDO ×' : `CPU ${simResult.apiCpuPct}%`
      } else if (n.kind === 'db') {
        badges[n.id] = `CPU ${simResult.dbCpuPct}%`
      } else if (n.kind === 'cache' && /cach|redis/i.test(n.label)) {
        badges[n.id] = simResult.cacheHitRatePct > 0 ? `HIT ${simResult.cacheHitRatePct}%` : 'OFF'
      }
    }
    return badges
  }, [nodes, showLiveMetrics, simResult])

  const layout = useMemo(
    () => solveDiagramLayout(nodes, edges, liveBadges),
    [nodes, edges, liveBadges],
  )

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const [camVB, setCamVB] = useState<ViewBoxRect>(layout.viewBox)
  const camRef = useRef<ViewBoxRect>(layout.viewBox)

  useEffect(() => {
    if (prefersReducedMotion) {
      camRef.current = layout.viewBox
      return
    }

    const from = { ...camRef.current }
    const to = layout.viewBox
    const duration = 420
    const startTs = performance.now()
    let rafId = 0

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTs) / duration)
      const ease = 1 - Math.pow(1 - t, 3)
      const next: ViewBoxRect = {
        x: from.x + (to.x - from.x) * ease,
        y: from.y + (to.y - from.y) * ease,
        width: from.width + (to.width - from.width) * ease,
        height: from.height + (to.height - from.height) * ease,
      }
      camRef.current = next
      setCamVB(next)
      if (t < 1) rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [layout.viewBox, prefersReducedMotion])

  const choreography = useMemo<ChoreographyHop[]>(() => {
    if (sequence && sequence.length > 0) return sequence
    if (edges.length === 0) return []
    const orderWeight: Record<DiagramEdge['type'], number> = {
      request: 1,
      event: 2,
      error: 3,
      response: 4,
    }
    const sorted = [...edges].sort((a, b) => orderWeight[a.type] - orderWeight[b.type])
    return sorted.map((e, idx) => ({
      edgeId: e.id,
      durationMs: e.type === 'error' ? 760 : 920,
      dwellMs: idx === sorted.length - 1 ? 520 : 240,
      burst: e.type === 'error' ? 'fail' : e.type === 'response' ? 'ok' : 'none',
    }))
  }, [edges, sequence])

  const edgeLayoutMap = useMemo(() => {
    const map = new Map<string, ResolvedEdgeLayout>()
    for (const re of layout.edges) map.set(re.edge.id, re)
    return map
  }, [layout.edges])

  const nodeLabelMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const n of nodes) map.set(n.id, n.label)
    return map
  }, [nodes])

  const [packets, setPackets] = useState<ActivePacket[]>([])
  const [activeEdgeIds, setActiveEdgeIds] = useState<string[]>([])
  const [processingNodeId, setProcessingNodeId] = useState<string | null>(null)
  const [arrivalFx, setArrivalFx] = useState<ArrivalFx[]>([])
  const fxSeqRef = useRef(0)
  const [livePhaseLabel, setLivePhaseLabel] = useState<string | null>(null)
  const [clientScreenState, setClientScreenState] = useState<'idle' | 'loading' | 'ok' | 'fail'>('idle')

  const simSpeedMultiplier = useMemo(() => {
    let mult = 1
    if (showLiveMetrics && simResult) {
      if (simResult.health === 'critical') mult = 1.4
      else if (simResult.health === 'degraded') mult = 1.18
    }
    if (burstBoost > 0) mult *= 1.35
    return mult
  }, [showLiveMetrics, simResult, burstBoost])

  const triggerBurst = useCallback(() => {
    setBurstBoost((b) => b + 1)
    onReplay()
  }, [onReplay])

  useEffect(() => {
    if (burstBoost === 0) return
    const t = window.setTimeout(() => setBurstBoost(0), 3500)
    return () => window.clearTimeout(t)
  }, [burstBoost])

  const isAnimating = isPlaying && !prefersReducedMotion && choreography.length > 0

  // 60fps Sequential Choreography Loop along rounded 2:1 isometric doglegs
  useEffect(() => {
    if (!isAnimating) {
      return
    }

    type Phase = { hops: ChoreographyHop[]; startMs: number; travelMs: number; endMs: number }
    const phases: Phase[] = []
    let cursor = 0
    for (const hop of choreography) {
      const travelMs = (hop.durationMs ?? 880) / (speed * simSpeedMultiplier)
      const dwellMs = (hop.dwellMs ?? 240) / (speed * simSpeedMultiplier)
      if (hop.parallelWithPrev && phases.length > 0) {
        const last = phases[phases.length - 1]
        last.hops.push(hop)
        last.travelMs = Math.max(last.travelMs, travelMs)
        last.endMs = Math.max(last.endMs, last.startMs + travelMs + dwellMs)
        cursor = last.endMs
      } else {
        phases.push({
          hops: [hop],
          startMs: cursor,
          travelMs,
          endMs: cursor + travelMs + dwellMs,
        })
        cursor += travelMs + dwellMs
      }
    }
    const cycleMs = Math.max(820, cursor + 400 / speed)

    let rafId = 0
    const startTs = performance.now()
    let lastBurstPhase = -1
    let lastLabel = ''
    let hitstopUntil = 0
    let hitstopAccum = 0
    let lastFrameNow = startTs

    const frame = (now: number) => {
      if (now < hitstopUntil) {
        hitstopAccum += now - lastFrameNow
        lastFrameNow = now
        rafId = requestAnimationFrame(frame)
        return
      }
      lastFrameNow = now
      const virtualNow = Math.max(0, now - startTs - hitstopAccum)
      const elapsed = virtualNow % cycleMs
      const cycleNum = Math.floor(virtualNow / cycleMs)

      let currentPhaseIdx = -1
      for (let i = 0; i < phases.length; i++) {
        if (elapsed >= phases[i].startMs && elapsed < phases[i].endMs) {
          currentPhaseIdx = i
          break
        }
      }

      if (currentPhaseIdx === -1) {
        setPackets([])
        setActiveEdgeIds([])
        setProcessingNodeId(null)
        setClientScreenState('idle')
      } else {
        const phase = phases[currentPhaseIdx]
        const localT = elapsed - phase.startMs
        const nextPackets: ActivePacket[] = []
        const nextActiveEdges: string[] = []
        let nextProcessing: string | null = null
        let phaseText = ''

        for (const hop of phase.hops) {
          const re = edgeLayoutMap.get(hop.edgeId)
          if (!re) continue
          nextActiveEdges.push(hop.edgeId)

          const liveForcedError =
            showLiveMetrics &&
            simResult &&
            (simResult.bottleneck === 'outage' ||
              (simResult.errorRatePct >= 10 && re.edge.type === 'response'))

          const effectiveType: DiagramEdge['type'] = liveForcedError ? 'error' : re.edge.type
          const fromName = nodeLabelMap.get(re.edge.from) ?? re.edge.from
          const toName = nodeLabelMap.get(re.edge.to) ?? re.edge.to

          if (localT <= phase.travelMs) {
            const rawP = Math.min(1, localT / phase.travelMs)
            const p = rawP < 0.5 ? 2 * rawP * rawP : 1 - Math.pow(-2 * rawP + 2, 2) / 2

            const waveOffsets = burstBoost > 0 ? [0, 0.16] : [0]
            waveOffsets.forEach((off, wIdx) => {
              const wp = p - off
              if (wp < 0 || wp > 1) return
              const pos = evalPolylinePath(re.waypoints, wp)
              const trail: Point[] = [0.035, 0.07, 0.105, 0.14].map((lag) =>
                evalPolylinePath(re.waypoints, Math.max(0, wp - lag)),
              )
              nextPackets.push({
                id: `${hop.edgeId}-${cycleNum}-${wIdx}`,
                edgeId: hop.edgeId,
                type: effectiveType,
                progress: wp,
                x: pos.x,
                y: pos.y,
                trail,
              })
            })

            if (!phaseText) {
              phaseText = `${t('Paso {n}/{total}', { n: currentPhaseIdx + 1, total: phases.length })} · ${fromName} → ${toName}${
                re.edge.label ? ` (${re.edge.label})` : ''
              }`
            }
            if (effectiveType === 'request') setClientScreenState('loading')
          } else {
            nextProcessing = re.edge.to
            if (!phaseText) {
              phaseText = `${t('Paso {n}/{total}', { n: currentPhaseIdx + 1, total: phases.length })} · ${t('{name} procesando…', { name: toName })}`
            }
            const burstTag = cycleNum * 100 + currentPhaseIdx
            if (lastBurstPhase !== burstTag) {
              lastBurstPhase = burstTag
              const burstKind = liveForcedError
                ? 'fail'
                : hop.burst && hop.burst !== 'none'
                  ? hop.burst
                  : effectiveType === 'error'
                    ? 'fail'
                    : effectiveType === 'response'
                      ? 'ok'
                      : null

              if (burstKind) {
                setClientScreenState(burstKind === 'ok' ? 'ok' : 'fail')
                if (burstKind === 'fail') {
                  hitstopUntil = now + 48
                }
                fxSeqRef.current += 1
                const fxId = `fx-${fxSeqRef.current}-${hop.edgeId}`
                setArrivalFx((prev) => [
                  ...prev.slice(-4),
                  { id: fxId, x: re.end.x, y: re.end.y, kind: burstKind },
                ])
              }
            }
          }
        }

        setPackets(nextPackets)
        setActiveEdgeIds(nextActiveEdges)
        setProcessingNodeId(nextProcessing)
        if (phaseText && phaseText !== lastLabel) {
          lastLabel = phaseText
          setLivePhaseLabel(phaseText)
        }
      }

      rafId = requestAnimationFrame(frame)
    }

    rafId = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(rafId)
  }, [
    choreography,
    edgeLayoutMap,
    nodeLabelMap,
    isAnimating,
    replayCounter,
    speed,
    simSpeedMultiplier,
    showLiveMetrics,
    simResult,
    burstBoost,
    t,
  ])

  const visiblePackets = isAnimating ? packets : []
  const visibleActiveEdgeIds = isAnimating ? activeEdgeIds : []
  const visibleProcessingNodeId = isAnimating ? processingNodeId : null
  const visibleLivePhaseLabel = isAnimating ? livePhaseLabel : null
  const visibleClientScreenState = isAnimating ? clientScreenState : 'idle'

  useEffect(() => {
    if (arrivalFx.length === 0) return
    const timer = window.setTimeout(() => setArrivalFx([]), 760)
    return () => window.clearTimeout(timer)
  }, [arrivalFx])

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current
    if (!el) return
    try {
      if (!document.fullscreenElement) await el.requestFullscreen()
      else await document.exitFullscreen()
    } catch {
      // ignore fullscreen restrictions
    }
  }, [])

  const effectiveCamVB = prefersReducedMotion ? layout.viewBox : camVB
  const effW = effectiveCamVB.width / zoom
  const effH = effectiveCamVB.height / zoom
  const effX = effectiveCamVB.x + (effectiveCamVB.width - effW) / 2 - pan.x
  const effY = effectiveCamVB.y + (effectiveCamVB.height - effH) / 2 - pan.y
  const gridCenterX = effX + effW / 2
  const gridCenterY = effY + effH / 2

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('[role="button"]')) return
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return
    const dx = ((e.clientX - dragRef.current.startX) / 680) * effW
    const dy = ((e.clientY - dragRef.current.startY) / 380) * effH
    setPan({ x: dragRef.current.panX + dx, y: dragRef.current.panY + dy })
  }

  const handlePointerUp = () => {
    dragRef.current.active = false
  }

  const displayHud = useMemo<HudPill[]>(() => {
    if (showLiveMetrics && simResult) {
      return [
        {
          label: t('p95 Latencia'),
          value: simResult.bottleneck === 'outage' ? t('CAÍDO') : `${simResult.p95LatencyMs} ms`,
          tone:
            simResult.p95LatencyMs >= 400 || simResult.bottleneck === 'outage'
              ? 'coral'
              : simResult.p95LatencyMs >= 160
                ? 'amber'
                : 'olive',
        },
        {
          label: t('CPU API'),
          value: `${simResult.apiCpuPct}%`,
          tone: simResult.apiCpuPct >= 85 ? 'coral' : simResult.apiCpuPct >= 65 ? 'amber' : 'blue',
        },
        {
          label: t('CPU BD'),
          value: `${simResult.dbCpuPct}%`,
          tone:
            simResult.dbCpuPct >= 85 ? 'coral' : simResult.dbCpuPct >= 65 ? 'amber' : 'lavender',
        },
        {
          label: t('Cache Hit'),
          value: simResult.cacheHitRatePct > 0 ? `${simResult.cacheHitRatePct}%` : 'OFF',
          tone: simResult.cacheHitRatePct > 0 ? 'olive' : 'neutral',
        },
        {
          label: t('Errores'),
          value: `${simResult.errorRatePct}%`,
          tone: simResult.errorRatePct > 0 ? 'coral' : 'olive',
        },
      ]
    }
    return hudPills
  }, [showLiveMetrics, simResult, hudPills, t])

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId],
  )

  return (
    <div
      ref={containerRef}
      className={`cq-stage relative flex flex-col justify-between rounded-xl border border-[var(--border-strong)] bg-[var(--bg-stage)] shadow-xs ${className}`}
    >
      {/* Seamless Floating Telemetry HUD Bar (auto-height, never clips!) */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-3 pt-2.5 pb-1">
        <div className="flex flex-wrap items-stretch gap-2">
          {displayHud.map((pill) => {
            const barColor =
              pill.tone === 'coral'
                ? 'bg-[var(--coral)]'
                : pill.tone === 'amber'
                  ? 'bg-[var(--amber)]'
                  : pill.tone === 'olive'
                    ? 'bg-[var(--olive)]'
                    : pill.tone === 'blue'
                      ? 'bg-[var(--blue)]'
                      : pill.tone === 'lavender'
                        ? 'bg-[var(--lavender)]'
                        : 'bg-[var(--border-strong)]'

            return (
              <div
                key={`${pill.label}-${pill.value}`}
                className="anim-chip-flash relative flex items-center gap-2 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-2.5 pr-3 py-1"
              >
                <span className={`absolute left-0 top-0 bottom-0 w-[3px] ${barColor}`} />
                <div>
                  <div className="text-[9.5px] font-mono-tech uppercase tracking-wider text-[var(--text-muted)] leading-none">
                    {pill.label}
                  </div>
                  <div className="text-xs font-mono-tech font-bold text-[var(--text-primary)] mt-0.5 leading-tight">
                    {pill.value}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
            title={t('Alejar zoom')}
            aria-label={t('Alejar zoom')}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.65, Number((z + 0.15).toFixed(2))))}
            title={t('Acercar zoom')}
            aria-label={t('Acercar zoom')}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
            <button
              type="button"
              onClick={() => {
                setZoom(1)
                setPan({ x: 0, y: 0 })
              }}
              title={t('Centrar vista')}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--olive-border)] bg-[var(--olive-soft)] px-2 h-7 text-[10px] font-mono-tech font-semibold text-[var(--olive)] cursor-pointer"
            >
              <Scan className="h-3 w-3" />
              {t('Centrar')}
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? t('Salir de pantalla completa') : t('Pantalla completa')}
            aria-label={isFullscreen ? t('Salir de pantalla completa') : t('Pantalla completa')}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Main 9-Layer Editorial 3D Isometric SVG Stage (elastic full-height, never clips footer!) */}
      <div className={`relative w-full overflow-hidden ${stageHeightClass}`}>
        {(visibleLivePhaseLabel || diagramNote) && (
          <div className="pointer-events-none absolute top-2 left-3 z-10 flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 px-2.5 py-1 text-[11px] font-mono-tech text-[var(--text-primary)] shadow-xs backdrop-blur-xs max-w-[75%]">
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                isPlaying ? 'bg-[var(--olive)] anim-led' : 'bg-[var(--text-muted)]'
              }`}
            />
            <span className="truncate">{visibleLivePhaseLabel ?? diagramNote}</span>
          </div>
        )}

        {selectedNode && (
          <div className="anim-step-enter absolute top-2.5 right-3 z-20 w-[264px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/96 p-3 shadow-lg backdrop-blur-sm space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--olive)]">
                  {t('Inspector de bloque')}
                </div>
                <div className="font-display text-sm font-bold text-[var(--text-primary)]">
                  {selectedNode.label}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                aria-label={t('Cerrar inspector')}
                className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {selectedNode.inspector?.role ?? t(DEFAULT_INSPECTOR_ROLE[selectedNode.kind].role)}
            </p>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-stage)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--amber)]">{t('En simple:')} </span>
              {selectedNode.inspector?.analogy ?? t(DEFAULT_INSPECTOR_ROLE[selectedNode.kind].analogy)}
            </div>
            {selectedNode.inspector?.samplePayload && (
              <div className="rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1.5 font-mono-tech text-[10px] text-[var(--blue)] break-all">
                {selectedNode.inspector.samplePayload}
              </div>
            )}
          </div>
        )}

        <svg
          viewBox={`${effX.toFixed(1)} ${effY.toFixed(1)} ${effW.toFixed(1)} ${effH.toFixed(1)}`}
          className="w-full h-full select-none stage-hand-cursor"
          role="img"
          aria-label={t('Diagrama arquitectónico isométrico interactivo')}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <defs>
            {(['olive', 'amber', 'blue', 'lavender', 'coral', 'slab'] as const).map((key) => (
              <g key={key}>
                <linearGradient id={`g-${key}-top`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={`var(--iso-${key}-top-1)`} />
                  <stop offset="100%" stopColor={`var(--iso-${key}-top-2)`} />
                </linearGradient>
                <linearGradient id={`g-${key}-side`} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor={`var(--iso-${key}-side-1)`} />
                  <stop offset="100%" stopColor={`var(--iso-${key}-side-2)`} />
                </linearGradient>
              </g>
            ))}

            <linearGradient id="cyl-sheen" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="28%" stopColor="#ffffff" stopOpacity="0.46" />
              <stop offset="55%" stopColor="#ffffff" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
            </linearGradient>

            <linearGradient id="screen-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7c63d6" />
              <stop offset="100%" stopColor="#5698eb" />
            </linearGradient>
            <linearGradient id="screen-glare" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>

            <filter id="blur-sm" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.2" />
            </filter>
            <filter id="blur-md" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
            <filter id="blur-lg" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="6" />
            </filter>

            <radialGradient id="iso-feather-grad" cx="50%" cy="50%" r="50%">
              <stop offset="68%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="90%" stopColor="#ffffff" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
            <mask id="iso-sprite-feather" maskContentUnits="objectBoundingBox">
              <rect x="0" y="0" width="1" height="1" fill="url(#iso-feather-grad)" />
            </mask>

            <pattern id="iso-grid" width="28" height="14" patternUnits="userSpaceOnUse">
              <path
                d="M 0 7 L 14 0 L 28 7 L 14 14 Z"
                fill="none"
                stroke="var(--svg-grid-stroke)"
                strokeOpacity="var(--svg-grid-opacity)"
                strokeWidth="0.7"
              />
            </pattern>
            <radialGradient
              id="grid-fade"
              cx={gridCenterX}
              cy={gridCenterY}
              r={Math.max(effW, effH) * 0.52}
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="70%" stopColor="#ffffff" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
            <mask id="grid-mask">
              <rect
                x={effX - 600}
                y={effY - 600}
                width={effW + 1200}
                height={effH + 1200}
                fill="url(#grid-fade)"
              />
            </mask>

            {/* Crisp dark-ink arrowheads for editorial clarity + semantic error arrowhead */}
            <marker
              id="arrow-ink"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="5.2"
              markerHeight="5.2"
              orient="auto-start-reverse"
            >
              <path d="M 0.5 1.5 L 9 5 L 0.5 8.5 z" fill="var(--svg-link-ink)" />
            </marker>
            <marker
              id="arrow-error"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="5.2"
              markerHeight="5.2"
              orient="auto-start-reverse"
            >
              <path d="M 0.5 1.5 L 9 5 L 0.5 8.5 z" fill="var(--coral)" />
            </marker>
          </defs>

          {/* Subtle Radial-Masked 28x14 Isometric Grid */}
          <rect
            x={effX - 500}
            y={effY - 500}
            width={effW + 1000}
            height={effH + 1000}
            fill="url(#iso-grid)"
            mask="url(#grid-mask)"
          />

          {/* Floor Spot Highlight Rings */}
          <g className="layer-floor" key={`floor-${stepKey}-${replayCounter}`}>
            {layout.nodes.map(({ node }) => {
              const isChanged = changedNodeIds?.includes(node.id) || node.status === 'highlighted'
              if (!isChanged) return null
              return (
                <g key={`spot-${node.id}`} transform={`translate(${node.x}, ${node.y + 13})`}>
                  <polygon
                    points="0,-34 68,0 0,34 -68,0"
                    fill="var(--olive-soft)"
                    stroke="var(--olive)"
                    strokeWidth="2.1"
                    className="anim-spot-ring"
                  />
                </g>
              )
            })}
          </g>

          {/* 3D Translucent Pneumatic Glass Conduits with Specular Glare & Luminous Energy Flow */}
          <g className="layer-links">
            {layout.edges.map((re) => {
              const isActive = visibleActiveEdgeIds.includes(re.edge.id)
              const isErr = re.edge.type === 'error'
              const baseStroke = isErr ? 'var(--coral)' : 'var(--svg-link-ink)'
              const accent = EDGE_ACCENT[re.edge.type]

              return (
                <g key={re.edge.id}>
                  {/* Outer 3D glass tube casing (skipped on dashed fallback/miss links so hierarchy stays clear) */}
                  {!re.edge.dashed && (
                    <>
                      <path
                        d={re.pathD}
                        fill="none"
                        stroke={isErr ? 'var(--coral)' : 'var(--border-strong)'}
                        strokeWidth={isActive ? 8.2 : 6.4}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={isActive ? 0.34 : 0.22}
                      />
                      <path
                        d={re.pathD}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={isActive ? 0.72 : 0.45}
                        transform="translate(0, -1.6)"
                      />
                    </>
                  )}
                  {isActive && (
                    <>
                      <path
                        d={re.pathD}
                        fill="none"
                        stroke={accent}
                        strokeWidth="7.5"
                        opacity="0.22"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d={re.pathD}
                        fill="none"
                        stroke={accent}
                        strokeWidth="2.6"
                        strokeDasharray="7 9"
                        strokeLinecap="round"
                        opacity="0.86"
                        strokeLinejoin="round"
                        className="anim-energy-march"
                      />
                    </>
                  )}
                  <path
                    d={re.pathD}
                    fill="none"
                    stroke={baseStroke}
                    strokeWidth={isActive ? 1.9 : 1.45}
                    strokeDasharray={re.edge.dashed ? '5 4.5' : undefined}
                    strokeLinejoin="round"
                    opacity={isActive ? 0.92 : 0.65}
                    markerEnd={isErr ? 'url(#arrow-error)' : 'url(#arrow-ink)'}
                    style={{ transition: 'opacity 220ms ease, stroke-width 220ms ease' }}
                  />
                </g>
              )
            })}
          </g>

          {/* Living Editorial 3D Isometric Entities (auto-differentiated color when same sprite repeats!) */}
          <g className="layer-ents">
            {(() => {
              const spriteCounts = new Map<string, number>()
              const paletteCycle: SpriteColorVariant[] = ['default', 'blue', 'green', 'violet', 'amber']

              return layout.nodes.map(({ node }) => {
                let isHot = node.status === 'hot'
                let isDown = node.status === 'down'
                let queueCount = 0
                let liveCpuPct: number | undefined

                if (showLiveMetrics && simResult) {
                  if (node.kind === 'api' || node.kind === 'service') {
                    liveCpuPct = simResult.apiCpuPct
                    if (simResult.bottleneck === 'outage') {
                      isDown = true
                    } else if (simResult.apiCpuPct >= 82) {
                      isHot = true
                      queueCount = Math.ceil((simResult.apiCpuPct - 75) / 7)
                    }
                  } else if (node.kind === 'db') {
                    liveCpuPct = simResult.dbCpuPct
                    if (simResult.dbCpuPct >= 82) {
                      isHot = true
                      queueCount = Math.ceil((simResult.dbCpuPct - 75) / 7)
                    }
                  }
                }

                // Compute distinct visual variant whenever multiple nodes share the same sprite
                const sp = getMaquetteSprite(node, isHot, isDown) ?? node.kind
                const occ = spriteCounts.get(sp) ?? 0
                spriteCounts.set(sp, occ + 1)

                let spriteVariant: SpriteColorVariant = 'default'
                if (/\bblue\b/i.test(node.label)) {
                  spriteVariant = 'blue'
                } else if (/\bgreen\b/i.test(node.label)) {
                  spriteVariant = 'green'
                } else if (occ > 0) {
                  spriteVariant = paletteCycle[occ % paletteCycle.length]
                }

                return (
                  <IsometricEntity
                    key={node.id}
                    node={node}
                    isHot={isHot}
                    isDown={isDown}
                    isProcessing={visibleProcessingNodeId === node.id}
                    isSelected={selectedNodeId === node.id}
                    queueCount={queueCount}
                    liveCpuPct={liveCpuPct}
                    clientScreenState={visibleClientScreenState}
                    spriteVariant={spriteVariant}
                    onSelect={() => setSelectedNodeId((prev) => (prev === node.id ? null : node.id))}
                  />
                )
              })
            })()}
          </g>

          {/* 60fps Volumetric Glowing Energy Orbs along 3D Glass Conduits */}
          <g className="layer-packets" pointerEvents="none">
            {visiblePackets.map((pkt) => {
              const st = PACKET_STYLE[pkt.type]
              return (
                <g key={pkt.id}>
                  <circle cx={pkt.x} cy={pkt.y} r="11.5" fill={st.glow} filter="url(#blur-sm)" />
                  {pkt.trail.map((pt, i) => (
                    <circle
                      key={i}
                      cx={pt.x}
                      cy={pt.y}
                      r={Math.max(1.4, 3.6 - i * 0.6)}
                      fill={st.fill}
                      opacity={Math.max(0.14, 0.56 - i * 0.11)}
                    />
                  ))}
                  {st.shape === 'square' ? (
                    <g>
                      <rect
                        x={pkt.x - 5.2}
                        y={pkt.y - 5.2}
                        width="10.4"
                        height="10.4"
                        rx="2.6"
                        fill={st.fill}
                        stroke={st.stroke}
                        strokeWidth="1.4"
                      />
                      <circle cx={pkt.x - 1.6} cy={pkt.y - 1.6} r="1.4" fill="#ffffff" opacity="0.85" />
                    </g>
                  ) : (
                    <g>
                      <circle
                        cx={pkt.x}
                        cy={pkt.y}
                        r="5.4"
                        fill={st.fill}
                        stroke={st.stroke}
                        strokeWidth="1.4"
                      />
                      <circle cx={pkt.x - 1.7} cy={pkt.y - 1.7} r="1.7" fill="#ffffff" opacity="0.9" />
                    </g>
                  )}
                </g>
              )
            })}

            {arrivalFx.map((fx) => (
              <g key={fx.id} transform={`translate(${fx.x}, ${fx.y})`}>
                {fx.kind === 'ok' ? (
                  <g>
                    <circle
                      r="5.5"
                      fill="none"
                      stroke="var(--olive)"
                      strokeWidth="2.2"
                      className="anim-fx-ok"
                    />
                    <g stroke="var(--olive)" strokeWidth="1.5" strokeLinecap="round" className="anim-spark-burst">
                      <line x1="-9" y1="-9" x2="-5.5" y2="-5.5" />
                      <line x1="9" y1="-9" x2="5.5" y2="-5.5" />
                      <line x1="-9" y1="9" x2="-5.5" y2="5.5" />
                      <line x1="9" y1="9" x2="5.5" y2="5.5" />
                    </g>
                  </g>
                ) : (
                  <g>
                    <circle
                      r="11.5"
                      fill="none"
                      stroke="#fcf9f2"
                      strokeWidth="3.2"
                      className="anim-impact-frame"
                    />
                    <g className="anim-fx-fail">
                      <circle r="7" fill="var(--coral)" stroke="#541712" strokeWidth="1.4" />
                      <path
                        d="M -3.2 -3.2 L 3.2 3.2 M 3.2 -3.2 L -3.2 3.2"
                        stroke="#ffffff"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </g>
                  </g>
                )}
              </g>
            ))}
          </g>

          {/* Zero-Overlap Micro-Icon Pills (ONLY for Crowd/Laptop, DBs, Status Badges, and Edge Labels!) */}
          <g className="layer-over" pointerEvents="none">
            {layout.nodes.map(({ node, captionBox, badgeBox, badgeText, hasInBlockTitle }) => {
              const isDimmed = node.status === 'dimmed' && selectedNodeId !== node.id
              return (
                <g key={`over-${node.id}`} opacity={isDimmed ? 0.42 : 1}>
                  {hasInBlockTitle ? (
                    /* Clean minimal sublabel only (title is already crisply inside the 3D top face!) */
                    node.sublabel ? (
                      <text
                        x={node.x}
                        y={captionBox.y + 11}
                        textAnchor="middle"
                        fill="var(--text-secondary)"
                        fontSize="9.3"
                        fontFamily="Inter, sans-serif"
                        fontWeight="500"
                      >
                        {node.sublabel}
                      </text>
                    ) : null
                  ) : (
                    <>
                      <HardShadowPill
                        x={captionBox.x}
                        y={captionBox.y}
                        width={captionBox.width}
                        height={22}
                        lines={[node.label]}
                        bg="var(--svg-pill-bg)"
                        fontSize={9.8}
                        iconKind={
                          node.kind === 'db' || node.kind === 'pages' || node.kind === 'btree'
                            ? 'db'
                            : node.kind === 'ring'
                              ? 'event'
                              : isCrowdClient(node)
                                ? 'users'
                                : isMobileClient(node)
                                  ? 'phone'
                                  : 'laptop'
                        }
                      />
                      {node.sublabel && (
                        <text
                          x={node.x}
                          y={captionBox.y + 34}
                          textAnchor="middle"
                          fill="var(--text-secondary)"
                          fontSize="9.2"
                          fontFamily="Inter, sans-serif"
                          fontWeight="500"
                        >
                          {node.sublabel}
                        </text>
                      )}
                    </>
                  )}

                  {badgeBox && badgeText && (
                    <HardShadowPill
                      x={badgeBox.x}
                      y={badgeBox.y}
                      width={badgeBox.width}
                      height={badgeBox.height}
                      lines={[badgeText]}
                      bg={getPillBgForTone(
                        /CAÍDO|SATURADO|DOWN|SATURATED/.test(badgeText)
                          ? 'coral'
                          : node.tone,
                      )}
                      fontSize={9}
                    />
                  )}
                </g>
              )
            })}

            {layout.edges.map((re) => {
              if (!re.labelBox || re.labelLines.length === 0) return null
              const isActive = activeEdgeIds.includes(re.edge.id)
              return (
                <g
                  key={`elabel-${re.edge.id}`}
                  opacity={isActive ? 1 : 0.9}
                  style={{ transition: 'opacity 200ms ease' }}
                >
                  <HardShadowPill
                    x={re.labelBox.x}
                    y={re.labelBox.y}
                    width={re.labelBox.width}
                    height={re.labelBox.height}
                    lines={re.labelLines}
                    bg={getPillBgForTone(re.edge.type)}
                    fontSize={9.1}
                    iconKind={re.edge.type}
                  />
                </g>
              )
            })}
          </g>
        </svg>
      </div>

      {/* Bottom Controls, Burst Trigger, Legend & Speed (auto-height, rounded bottom, NEVER clips!) */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-b-xl border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-tech text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ec9c55] border border-[#2b2016]" />
            {t('petición')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#79b859] border border-[#1d3414]" />
            {t('respuesta')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#f0b849] border border-[#3a2909]" />
            {t('evento')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#e55a4f] border border-[#541712]" />
            {t('petición fallida')}
          </span>
          <span className="cq-stage-hint items-center gap-1 text-[10px] text-[var(--text-muted)] border-l border-[var(--border-subtle)] pl-3">
            <Sparkles className="h-3 w-3 text-[var(--amber)]" />
            {t('Clic en un bloque para inspeccionarlo')}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {edges.length > 0 && (
            <button
              type="button"
              onClick={triggerBurst}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-mono-tech font-semibold transition-colors cursor-pointer ${
                burstBoost > 0
                  ? 'border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--amber)]'
              }`}
              title={t('Disparar ráfaga de peticiones')}
            >
              <Zap className="h-3 w-3 text-[var(--amber)]" />
              {t('Ráfaga')}
            </button>
          )}

          <div
            className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-0.5"
            role="group"
            aria-label={t('Velocidad de animación')}
          >
            {SPEEDS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeed(sp)}
                className={`rounded px-1.5 py-0.5 text-[10px] font-mono-tech transition-colors cursor-pointer ${
                  speed === sp
                    ? 'bg-[var(--olive-soft)] text-[var(--olive)] font-bold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {sp}×
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-mono-tech text-[var(--text-primary)] hover:border-[var(--olive)] transition-colors cursor-pointer"
            title={t('Repetir animación (R)')}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t('Repetir')}
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-mono-tech text-[var(--text-primary)] hover:border-[var(--olive)] transition-colors cursor-pointer"
            title={t('Pausar / Reanudar tráfico (Space)')}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isPlaying ? t('Pausar') : t('Reanudar')}
          </button>
        </div>
      </div>
    </div>
  )
}
