import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  listDecisions,
  listEvidence,
  listItems,
  readItem,
  readPlan,
  readProgress,
  readWorklogSettings,
  worklogSummary
} from './worklog.js'
import { isOpenRunState, readExperimentSettings } from './runs.js'
import { readPolicy } from './policy.js'
import { summarizePipeline } from './pipeline.js'
import {
  autoArchiveEnabled,
  checkArchitectureCard,
  layoutArchitectureCard,
  listArchitectureCards,
  readArchitectureCard
} from './architecture.js'
import { listRuns } from './experiment.js'
import { literaturePayload } from './literature.js'
import { deliveryNeedsNativeOpen } from './open.js'
import { checkGitAllowedScope, checkGitScope, docsNamingIssues } from './scope.js'

const OPEN_ITEM_STATUSES = new Set(['todo', 'in_progress', 'in_review', 'blocked'])

function readTextSafe(file) {
  try {
    return fs.readFileSync(file, 'utf8')
  } catch {
    return ''
  }
}

function scanDesignDocs(root) {
  const designs = []
  try {
    const dir = path.join(root, 'docs', 'design')
    for (const name of fs.readdirSync(dir).filter((entry) => entry.endsWith('.md')).sort()) {
      const file = path.join(dir, name)
      const question = readTextSafe(file).match(/##+\s*Question\s*\n+([^\n]+)/i)
      designs.push({
        name,
        updated: fs.statSync(file).mtime.toISOString(),
        question: question === null ? '' : question[1].trim().slice(0, 160)
      })
    }
  } catch {}
  return designs
}

function buildActivity(root, items, limit = 30) {
  const events = []
  for (const line of readProgress(root, 40)) {
    const match = line.match(/^-\s+(\S+)\s+·\s+([^·]+?)(?:\s+·\s+([^·]+?))?\s+·\s+(.+)$/)
    if (!match) continue
    events.push({
      type: 'progress',
      at: match[1],
      ref: match[2].trim(),
      by: match[3] ? match[3].trim() : '',
      summary: match[4].trim()
    })
  }
  for (const d of listDecisions(root, 20)) {
    events.push({
      type: 'decision',
      at: d.at || '',
      ref: d.commit || 'decision',
      by: d.by || '',
      summary: d.decision + (d.reason ? ` — ${d.reason}` : '')
    })
  }
  for (const e of listEvidence(root, 20)) {
    events.push({
      type: 'evidence',
      at: e.at || '',
      ref: e.source || 'evidence',
      by: e.by || '',
      summary: e.claim
    })
  }
  for (const item of items) {
    for (const h of Array.isArray(item.history) ? item.history : []) {
      events.push({
        type: 'status',
        at: h.at || '',
        ref: item.id,
        by: h.by || '',
        summary: `${h.from || 'new'} -> ${h.to}`
      })
    }
  }
  events.sort((a, b) => String(b.at).localeCompare(String(a.at)))
  return events.slice(0, limit)
}

function filterSince(rows, sinceMs) {
  if (!Number.isFinite(sinceMs)) return rows
  return rows.filter((row) => {
    const raw = typeof row === 'string' ? row.match(/^-\s+(\S+)/)?.[1] : row?.at || row?.updated || ''
    const ms = raw ? Date.parse(raw) : NaN
    return Number.isNaN(ms) ? true : ms >= sinceMs
  })
}

function lastActivityOf(item) {
  const events = Array.isArray(item.history) ? item.history.map((entry) => entry.at) : []
  return [item.created, ...events].filter((stamp) => typeof stamp === 'string' && stamp !== '').sort().at(-1) ?? ''
}

/**
 * 100% compatible superset of dsh-research-team-preset's `buildPanelState(root)`.
 * Strictly read-only: never writes files or acquires locks.
 */
export function buildDashboardState(root) {
  const now = Date.now()
  const worklogPlan = readPlan(root)
  const plan = {
    objective: worklogPlan.objective,
    milestone: worklogPlan.milestone,
    active: 'none',
    blocked: 'none',
    next: worklogPlan.next
  }
  const items = listItems(root)
  const statusRank = { blocked: 0, in_review: 1, in_progress: 2, todo: 3, done: 4, canceled: 5 }
  const ordered = [...items].sort((a, b) => {
    const rank = (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9)
    return rank !== 0 ? rank : String(b.updated ?? '').localeCompare(String(a.updated ?? ''))
  })
  const finished = ordered.filter((item) => item.status === 'done' || item.status === 'canceled')
  const cards = ordered.map((item) => ({
    id: item.id,
    title: item.title,
    owner: item.owner,
    status: item.status,
    updated: item.updated,
    next: item.next,
    blocked: item.blocked,
    reason: item.reason,
    summary: item.summary,
    kind: item.kind,
    parent: item.parent,
    created: item.created,
    evidenceCount: Array.isArray(item.evidence) ? item.evidence.length : 0,
    checklistTotal: Array.isArray(item.checklist) ? item.checklist.length : 0,
    checklistDone: Array.isArray(item.checklist) ? item.checklist.filter((entry) => entry.done === true).length : 0,
    architectures: Array.isArray(item.architectures) ? item.architectures : [],
    checklist: Array.isArray(item.checklist) ? item.checklist : [],
    evidence: Array.isArray(item.evidence) ? item.evidence : [],
    base: item.base || '',
    head: item.head || '',
    deliverables: Array.isArray(item.deliverables)
      ? item.deliverables.map((file) => {
          const label = file.label || file.path || file.url
          if (typeof file.url === 'string' && /^https?:\/\//i.test(file.url)) {
            return { label, url: file.url, path: '', kind: 'url', exists: true }
          }
          const abs = path.resolve(root, String(file.path || ''))
          const rel = path.relative(root, abs)
          const inside = rel.length > 0 && !rel.startsWith('..') && !path.isAbsolute(rel)
          const exists = inside && fs.existsSync(abs)
          return {
            label,
            path: file.path,
            kind: 'file',
            exists,
            native: deliveryNeedsNativeOpen(abs),
            address: '',
            url: exists ? pathToFileURL(abs).href : ''
          }
        }).slice(0, 10)
      : []
  }))

  const activeItems = items.filter((item) => item.status === 'in_progress' || item.status === 'in_review')
  const blockedItems = items.filter((item) => item.status === 'blocked')
  if (activeItems.length > 0) plan.active = activeItems.map((item) => item.id).join(', ')
  if (blockedItems.length > 0) plan.blocked = blockedItems.map((item) => item.id).join(', ')

  const selectedRuns = listRuns(root, now)
  const policy = readPolicy(root)
  const settings = readExperimentSettings(root)
  const architectures = listArchitectureCards(root).map((card) => {
    const laid = layoutArchitectureCard(card)
    return { ...card, nodes: laid.nodes, edges: laid.edges, canvas: laid.canvas }
  })
  const literature = literaturePayload(root)
  const pendingHuman = {
    items: cards.filter((c) => c.status === 'in_review' && c.kind === 'gated').map((c) => ({ id: c.id, title: c.title, owner: c.owner })),
    runs: selectedRuns.runs.filter((r) => r.state === 'awaiting_approval').map((r) => ({ name: r.name, resource: r.resource, question: r.question }))
  }

  return {
    policy,
    runtimeInfo: { protocol: 2, stale: false, source: 'research-team-cli' },
    pipeline: summarizePipeline(selectedRuns.runs, policy, now),
    root,
    worklog: plan,
    cards,
    itemsTotal: items.length,
    finishedItems: finished.length,
    runs: selectedRuns.runs,
    ...selectedRuns.meta,
    experimentSettings: settings,
    decisionMode: readWorklogSettings(root).blockedMode,
    autoArchiveArchitectures: autoArchiveEnabled(root),
    designs: scanDesignDocs(root).slice(0, 12),
    architectures,
    literature,
    activity: buildActivity(root, items, 30),
    pendingHuman
  }
}

export function buildState(root) {
  const panel = buildDashboardState(root)
  return {
    worklog: worklogSummary(root),
    policy: panel.policy,
    pipeline: panel.pipeline,
    runtimeInfo: panel.runtimeInfo,
    runs: panel.runs,
    runsTotal: panel.runsTotal,
    openRunsTotal: panel.openRunsTotal,
    finishedRunsTotal: panel.finishedRunsTotal,
    finishedRunsShown: panel.finishedRunsShown,
    designs: panel.designs,
    architectures: panel.architectures,
    decisions: listDecisions(root, 5),
    progress: readProgress(root, 20),
    literatureCount: panel.literature.count,
    pendingHuman: panel.pendingHuman
  }
}

/**
 * Single-call context resume brief for any agent entering or re-entering a workspace.
 * Strictly read-only.
 */
export function buildResume(root, { compact = false, since = '', item = '' } = {}) {
  const hasWorkspace = fs.existsSync(path.join(root, '.research'))
  const sinceMs = since ? Date.parse(since) : NaN
  const plan = readPlan(root)
  const items = listItems(root)
  const openItems = items.filter((entry) => OPEN_ITEM_STATUSES.has(entry.status))
  const doneCount = items.length - openItems.length
  const selectedRuns = listRuns(root)
  const openRuns = selectedRuns.runs.filter((r) => isOpenRunState(r.state))
  const policy = readPolicy(root)
  const pipeline = summarizePipeline(selectedRuns.runs, policy)
  const archs = listArchitectureCards(root)
    .filter((c) => !c.archived)
    .map((c) => ({ id: c.id, title: c.title, group: c.group, version: c.version ?? 1 }))
  const decisions = filterSince(listDecisions(root, compact ? 5 : 12), sinceMs)
  const evidence = filterSince(listEvidence(root, compact ? 5 : 12), sinceMs)
  const progress = filterSince(readProgress(root, compact ? 8 : 20), sinceMs)
  const decisionMode = readWorklogSettings(root).blockedMode
  const experimentSettings = readExperimentSettings(root)
  const pendingHuman = {
    items: openItems.filter((i) => i.status === 'in_review' && i.kind === 'gated').map((i) => ({ id: i.id, title: i.title, owner: i.owner })),
    runs: openRuns.filter((r) => r.state === 'awaiting_approval').map((r) => ({ name: r.name, resource: r.resource }))
  }
  const focusedItem = item ? readItem(root, item) ?? null : null

  const summaryLines = []
  if (!hasWorkspace) {
    summaryLines.push('No .research/ workspace found yet. Run `rsteam init --objective "..."` when starting substantive research.')
  } else {
    summaryLines.push(`Objective: ${plan.objective || '(unset)'}`)
    if (plan.milestone) summaryLines.push(`Milestone: ${plan.milestone}`)
    if (plan.next) summaryLines.push(`Next: ${plan.next}`)
    summaryLines.push(`Items: ${openItems.length} open (${items.length} total, ${doneCount} closed) · Decision mode: ${decisionMode}`)
    summaryLines.push(`Runs: ${openRuns.length} open / ${selectedRuns.meta.runsTotal} total · Approval mode: ${experimentSettings.approval}`)
    if (pendingHuman.items.length || pendingHuman.runs.length) {
      summaryLines.push(`Pending human action: ${pendingHuman.items.length} gated item(s), ${pendingHuman.runs.length} run approval(s)`)
    }
    for (const r of pipeline.resources) {
      if (r.dispatch) summaryLines.push(`Resource ${r.resource}: ready to dispatch "${r.dispatch}"`)
      else if (r.gap > 0) summaryLines.push(`Resource ${r.resource}: ${r.running} running, queue ${r.ready}/${r.target} (shortfall ${r.gap})`)
    }
  }

  return {
    root,
    initialized: hasWorkspace,
    plan,
    decisionMode,
    experimentSettings,
    policy,
    pipeline,
    items: compact
      ? openItems.map((i) => ({ id: i.id, title: i.title, status: i.status, kind: i.kind, owner: i.owner, parent: i.parent, next: i.next, blocked: i.blocked }))
      : openItems,
    itemsTotal: items.length,
    closedItemsTotal: doneCount,
    focusedItem,
    runs: compact ? openRuns.map((r) => ({ name: r.name, state: r.state, approval: r.approval, resource: r.resource, prepared: r.prepared })) : openRuns,
    runsTotal: selectedRuns.meta.runsTotal,
    openRunsTotal: selectedRuns.meta.openRunsTotal,
    finishedRunsTotal: selectedRuns.meta.finishedRunsTotal,
    architectures: archs,
    decisions,
    evidence,
    progress,
    pendingHuman,
    summaryLines
  }
}

/**
 * Pure read-only dispatch view for ACP / Orchestrator schedulers.
 */
export function buildNext(root, { role = '', resource = '' } = {}) {
  const filterRole = String(role ?? '').trim().toLowerCase()
  const filterResource = String(resource ?? '').trim()
  const items = listItems(root)
  const itemById = new Map(items.map((i) => [i.id, i]))
  const matchesRole = (item) => !filterRole || String(item.owner ?? '').toLowerCase() === filterRole

  const dispatchItems = items
    .filter((item) => item.status === 'todo' && matchesRole(item))
    .map((item) => {
      const parent = item.parent ? itemById.get(item.parent) : undefined
      return {
        id: item.id,
        title: item.title,
        kind: item.kind,
        owner: item.owner || 'unassigned',
        parent: item.parent || '',
        parentStatus: parent?.status || '',
        next: item.next || '',
        created: item.created || ''
      }
    })
    .sort((a, b) => {
      // Steps of active parents come first
      const rank = (x) => (x.parent && x.parentStatus === 'in_progress' ? 0 : x.kind === 'internal' ? 1 : 2)
      return rank(a) - rank(b) || String(a.created).localeCompare(String(b.created))
    })

  const activeItems = items
    .filter((item) => item.status === 'in_progress' && matchesRole(item))
    .map((item) => ({
      id: item.id,
      title: item.title,
      owner: item.owner || '',
      kind: item.kind,
      parent: item.parent || '',
      next: item.next || '',
      lastActivity: lastActivityOf(item)
    }))

  const inReview = items.filter((item) => item.status === 'in_review' && matchesRole(item))
  const needsHumanAcceptance = inReview.filter((item) => item.kind === 'gated').map((i) => ({ id: i.id, title: i.title, owner: i.owner }))
  const needsScientificReview = inReview.map((i) => ({ id: i.id, title: i.title, owner: i.owner, kind: i.kind, base: i.base, head: i.head }))

  const blockedItems = items
    .filter((item) => item.status === 'blocked' && matchesRole(item))
    .map((item) => ({ id: item.id, title: item.title, owner: item.owner, blocked: item.blocked }))

  const selectedRuns = listRuns(root)
  const policy = readPolicy(root)
  const pipeline = summarizePipeline(selectedRuns.runs, policy)
  const resourceRows = pipeline.resources.filter((r) => !filterResource || r.resource === filterResource)

  const dispatchRuns = resourceRows
    .filter((r) => r.dispatch !== '')
    .map((r) => ({ resource: r.resource, run: r.dispatch, approved: r.approved, ready: r.ready }))
  const shortfalls = resourceRows
    .filter((r) => r.gap > 0)
    .map((r) => ({ resource: r.resource, running: r.running, ready: r.ready, target: r.target, gap: r.gap, blocked: r.blocked }))
  const approvalRuns = selectedRuns.runs
    .filter((r) => r.state === 'awaiting_approval' && (!filterResource || r.resource === filterResource))
    .map((r) => ({ name: r.name, resource: r.resource, question: r.question, budget: r.budget }))

  const recommendedActions = []
  for (const r of dispatchRuns) {
    recommendedActions.push({
      type: 'dispatch_run',
      action: 'run',
      id: r.run,
      role: 'runner',
      resource: r.resource,
      summary: `Check and start approved run "${r.run}" on ${r.resource}`
    })
  }
  for (const item of dispatchItems) {
    recommendedActions.push({
      type: 'dispatch_item',
      action: 'agent',
      id: item.id,
      role: item.owner,
      summary: `Assign ${item.id} (${item.owner}): ${item.title}`
    })
  }
  for (const item of needsHumanAcceptance) {
    recommendedActions.push({
      type: 'human_accept_item',
      action: 'human_approval',
      id: item.id,
      summary: `Await human acceptance for gated item "${item.id}"`
    })
  }
  for (const r of approvalRuns) {
    recommendedActions.push({
      type: 'human_approve_run',
      action: 'human_approval',
      id: r.name,
      resource: r.resource,
      summary: `Await human approval for run "${r.name}"`
    })
  }
  for (const item of blockedItems) {
    recommendedActions.push({
      type: 'resolve_blocker',
      action: 'pause_and_review',
      id: item.id,
      role: item.owner,
      summary: `Blocked (${item.id}): ${item.blocked}`
    })
  }

  return {
    root,
    decisionMode: readWorklogSettings(root).blockedMode,
    approvalMode: readExperimentSettings(root).approval,
    dispatchItems,
    activeItems,
    reviewItems: { needsScientificReview, needsHumanAcceptance },
    blockedItems,
    dispatchRuns,
    shortfalls,
    approvalRuns,
    pipeline,
    recommendedActions
  }
}

/**
 * Pure read-only verification packet combining scope check, docs naming check,
 * linked architecture card audits, deliverable existence, and checklist/evidence checks.
 */
export async function buildVerify(root, { item: itemId, role, base, head, paths, allow } = {}) {
  const blockingIssues = []
  const warnings = []
  const item = itemId ? readItem(root, itemId) : undefined
  if (itemId && !item) {
    return { error: `no work item "${itemId}"` }
  }

  const effectiveRole = role || item?.owner || ''
  const effectiveBase = base || item?.base || ''
  const effectiveHead = head || item?.head || 'HEAD'

  let scope = null
  let naming = []
  const explicitAllow = Array.isArray(allow)
  const hasChangedPaths = (Array.isArray(paths) && paths.length > 0) || Boolean(effectiveBase)
  if ((explicitAllow || effectiveRole) && hasChangedPaths) {
    let result
    if (explicitAllow) {
      result = await checkGitAllowedScope(root, { allow, paths, base: effectiveBase, head: effectiveHead })
    } else if (effectiveRole === 'self') {
      warnings.push(
        'scope check skipped: single-researcher (owner=self) items need explicit --allow path prefixes to check write scope.'
      )
      result = null
    } else {
      result = await checkGitScope(root, { role: effectiveRole, paths, base: effectiveBase, head: effectiveHead })
    }
    if (result === null) {
      // Already recorded the missing explicit allow-list above.
    } else if (result.error) {
      warnings.push(`scope check skipped: ${result.error}`)
    } else {
      scope = result
      naming = result.naming ?? []
      if (!result.ok) {
        blockingIssues.push({
          code: 'SCOPE_VIOLATION',
          message: result.mode === 'lite'
            ? `Changed ${result.violations.length} file(s) outside the explicit allowed path prefixes`
            : `Role "${effectiveRole}" changed ${result.violations.length} file(s) outside its write envelope`,
          files: result.violations
        })
      }
    }
  } else if (Array.isArray(paths) && paths.length > 0) {
    const designIds = []
    try {
      for (const name of fs.readdirSync(path.join(root, '.research', 'designs'))) {
        if (name.endsWith('.json')) designIds.push(name.slice(0, -5))
      }
    } catch {}
    naming = docsNamingIssues(paths, designIds)
  }

  const deliverables = []
  if (item) {
    for (const d of item.deliverables ?? []) {
      if (d.url && /^https?:\/\//i.test(d.url)) {
        deliverables.push({ label: d.label || d.url, url: d.url, kind: 'url', exists: true })
        continue
      }
      const abs = path.resolve(root, String(d.path || ''))
      const rel = path.relative(root, abs)
      const inside = rel.length > 0 && !rel.startsWith('..') && !path.isAbsolute(rel)
      const exists = inside && fs.existsSync(abs)
      deliverables.push({ label: d.label || d.path, path: d.path, kind: 'file', exists, inside })
      if (!exists) {
        blockingIssues.push({
          code: 'MISSING_DELIVERABLE',
          message: `Deliverable not found inside project: ${d.path}`
        })
      }
    }

    const openSteps = listItems(root).filter(
      (entry) => entry.parent === item.id && entry.status !== 'done' && entry.status !== 'canceled'
    )
    if (openSteps.length > 0 && item.kind === 'gated') {
      blockingIssues.push({
        code: 'OPEN_CHILD_STEPS',
        message: `Gated item "${item.id}" still has ${openSteps.length} open step(s): ${openSteps.map((s) => s.id).join(', ')}`
      })
    }
    const hasEvidence =
      (item.evidence ?? []).length > 0 ||
      (item.checklist ?? []).some((entry) => entry.done === true && String(entry.note ?? '').trim() !== '')
    if (!hasEvidence && item.kind === 'gated') {
      warnings.push('No evidence entry or noted completed checklist item recorded yet.')
    }
  }

  const architectures = []
  const archIds = item ? item.architectures ?? [] : []
  for (const id of archIds) {
    const card = readArchitectureCard(root, id)
    if (!card) {
      blockingIssues.push({ code: 'MISSING_ARCHITECTURE', message: `Linked architecture card "${id}" is missing` })
      architectures.push({ id, ok: false, error: 'missing' })
      continue
    }
    if (card.archived === true) {
      warnings.push(`Linked architecture card "${id}" is archived.`)
    }
    const audit = checkArchitectureCard(card)
    architectures.push({ id, version: card.version ?? 1, archived: card.archived === true, ok: audit.ok, issues: audit.issues })
    if (!audit.ok) {
      warnings.push(`Architecture card "${id}" has ${audit.issues.length} layout issue(s).`)
    }
  }

  for (const issue of naming) {
    warnings.push(`naming: ${issue}`)
  }

  return {
    ok: blockingIssues.length === 0,
    root,
    item: item ? { id: item.id, title: item.title, status: item.status, kind: item.kind, owner: item.owner, base: item.base, head: item.head } : null,
    scope,
    naming,
    deliverables,
    architectures,
    blockingIssues,
    warnings
  }
}
