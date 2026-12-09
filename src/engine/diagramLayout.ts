import type { DiagramEdge, DiagramNode } from '../data/types'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

export interface ResolvedNodeLayout {
  node: DiagramNode
  bodyBox: Rect
  captionBox: Rect
  badgeBox: Rect | null
  badgeText?: string
  hasInBlockTitle: boolean
}

export interface ResolvedEdgeLayout {
  edge: DiagramEdge
  start: Point
  control: Point
  end: Point
  waypoints: Point[]
  pathD: string
  labelBox: Rect | null
  labelLines: string[]
  isPaired: boolean
}

export interface ViewBoxRect {
  x: number
  y: number
  width: number
  height: number
}

export interface DiagramLayout {
  nodes: ResolvedNodeLayout[]
  edges: ResolvedEdgeLayout[]
  viewBox: ViewBoxRect
}

export function rectsOverlap(a: Rect, b: Rect, pad = 4): boolean {
  return (
    a.x - pad < b.x + b.width &&
    a.x + a.width + pad > b.x &&
    a.y - pad < b.y + b.height &&
    a.y + a.height + pad > b.y
  )
}

/** Measure pill size dynamically for JetBrains Mono bold labels */
export function measurePill(
  text: string,
  fontSize = 10,
  paddingX = 18,
  minWidth = 54,
  iconExtra = 0,
): { width: number; height: number; lines: string[] } {
  const trimmed = text.trim()
  let lines: string[] = [trimmed]
  if (trimmed.length > 20 && trimmed.includes(' ')) {
    const words = trimmed.split(' ')
    const mid = Math.ceil(trimmed.length / 2)
    let bestSplit = 1
    let bestDiff = Infinity
    let acc = 0
    for (let i = 0; i < words.length - 1; i++) {
      acc += words[i].length + (i > 0 ? 1 : 0)
      const diff = Math.abs(acc - mid)
      if (diff < bestDiff) {
        bestDiff = diff
        bestSplit = i + 1
      }
    }
    lines = [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')]
  }

  const maxChars = Math.max(...lines.map((l) => l.length))
  const charWidth = fontSize * 0.64
  const width = Math.max(minWidth, Math.ceil(maxChars * charWidth + paddingX + iconExtra))
  const height = lines.length > 1 ? 32 : 22
  return { width, height, lines }
}

/** Build a smooth rounded-corner SVG path string from a polyline of waypoints */
function buildRoundedPolylinePath(pts: Point[], radius = 11): string {
  if (pts.length < 2) return ''
  if (pts.length === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`
  }

  const parts: string[] = [`M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`]

  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1]
    const curr = pts[i]
    const next = pts[i + 1]

    const v1x = prev.x - curr.x
    const v1y = prev.y - curr.y
    const len1 = Math.hypot(v1x, v1y) || 1

    const v2x = next.x - curr.x
    const v2y = next.y - curr.y
    const len2 = Math.hypot(v2x, v2y) || 1

    const r = Math.min(radius, len1 * 0.42, len2 * 0.42)
    const pA: Point = { x: curr.x + (v1x / len1) * r, y: curr.y + (v1y / len1) * r }
    const pB: Point = { x: curr.x + (v2x / len2) * r, y: curr.y + (v2y / len2) * r }

    parts.push(`L ${pA.x.toFixed(1)} ${pA.y.toFixed(1)}`)
    parts.push(
      `Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${pB.x.toFixed(1)} ${pB.y.toFixed(1)}`,
    )
  }

  const last = pts[pts.length - 1]
  parts.push(`L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`)
  return parts.join(' ')
}

/** Evaluate point along a multi-segment polyline at normalized t in [0, 1] */
export function evalPolylinePath(pts: Point[], t: number): Point {
  if (pts.length === 0) return { x: 0, y: 0 }
  if (pts.length === 1) return pts[0]

  const clamped = Math.max(0, Math.min(1, t))
  const segLengths: number[] = []
  let total = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y)
    segLengths.push(d)
    total += d
  }
  if (total === 0) return pts[0]

  let targetDist = clamped * total
  for (let i = 0; i < segLengths.length; i++) {
    const len = segLengths[i]
    if (targetDist <= len || i === segLengths.length - 1) {
      const localT = len > 0 ? targetDist / len : 0
      return {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * localT,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * localT,
      }
    }
    targetDist -= len
  }
  return pts[pts.length - 1]
}

export function quadBezierPoint(p0: Point, p1: Point, p2: Point, t: number): Point {
  const mt = 1 - t
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  }
}

export function isPrismInBlockNode(kind: DiagramNode['kind']): boolean {
  return (
    kind !== 'client' &&
    kind !== 'dns' &&
    kind !== 'lb' &&
    kind !== 'cdn' &&
    kind !== 'api' &&
    kind !== 'service' &&
    kind !== 'cache' &&
    kind !== 'db' &&
    kind !== 'pages' &&
    kind !== 'btree' &&
    kind !== 'ring'
  )
}

function getNodeRadius(kind: DiagramNode['kind']): { rx: number; ry: number } {
  if (kind === 'client') return { rx: 64, ry: 38 }
  if (kind === 'pages') return { rx: 78, ry: 36 }
  if (kind === 'btree') return { rx: 72, ry: 40 }
  if (kind === 'ring') return { rx: 66, ry: 38 }
  if (kind === 'db') return { rx: 42, ry: 34 }
  return { rx: 60, ry: 40 }
}

function trimEndpoints(fromNode: DiagramNode, toNode: DiagramNode): { start: Point; end: Point } {
  const dx = toNode.x - fromNode.x
  const dy = toNode.y - fromNode.y
  const dist = Math.hypot(dx, dy) || 1
  const ux = dx / dist
  const uy = dy / dist

  const rFrom = getNodeRadius(fromNode.kind)
  const rTo = getNodeRadius(toNode.kind)

  const padFrom = Math.min(dist * 0.34, Math.hypot(ux * rFrom.rx, uy * rFrom.ry) + 6)
  const padTo = Math.min(dist * 0.34, Math.hypot(ux * rTo.rx, uy * rTo.ry) + 8)

  return {
    start: { x: fromNode.x + ux * padFrom, y: fromNode.y + uy * padFrom },
    end: { x: toNode.x - ux * padTo, y: toNode.y - uy * padTo },
  }
}

/**
 * Compute crisp 2:1 isometric rounded-elbow dogleg waypoints:
 * - Paired bidirectional links offset cleanly to opposite sides (+side / -side)
 * - Diagonal/angled links break along clean 2:1 (±0.5 slope) isometric axes
 */
function buildIsometricWaypoints(
  start: Point,
  end: Point,
  nx: number,
  ny: number,
  bend: number,
  isPaired: boolean,
): { waypoints: Point[]; control: Point } {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const dist = Math.hypot(dx, dy) || 1

  const mx = (start.x + end.x) / 2
  const my = (start.y + end.y) / 2
  const control: Point = { x: mx + nx * bend, y: my + ny * bend }

  if (isPaired) {
    // Clean 4-point isometric trapezoid lane (start → elbow1 → elbow2 → end)
    // Guaranteed opposite sides for bidirectional flows with 2:1 angled entry/exit
    const inset = Math.min(34, dist * 0.24)
    const ux = dx / dist
    const uy = dy / dist
    const e1: Point = { x: start.x + ux * inset + nx * bend, y: start.y + uy * inset + ny * bend }
    const e2: Point = { x: end.x - ux * inset + nx * bend, y: end.y - uy * inset + ny * bend }
    return { waypoints: [start, e1, e2, end], control }
  }

  // Single link: if almost already on a 2:1 isometric axis (|dy/dx| ≈ 0.5), keep ultra-clean straight line
  const absSlope = Math.abs(dy) / Math.max(1, Math.abs(dx))
  if (Math.abs(dy) < 10) {
    // Horizontal link: crisp straight architectural connector
    return { waypoints: [start, end], control: { x: mx, y: my } }
  }
  if (Math.abs(absSlope - 0.5) < 0.12) {
    return { waypoints: [start, end], control: { x: mx, y: my } }
  }

  // True 2:1 isometric dogleg: solve start + u*(1, -0.5) + v*(1, +0.5) = end
  // Pick the elbow that keeps the path compact and aligned with the diamond grid!
  const u = (dx - 2 * dy) / 2
  const elbowA: Point = { x: start.x + u, y: start.y - 0.5 * u }
  const v = (dx + 2 * dy) / 2
  const elbowB: Point = { x: start.x + v, y: start.y + 0.5 * v }

  // Choose elbow closer to our preferred bend side
  const dotA = (elbowA.x - mx) * nx + (elbowA.y - my) * ny
  const dotB = (elbowB.x - mx) * nx + (elbowB.y - my) * ny
  const elbow = bend >= 0 ? (dotA >= dotB ? elbowA : elbowB) : dotA <= dotB ? elbowA : elbowB

  // Guard against overly huge elbows on nearly vertical connections
  const maxReach = dist * 0.85
  if (Math.hypot(elbow.x - mx, elbow.y - my) > maxReach) {
    const midY = my + ny * bend * 0.5
    const e1: Point = { x: start.x + dx * 0.25, y: midY }
    const e2: Point = { x: end.x - dx * 0.25, y: midY }
    return { waypoints: [start, e1, e2, end], control: { x: mx, y: midY } }
  }

  return { waypoints: [start, elbow, end], control: elbow }
}

/**
 * Deterministic zero-overlap layout solver for editorial 2:1 isometric diagrams.
 */
export function solveDiagramLayout(
  nodes: DiagramNode[],
  edges: DiagramEdge[],
  liveBadges?: Record<string, string | undefined>,
): DiagramLayout {
  const nodeMap = new Map<string, DiagramNode>()
  for (const n of nodes) nodeMap.set(n.id, n)

  const obstacles: Rect[] = []
  const resolvedNodes: ResolvedNodeLayout[] = []

  // Step 1: Register all node bodies and external captions
  for (const node of nodes) {
    const inBlock = isPrismInBlockNode(node.kind)
    const bodyW =
      node.kind === 'pages'
        ? 160
        : node.kind === 'btree'
          ? 148
          : node.kind === 'ring'
            ? 136
            : node.kind === 'client'
              ? 132
              : node.kind === 'db'
                ? 84
                : 118
    const bodyH = node.kind === 'client' ? 80 : node.kind === 'db' ? 82 : 86
    const bodyBox: Rect = {
      x: node.x - bodyW / 2,
      y: node.y - 44,
      width: bodyW,
      height: bodyH,
    }

    let captionBox: Rect
    if (inBlock) {
      // Title lives cleanly INSIDE the prism top face; only compact sublabel sits neatly underneath
      const subW = node.sublabel ? Math.max(64, Math.ceil(node.sublabel.length * 5.8 + 12)) : 40
      captionBox = {
        x: node.x - subW / 2,
        y: node.y + 42,
        width: subW,
        height: node.sublabel ? 16 : 6,
      }
    } else {
      // Client (crowd/laptop) and DB cylinders render a crisp micro-icon pill underneath
      const cap = measurePill(node.label, 10, 18, 86, 16)
      const subExtra = node.sublabel ? 15 : 0
      const captionWidth = Math.max(
        cap.width,
        node.sublabel ? Math.ceil(node.sublabel.length * 5.6 + 10) : 0,
      )
      captionBox = {
        x: node.x - captionWidth / 2,
        y: node.y + 43,
        width: captionWidth,
        height: 22 + subExtra,
      }
    }

    obstacles.push(bodyBox, captionBox)
    resolvedNodes.push({
      node,
      bodyBox,
      captionBox,
      badgeBox: null,
      hasInBlockTitle: inBlock,
    })
  }

  // Step 2: Place status badges cleanly outside each node (with side fallback for stacked nodes)
  for (const rn of resolvedNodes) {
    const badgeText = liveBadges?.[rn.node.id] ?? rn.node.badge
    if (!badgeText) continue

    const size = measurePill(badgeText, 9.2, 16, 48)
    const baseY = rn.node.y - 70
    let placed: Rect = {
      x: rn.node.x - size.width / 2,
      y: baseY,
      width: size.width,
      height: size.height,
    }

    const shifts = [
      { dx: 0, dy: 0 },
      { dx: 0, dy: -16 },
      { dx: 34, dy: -10 },
      { dx: -34, dy: -10 },
      { dx: 0, dy: -32 },
      { dx: 96, dy: 52 },
      { dx: -96, dy: 52 },
      { dx: 96, dy: 28 },
      { dx: -96, dy: 28 },
      { dx: 102, dy: 72 },
      { dx: -102, dy: 72 },
    ]
    for (const s of shifts) {
      const candidate: Rect = {
        x: rn.node.x - size.width / 2 + s.dx,
        y: baseY + s.dy,
        width: size.width,
        height: size.height,
      }
      if (!obstacles.some((o) => rectsOverlap(candidate, o, 4))) {
        placed = candidate
        break
      }
    }

    rn.badgeBox = placed
    rn.badgeText = badgeText
    obstacles.push(placed)
  }

  // Step 3: Group edges by undirected pair and build crisp 2:1 isometric dogleg paths
  const pairGroups = new Map<string, DiagramEdge[]>()
  for (const edge of edges) {
    const key = [edge.from, edge.to].sort().join('::')
    const list = pairGroups.get(key) ?? []
    list.push(edge)
    pairGroups.set(key, list)
  }

  const resolvedEdges: ResolvedEdgeLayout[] = []

  for (const edge of edges) {
    const fromNode = nodeMap.get(edge.from)
    const toNode = nodeMap.get(edge.to)
    if (!fromNode || !toNode) continue

    const pairKey = [edge.from, edge.to].sort().join('::')
    const siblings = pairGroups.get(pairKey) ?? [edge]
    const pairIndex = siblings.findIndex((e) => e.id === edge.id)
    const isPaired = siblings.length > 1

    const { start, end } = trimEndpoints(fromNode, toNode)

    const canonFrom = edge.from < edge.to ? fromNode : toNode
    const canonTo = edge.from < edge.to ? toNode : fromNode
    const cdx = canonTo.x - canonFrom.x
    const cdy = canonTo.y - canonFrom.y
    const clen = Math.hypot(cdx, cdy) || 1

    let nx = -cdy / clen
    let ny = cdx / clen
    if (ny > 0) {
      nx = -nx
      ny = -ny
    }

    let bend = 0
    if (isPaired) {
      const side = pairIndex % 2 === 0 ? 1 : -1
      const tier = Math.floor(pairIndex / 2)
      bend = side * (26 + tier * 24)
    } else {
      bend = edge.type === 'event' ? -16 : 16
    }

    const { waypoints, control } = buildIsometricWaypoints(start, end, nx, ny, bend, isPaired)
    const pathD = buildRoundedPolylinePath(waypoints, 11)

    let labelBox: Rect | null = null
    let labelLines: string[] = []

    if (edge.label) {
      const measured = measurePill(edge.label, 9.2, 16, 46, 12)
      labelLines = measured.lines

      const preferredSign = bend >= 0 ? 1 : -1
      const candidateParams = [
        { t: 0.5, off: preferredSign * 16 },
        { t: 0.5, off: preferredSign * 28 },
        { t: 0.44, off: preferredSign * 20 },
        { t: 0.56, off: preferredSign * 20 },
        { t: 0.5, off: preferredSign * 42 },
        { t: 0.36, off: preferredSign * 26 },
        { t: 0.64, off: preferredSign * 26 },
        { t: 0.5, off: -preferredSign * 22 },
        { t: 0.5, off: preferredSign * 58 },
        { t: 0.5, off: -preferredSign * 40 },
      ]

      let chosen: Rect | null = null
      for (const cand of candidateParams) {
        const pt = evalPolylinePath(waypoints, cand.t)
        const box: Rect = {
          x: pt.x + nx * cand.off - measured.width / 2,
          y: pt.y + ny * cand.off - measured.height / 2,
          width: measured.width,
          height: measured.height,
        }
        if (!obstacles.some((o) => rectsOverlap(box, o, 5))) {
          chosen = box
          break
        }
      }

      if (!chosen) {
        const pt = evalPolylinePath(waypoints, 0.5)
        for (let step = 64; step <= 148; step += 14) {
          const box: Rect = {
            x: pt.x + nx * preferredSign * step - measured.width / 2,
            y: pt.y + ny * preferredSign * step - measured.height / 2,
            width: measured.width,
            height: measured.height,
          }
          if (!obstacles.some((o) => rectsOverlap(box, o, 4))) {
            chosen = box
            break
          }
        }
        if (!chosen) {
          chosen = {
            x: pt.x + nx * preferredSign * 24 - measured.width / 2,
            y: pt.y + ny * preferredSign * 24 - measured.height / 2,
            width: measured.width,
            height: measured.height,
          }
        }
      }

      labelBox = chosen
      obstacles.push(chosen)
    }

    resolvedEdges.push({
      edge,
      start,
      control,
      end,
      waypoints,
      pathD,
      labelBox,
      labelLines,
      isPaired,
    })
  }

  // Step 4: Compute airy, balanced camera viewBox
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const r of obstacles) {
    minX = Math.min(minX, r.x)
    minY = Math.min(minY, r.y)
    maxX = Math.max(maxX, r.x + r.width)
    maxY = Math.max(maxY, r.y + r.height)
  }

  if (!Number.isFinite(minX)) {
    return {
      nodes: resolvedNodes,
      edges: resolvedEdges,
      viewBox: { x: 0, y: 0, width: 760, height: 400 },
    }
  }

  const padX = 28
  const padY = 22
  let vbW = Math.max(380, maxX - minX + padX * 2)
  let vbH = Math.max(210, maxY - minY + padY * 2)

  const targetRatio = 1.78
  if (vbW / vbH < targetRatio) {
    vbW = vbH * targetRatio
  } else {
    vbH = vbW / targetRatio
  }

  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2

  return {
    nodes: resolvedNodes,
    edges: resolvedEdges,
    viewBox: {
      x: Math.round(centerX - vbW / 2),
      y: Math.round(centerY - vbH / 2),
      width: Math.round(vbW),
      height: Math.round(vbH),
    },
  }
}
