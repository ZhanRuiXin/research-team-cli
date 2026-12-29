import fs from 'node:fs'
import path from 'node:path'
import dagre from '@dagrejs/dagre'
import { ARCH_ACTIVE_MAX, activeArchitectureCount, architectureDir, readArchitectureCard, sanitizeCardId, setArchitectureArchived } from './architecture-store.js'
import { autoArchiveEnabled, finishPendingArchives, removalError, setAutoArchive } from './architecture-life.js'

export {
  ARCH_ACTIVE_MAX,
  architectureDir,
  activeArchitectureCount,
  readArchitectureCard,
  sanitizeCardId,
  setArchitectureArchived,
  autoArchiveEnabled,
  finishPendingArchives,
  removalError,
  setAutoArchive
}

export const ARCH_MAX_NODES = 200
const ARCH_DESC_MAX = 120
export const NODE_KINDS = Object.freeze(['input', 'module', 'output', 'data', 'loss', 'note'])
export const CARD_KINDS = Object.freeze(['method', 'model', 'experiment', 'pipeline'])

function finiteOr(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function clampNumber(value, low, high, fallback) {
  return Math.round(Math.min(high, Math.max(low, finiteOr(value, fallback))))
}

function shortText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function overlongDescriptions(input, previous) {
  const issues = []
  const rawCard = input?.description ?? input?.summary
  const previousCard = previous?.description ?? previous?.summary
  const cardLength = typeof rawCard === 'string' ? Array.from(rawCard.trim()).length : 0
  if (cardLength > ARCH_DESC_MAX && String(rawCard).trim() !== String(previousCard ?? '').trim()) {
    issues.push(`card description is ${cardLength} characters (limit ${ARCH_DESC_MAX})`)
  }
  for (const raw of Array.isArray(input?.nodes) ? input.nodes : []) {
    if (raw === null || typeof raw !== 'object') continue
    const text = raw.description
    if (typeof text !== 'string') continue
    const length = Array.from(text.trim()).length
    if (length <= ARCH_DESC_MAX) continue
    const before = Array.isArray(previous?.nodes)
      ? previous.nodes.find((node) => node !== null && typeof node === 'object' && node.id === raw.id)
      : undefined
    if (text.trim() !== String(before?.description ?? '').trim()) {
      issues.push(`node "${String(raw.id)}" description is ${length} characters (limit ${ARCH_DESC_MAX})`)
    }
  }
  return issues
}

export function missingNodeDescriptions(card) {
  const nodes = Array.isArray(card?.nodes) ? card.nodes : []
  return nodes
    .filter((node) => node !== null && typeof node === 'object' && String(node.description ?? '').trim() === '')
    .map((node) => String(node.id ?? ''))
}

export function normalizeArchitectureCard(input, previous) {
  if (input === null || typeof input !== 'object') return { error: 'card must be an object' }
  const id = sanitizeCardId(input.id ?? previous?.id)
  if (id === undefined) return { error: 'id must match [a-z0-9][a-z0-9_-]{0,63}' }
  const seen = new Set()
  const nodes = []
  for (const raw of Array.isArray(input.nodes) ? input.nodes.slice(0, ARCH_MAX_NODES) : []) {
    if (raw === null || typeof raw !== 'object') continue
    const nodeId = sanitizeCardId(raw.id)
    if (nodeId === undefined || seen.has(nodeId)) return { error: `invalid or duplicate node id: ${String(raw.id)}` }
    seen.add(nodeId)
    nodes.push({
      id: nodeId,
      label: shortText(raw.label, 80) || nodeId,
      description: shortText(raw.description, 200),
      kind: NODE_KINDS.includes(raw.kind) ? raw.kind : 'module',
      x: clampNumber(raw.x, 0, 4000, 40),
      y: clampNumber(raw.y, 0, 4000, 40),
      w: clampNumber(raw.w, 60, 600, 160),
      h: clampNumber(raw.h, 30, 240, 56)
    })
  }
  if (nodes.length === 0) return { error: 'card needs at least one node' }
  const edges = []
  for (const raw of Array.isArray(input.edges) ? input.edges : []) {
    if (raw === null || typeof raw !== 'object' || !seen.has(raw.from) || !seen.has(raw.to)) continue
    if (raw.from === raw.to) continue
    const points = Array.isArray(raw.points)
      ? raw.points
          .filter((point) => point !== null && typeof point === 'object')
          .slice(0, 64)
          .map((point) => ({ x: clampNumber(point.x, 0, 4000, 0), y: clampNumber(point.y, 0, 4000, 0) }))
      : []
    edges.push({ from: String(raw.from), to: String(raw.to), label: shortText(raw.label, 60), points })
  }
  const notes = []
  const rawNotes = Array.isArray(input.notes) ? input.notes : Array.isArray(previous?.notes) ? previous.notes : []
  for (const raw of rawNotes) {
    const body = shortText(raw?.text, 800)
    if (body === '') continue
    notes.push({
      id: sanitizeCardId(raw?.id) ?? `n${notes.length + 1}`,
      text: body,
      targets: Array.isArray(raw?.targets) ? raw.targets.filter((target) => seen.has(target)).slice(0, 20) : [],
      createdAt: typeof raw?.createdAt === 'string' ? raw.createdAt : new Date().toISOString()
    })
  }
  return {
    id,
    title: shortText(input.title ?? previous?.title, 80) || id,
    description: shortText(input.description ?? input.summary ?? previous?.description ?? previous?.summary, 400) || '',
    group: shortText(input.group ?? previous?.group, 24) || '架构',
    kind: CARD_KINDS.includes(input.kind) ? input.kind : previous?.kind ?? 'method',
    archived: previous?.archived === true,
    archivedAt: typeof previous?.archivedAt === 'string' ? previous.archivedAt : '',
    ...(previous?.retirement ? { retirement: previous.retirement } : {}),
    version: (previous?.version ?? 0) + 1,
    updatedAt: new Date().toISOString(),
    canvas: {
      width: clampNumber(input.canvas?.width, 320, 4000, 520),
      height: clampNumber(input.canvas?.height, 200, 4000, 300)
    },
    nodes,
    edges,
    notes
  }
}

export const ARCH_NODE_GAP = 24

export const ARCH_NODE_TEXT = {
  fontSize: 14,
  padX: 12,
  minW: 96,
  maxW: 220,
  lineH: 18,
  minH: 42,
  descFont: 12.5,
  descLineH: 16,
  descGap: 3,
  descMaxLines: 3,
  badgeH: 16,
  badgeGap: 3
}

export function measureLabelWidth(label) {
  let width = 0
  for (const char of String(label ?? '')) width += /[\u3400-\u9fff]/.test(char) ? ARCH_NODE_TEXT.fontSize : ARCH_NODE_TEXT.fontSize * 0.55
  return width
}

export function wrapArchText(value, limit, fontSize) {
  const widthOf = (text) => {
    let total = 0
    for (const char of String(text)) total += /[\u3400-\u9fff]/.test(char) ? fontSize : fontSize * 0.55
    return total
  }
  const words = []
  let buffer = ''
  for (const char of String(value ?? '')) {
    if (/[\u3400-\u9fff]/.test(char) || char === ' ') {
      if (buffer !== '') {
        words.push(buffer)
        buffer = ''
      }
      words.push(char)
    } else buffer += char
  }
  if (buffer !== '') words.push(buffer)
  const lines = []
  let line = ''
  let width = 0
  for (const word of words) {
    const advance = widthOf(word)
    if (word !== ' ' && width > 0 && width + advance > limit) {
      lines.push(line.trimEnd())
      line = ''
      width = 0
    }
    line += word
    width += advance
    while (width > limit && line.length > 1) {
      const chars = [...line]
      let keep = ''
      let used = 0
      for (const char of chars) {
        const size = /[\u3400-\u9fff]/.test(char) ? fontSize : fontSize * 0.55
        if (used + size > limit && keep !== '') break
        keep += char
        used += size
      }
      lines.push(keep.trimEnd())
      line = line.slice(keep.length)
      width = widthOf(line)
    }
  }
  lines.push(line.trimEnd())
  return lines.length === 0 ? [''] : lines
}

export function wrapNodeLabel(label, width = ARCH_NODE_TEXT.maxW - ARCH_NODE_TEXT.padX * 2) {
  return wrapArchText(label, Math.max(24, width), ARCH_NODE_TEXT.fontSize)
}

export function architectureNodeBox(node) {
  const label = String(node?.label ?? '')
  const w = Math.min(ARCH_NODE_TEXT.maxW, Math.max(ARCH_NODE_TEXT.minW, Math.ceil(measureLabelWidth(label) + ARCH_NODE_TEXT.padX * 2)))
  const lines = wrapNodeLabel(label, w - ARCH_NODE_TEXT.padX * 2)
  const description = String(node?.description ?? '').trim()
  const descriptionLines = description === ''
    ? []
    : wrapArchText(description, Math.max(24, w - ARCH_NODE_TEXT.padX * 2), ARCH_NODE_TEXT.descFont)
  const visible = Math.min(2, lines.length)
  const visibleDesc = Math.min(ARCH_NODE_TEXT.descMaxLines, descriptionLines.length)
  const descriptionHeight = visibleDesc === 0
    ? 0
    : visibleDesc * ARCH_NODE_TEXT.descLineH + ARCH_NODE_TEXT.descGap
  return {
    w,
    h: Math.max(ARCH_NODE_TEXT.minH, visible * ARCH_NODE_TEXT.lineH + 14 + ARCH_NODE_TEXT.badgeH + ARCH_NODE_TEXT.badgeGap + descriptionHeight),
    lines,
    descriptionLines,
    descriptionTruncated: descriptionLines.length > ARCH_NODE_TEXT.descMaxLines
  }
}

export function measuredBoxes(card) {
  return (Array.isArray(card?.nodes) ? card.nodes : []).map((node) => {
    const box = architectureNodeBox(node)
    return { id: String(node.id), label: String(node.label ?? ''), x: 0, y: 0, w: box.w, h: box.h }
  })
}

function segmentCrosses(a, b) {
  const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x)
  const d1 = cross(a.p1, a.p2, b.p1)
  const d2 = cross(a.p1, a.p2, b.p2)
  const d3 = cross(b.p1, b.p2, a.p1)
  const d4 = cross(b.p1, b.p2, a.p2)
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
}

function segmentTouchesBox(a, b, box) {
  let low = 0
  let high = 1
  const dx = b.x - a.x
  const dy = b.y - a.y
  const p = [-dx, dx, -dy, dy]
  const q = [a.x - box.x, box.x + box.w - a.x, a.y - box.y, box.y + box.h - a.y]
  for (let i = 0; i < 4; i += 1) {
    if (p[i] === 0) {
      if (q[i] < 0) return false
      continue
    }
    const ratio = q[i] / p[i]
    if (p[i] < 0) {
      if (ratio > high) return false
      if (ratio > low) low = ratio
    } else {
      if (ratio < low) return false
      if (ratio < high) high = ratio
    }
  }
  return high > low
}

export function checkArchitectureCard(card) {
  const issues = []
  const laid = layoutArchitectureCard(card)
  const placed = new Map(laid.nodes.map((node) => [node.id, node]))
  const boxes = measuredBoxes(card).map((box) => {
    const node = placed.get(box.id)
    return { ...box, x: Number(node?.x) || 0, y: Number(node?.y) || 0 }
  })
  const byId = new Map(boxes.map((box) => [box.id, box]))
  const canvas = laid.canvas
  for (const box of boxes) {
    if (box.x < 0 || box.y < 0 || box.x + box.w > canvas.width || box.y + box.h > canvas.height) {
      const right = box.x + box.w
      const bottom = box.y + box.h
      issues.push({
        code: 'outside',
        nodes: [box.id],
        message: `"${box.id}" spans x ${box.x}-${right}, y ${box.y}-${bottom}, outside the ${canvas.width}x${canvas.height} canvas; move it inside or enlarge canvas.width/height.`
      })
    }
  }
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i]
      const b = boxes[j]
      const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
      const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
      if (overlapX > -ARCH_NODE_GAP && overlapY > -ARCH_NODE_GAP) {
        const degree = overlapX > 0 && overlapY > 0 ? 'overlap' : 'too close'
        issues.push({
          code: overlapX > 0 && overlapY > 0 ? 'overlap' : 'tight',
          nodes: [a.id, b.id],
          message: `"${a.id}" and "${b.id}" ${degree}: keep at least ${ARCH_NODE_GAP} px between boxes.`
        })
      }
    }
  }
  const edges = Array.isArray(card?.edges) ? card.edges : []
  const segments = edges
    .filter((edge) => byId.has(edge.from) && byId.has(edge.to))
    .map((edge) => {
      const from = byId.get(edge.from)
      const to = byId.get(edge.to)
      return {
        from: edge.from,
        to: edge.to,
        p1: { x: from.x + from.w / 2, y: from.y + from.h / 2 },
        p2: { x: to.x + to.w / 2, y: to.y + to.h / 2 }
      }
    })
  for (let i = 0; i < segments.length; i += 1) {
    for (let j = i + 1; j < segments.length; j += 1) {
      const a = segments[i]
      const b = segments[j]
      if (a.from === b.from || a.from === b.to || a.to === b.from || a.to === b.to) continue
      if (segmentCrosses(a, b)) {
        issues.push({
          code: 'crossing',
          nodes: [a.from, a.to, b.from, b.to],
          message: `edges "${a.from}"->"${a.to}" and "${b.from}"->"${b.to}" cross; reorder the boxes or drop one edge.`
        })
      }
    }
  }
  for (const edge of laid.edges) {
    const points = Array.isArray(edge.points) ? edge.points : []
    for (const box of boxes) {
      if (box.id === edge.from || box.id === edge.to) continue
      const hit = points.some((point, index) => index > 0 && segmentTouchesBox(points[index - 1], point, box))
      if (!hit) continue
      issues.push({
        code: 'edge-node',
        nodes: [edge.from, edge.to, box.id],
        message: `edge "${edge.from}"->"${edge.to}" passes through node "${box.id}"; reorder the boxes or drop the edge.`
      })
      break
    }
  }
  return { ok: issues.length === 0, canvas, nodes: boxes.length, edges: edges.length, issues }
}

function buildDagreLayout(boxes, edges, rankdir) {
  const graph = new dagre.graphlib.Graph({ multigraph: true })
  graph.setGraph({
    rankdir,
    nodesep: 28,
    ranksep: 56,
    edgesep: 20,
    marginx: 24,
    marginy: 24,
    acyclicer: 'greedy',
    ranker: 'network-simplex'
  })
  graph.setDefaultEdgeLabel(() => ({}))
  for (const box of boxes) graph.setNode(box.id, { width: box.w, height: box.h })
  const records = edges.map((edge, index) => {
    const name = `edge-${index}`
    graph.setEdge(edge.from, edge.to, {}, name)
    return { edge, name }
  })
  dagre.layout(graph)
  const placed = new Map()
  for (const box of boxes) {
    const node = graph.node(box.id)
    placed.set(box.id, node === undefined
      ? { x: 0, y: 0 }
      : { x: Math.round(node.x - box.w / 2), y: Math.round(node.y - box.h / 2) })
  }
  const routed = records.map(({ edge, name }) => {
    const route = graph.edge({ v: edge.from, w: edge.to, name })
    const points = Array.isArray(route?.points)
      ? route.points.map((point) => ({ x: Math.round(point.x), y: Math.round(point.y) }))
      : []
    return { ...edge, points }
  })
  const info = graph.graph() || {}
  const right = Math.max(0, ...boxes.map((box) => (placed.get(box.id)?.x ?? 0) + box.w))
  const bottom = Math.max(0, ...boxes.map((box) => (placed.get(box.id)?.y ?? 0) + box.h))
  return {
    placed,
    edges: routed,
    canvas: {
      width: Math.min(4000, Math.max(320, Math.ceil(Math.max(Number(info.width) || 0, right + 24)))),
      height: Math.min(4000, Math.max(200, Math.ceil(Math.max(Number(info.height) || 0, bottom + 24))))
    }
  }
}

export function layoutArchitectureCard(card) {
  const boxes = measuredBoxes(card)
  const ids = new Set(boxes.map((box) => box.id))
  const edges = (Array.isArray(card?.edges) ? card.edges : []).filter((edge) => (
    edge.from !== edge.to && ids.has(edge.from) && ids.has(edge.to)
  ))
  const candidates = [
    { direction: 'LR', layout: buildDagreLayout(boxes, edges, 'LR') },
    { direction: 'TB', layout: buildDagreLayout(boxes, edges, 'TB') }
  ]
  const viewport = { width: 520, height: 320 }
  const target = viewport.width / viewport.height
  const score = (candidate) => {
    const scale = Math.min(
      viewport.width / candidate.layout.canvas.width,
      viewport.height / candidate.layout.canvas.height
    )
    return scale - 0.01 * Math.abs(Math.log((candidate.layout.canvas.width / candidate.layout.canvas.height) / target))
  }
  const LR_PREFERENCE = 0.1
  const best = score(candidates[0]) + LR_PREFERENCE >= score(candidates[1])
    ? candidates[0]
    : candidates[1]
  const original = new Map((Array.isArray(card?.nodes) ? card.nodes : []).map((node) => [
    String(node.id),
    { x: finiteOr(node.x, 0), y: finiteOr(node.y, 0) }
  ]))
  const moved = []
  for (const box of boxes) {
    const point = best.layout.placed.get(box.id) ?? { x: 0, y: 0 }
    const before = original.get(box.id) ?? { x: 0, y: 0 }
    if (before.x !== point.x || before.y !== point.y) moved.push(box.id)
  }
  const nodes = boxes.map((box) => {
    const source = (Array.isArray(card?.nodes) ? card.nodes : []).find((node) => String(node.id) === box.id) ?? box
    const point = best.layout.placed.get(box.id) ?? { x: 0, y: 0 }
    return { ...source, x: point.x, y: point.y, w: box.w, h: box.h }
  })
  return { nodes, canvas: best.layout.canvas, moved, edges: best.layout.edges, direction: best.direction }
}

export function arrangeArchitectureCard(card) {
  return layoutArchitectureCard(card)
}

export function architectureBoxes(card) {
  const laid = layoutArchitectureCard(card)
  const placed = new Map(laid.nodes.map((node) => [node.id, node]))
  return measuredBoxes(card).map((box) => {
    const node = placed.get(box.id)
    return { ...box, x: Number(node?.x) || 0, y: Number(node?.y) || 0 }
  })
}

export function listArchitectureCards(root) {
  const dir = architectureDir(root)
  let names = []
  try {
    names = fs.readdirSync(dir).filter((name) => name.endsWith('.json')).sort()
  } catch {
    return []
  }
  const cards = []
  for (const name of names) {
    const id = name.slice(0, -5)
    if (sanitizeCardId(id) === undefined) continue
    const card = readArchitectureCard(root, id)
    if (card !== undefined) cards.push(card)
  }
  return cards
}

export function saveArchitectureCard(root, input, expectedVersion) {
  const id = sanitizeCardId(input?.id)
  if (id === undefined) return { error: 'id must match [a-z0-9][a-z0-9_-]{0,63}' }
  const previous = readArchitectureCard(root, id)
  if (previous === undefined) {
    const active = activeArchitectureCount(root)
    if (active >= ARCH_ACTIVE_MAX) {
      return {
        error: `Cannot create architecture card "${id}": ${active} active (unarchived) cards already reach the limit of ${ARCH_ACTIVE_MAX}. Archive a stale or superseded card first with \`rsteam arch archive --id <id>\`.`
      }
    }
  }
  if (expectedVersion !== undefined && expectedVersion !== null) {
    const current = previous?.version ?? 0
    if (current !== Number(expectedVersion)) {
      return { error: `version conflict: card "${id}" is at v${current}, reload before saving` }
    }
  }
  const overflow = overlongDescriptions(input, previous)
  if (overflow.length > 0) {
    return { error: `${overflow.join('; ')}. Keep descriptions to ${ARCH_DESC_MAX} characters and move longer detail into notes.` }
  }
  const normalized = normalizeArchitectureCard({ ...input, id }, previous)
  if (normalized.error !== undefined) return normalized
  const laid = layoutArchitectureCard(normalized)
  const next = {
    ...normalized,
    nodes: laid.nodes,
    edges: laid.edges,
    canvas: laid.canvas
  }
  const dir = architectureDir(root)
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `${id}.json`)
  const temp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temp, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  fs.renameSync(temp, file)
  return next
}

export function removeArchitectureCard(root, rawId) {
  const id = sanitizeCardId(rawId)
  if (id === undefined) return { error: 'id must match [a-z0-9][a-z0-9_-]{0,63}' }
  const file = path.join(architectureDir(root), `${id}.json`)
  if (!fs.existsSync(file)) return { error: `No architecture card "${id}".` }
  const error = removalError(root, id)
  if (error) return { error }
  fs.unlinkSync(file)
  return { id, removed: true }
}
