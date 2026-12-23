import fs from 'node:fs'
import path from 'node:path'
import { checks, pipelineParams, readPolicy, registration, stopAssessment } from './policy.js'
import { hasApproval, pipelineFields, runArchitectures, summarizePipeline } from './pipeline.js'
import { finishPendingArchives } from './architecture-life.js'
import {
  CANCELABLE_RUN_STATES,
  TERMINAL_RUN_STATES,
  deriveRunState,
  isOpenRunState,
  readExperimentSettings,
  selectRuns
} from './runs.js'

function readTextFile(file) {
  try {
    return fs.readFileSync(file, 'utf8')
  } catch {
    return ''
  }
}

export function validRunId(value) {
  const id = String(value ?? '')
  return /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(id) ? id : ''
}

function parseRunInstant(value, label) {
  if (value === undefined || value === null || value === '') return {}
  if (typeof value !== 'string') return { error: `${label} must be an ISO 8601 timestamp` }
  const at = Date.parse(value)
  if (Number.isNaN(at)) return { error: `${label} must be an ISO 8601 timestamp, got "${value}"` }
  if (at > Date.now() + 60 * 1000) return { error: `${label} is in the future` }
  return { at }
}

function writeRunManifest(root, id, manifest) {
  const dir = path.join(root, 'runs', id)
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, 'manifest.json')
  const temp = `${file}.tmp-${process.pid}`
  fs.writeFileSync(temp, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  fs.renameSync(temp, file)
  return { ok: true, run: id }
}

export function readRunManifest(root, id) {
  if (!validRunId(id)) return undefined
  const file = path.join(root, 'runs', id, 'manifest.json')
  const text = readTextFile(file)
  if (text === '') return undefined
  try {
    const parsed = JSON.parse(text)
    return parsed !== null && typeof parsed === 'object' ? parsed : undefined
  } catch {
    return undefined
  }
}

/**
 * Canonical scanner for `runs/<id>/manifest.json` shared by startRun, listRuns,
 * dashboard, state, resume, and next. Strictly read-only.
 */
export function listRuns(root, now = Date.now()) {
  const settings = readExperimentSettings(root)
  const runs = []
  try {
    const dir = path.join(root, 'runs')
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue
      const name = entry.name
      const manifest = readTextFile(path.join(dir, name, 'manifest.json'))
      if (manifest === '') continue
      let parsed = {}
      try {
        parsed = JSON.parse(manifest)
      } catch {
        continue
      }
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) continue
      const startedMs = typeof parsed.startedAt === 'string' ? Date.parse(parsed.startedAt) : NaN
      const finishedMs = typeof parsed.finishedAt === 'string' ? Date.parse(parsed.finishedAt) : NaN
      const createdMs = typeof parsed.createdAt === 'string' ? Date.parse(parsed.createdAt) : NaN
      const canceledMs = typeof parsed.canceledAt === 'string' ? Date.parse(parsed.canceledAt) : NaN
      const status = typeof parsed.status === 'string' ? parsed.status : ''
      const state = deriveRunState(parsed, settings)
      const running = state === 'running'
      const measured = running ? now : finishedMs
      let approval
      if (typeof parsed.approval === 'object' && parsed.approval !== null && typeof parsed.approval.state === 'string') {
        approval = parsed.approval.state
      } else {
        approval = settings.approval === 'auto' ? 'auto' : 'pending'
      }
      const text = (value, limit) => {
        if (typeof value !== 'string') return ''
        return value.length > limit ? `${value.slice(0, limit - 1)}…` : value
      }
      runs.push({
        name,
        ...pipelineFields(parsed, settings, isOpenRunState(state) && !running ? root : undefined),
        architectureRefs: Array.isArray(parsed.architectureRefs) ? parsed.architectureRefs : [],
        launchWarning: text(parsed.launchWarning, 2000),
        status,
        state,
        reason: text(parsed.reason, 2000),
        question: text(parsed.question, 2000),
        hypothesis: text(parsed.hypothesis, 2000),
        decisionRule: text(parsed.decisionRule, 2000),
        evidence: text(parsed.evidence, 2000),
        seeds: typeof parsed.seeds === 'string' ? parsed.seeds : '',
        budget: typeof parsed.budget === 'string' ? parsed.budget : '',
        createdAt: Number.isNaN(createdMs) ? '' : new Date(createdMs).toISOString(),
        startedAt: Number.isNaN(startedMs) ? '' : new Date(startedMs).toISOString(),
        finishedAt: Number.isNaN(finishedMs) ? '' : new Date(finishedMs).toISOString(),
        canceledAt: Number.isNaN(canceledMs) ? '' : new Date(canceledMs).toISOString(),
        elapsedMs: Number.isNaN(startedMs) || Number.isNaN(measured) ? 0 : Math.max(0, measured - startedMs),
        running,
        approval
      })
    }
  } catch {}
  return selectRuns(runs)
}

export function registerRun(root, input = {}) {
  const id = validRunId(input.run)
  if (id === '') return { error: 'run id must match [A-Za-z0-9._-]' }
  if (readRunManifest(root, id) !== undefined) return { error: `run "${id}" already exists` }
  const plan = registration(input, readPolicy(root))
  if (plan.error) return plan
  const binding = runArchitectures(root, input.architectures, true)
  if (binding.error) return binding
  if (input.architectures !== undefined) plan.architectureRefs = binding.architectureRefs
  for (const dep of plan.dependsOn) {
    if (typeof dep !== 'string' || !readRunManifest(root, dep)) return { error: 'Unknown dependency; register predecessors first.' }
  }
  const settings = readExperimentSettings(root)
  const auto = settings.approval === 'auto'
  const now = new Date().toISOString()
  const manifest = {
    ...plan,
    pipelineVersion:
      input.op === 'register' ||
      plan.architectureRefs ||
      plan.resource ||
      Object.keys(pipelineParams).some((k) => input[k] !== undefined)
        ? 2
        : 1,
    run: id,
    status: auto ? 'approved' : 'awaiting_approval',
    state: auto ? 'approved' : 'awaiting_approval',
    question: String(input.question ?? ''),
    hypothesis: String(input.hypothesis ?? ''),
    decisionRule: String(input.decisionRule ?? ''),
    seeds: String(input.seeds ?? ''),
    budget: String(input.budget ?? ''),
    createdAt: now,
    approval: auto ? { state: 'auto', at: now, by: 'policy' } : { state: 'pending' }
  }
  writeRunManifest(root, id, manifest)
  return { run: id, state: manifest.state, approval: manifest.approval.state, ...(plan.architectureRefs ? binding : {}) }
}

export function prepareRun(root, input = {}) {
  const id = validRunId(input.run)
  const manifest = readRunManifest(root, id)
  if (!manifest) return { error: 'Unknown experiment' }
  const state = deriveRunState(manifest, readExperimentSettings(root))
  if (!isOpenRunState(state)) return { error: `Cannot prepare ${state} experiment` }
  if (state === 'running' && [...checks, 'blocker', 'architectures'].some((key) => input[key] !== undefined)) {
    return { error: 'A running experiment may update only eta and owner' }
  }
  const previousRefs = manifest.architectureRefs
  const rebind = input.architectures !== undefined
  if (state !== 'running') {
    const binding = runArchitectures(root, rebind ? input.architectures : previousRefs, rebind)
    if (binding.error) return binding
    if (rebind) {
      if (JSON.stringify(previousRefs) !== JSON.stringify(binding.architectureRefs)) manifest.reviewReady = false
      manifest.architectureRefs = binding.architectureRefs
    }
  }
  for (const key of [...checks, 'owner', 'eta', 'blocker']) {
    if (input[key] !== undefined) manifest[key] = input[key]
  }
  manifest.prepared = checks.every((key) => manifest[key] === true) && !String(manifest.blocker ?? '').trim()
  writeRunManifest(root, id, manifest)
  if (rebind && Array.isArray(previousRefs)) return { ...manifest, ...finishPendingArchives(root, previousRefs) }
  return manifest
}

export function checkStop(root, input = {}) {
  const manifest = readRunManifest(root, validRunId(input.run))
  if (!manifest || deriveRunState(manifest, readExperimentSettings(root)) !== 'running') {
    return { error: 'Only running experiments can be checked for termination' }
  }
  return stopAssessment(manifest, input)
}

export function startRun(root, input = {}, checkOnly = false) {
  const id = validRunId(input.run)
  if (id === '') return { error: 'run id must match [A-Za-z0-9._-]' }
  const manifest = readRunManifest(root, id)
  if (manifest === undefined) return { error: `run "${id}" has no manifest; register it first` }
  const settings = readExperimentSettings(root)
  const state = deriveRunState(manifest, settings)
  if (state === 'running') return { error: `run "${id}" is already running` }
  if (TERMINAL_RUN_STATES.has(state)) return { error: `run "${id}" is already ${state}` }
  const reported = parseRunInstant(input.startedAt, 'startedAt')
  if (reported.error !== undefined) return { error: reported.error }
  const approval = typeof manifest.approval === 'object' && manifest.approval !== null ? manifest.approval.state : ''
  if (!hasApproval(manifest, settings)) {
    return { error: `run "${id}" is ${state}; it needs the user's approval before it can start` }
  }
  if (state !== 'approved') return { error: `run "${id}" is ${state}; it needs approval` }
  const binding = runArchitectures(root, manifest.architectureRefs)
  if (binding.error) return binding
  let launchWarning = ''
  const policy = readPolicy(root)
  if (policy.error) return { error: 'Recover project policy before launching.' }
  if (
    manifest.pipelineVersion === 2 ||
    manifest.architectureRefs ||
    manifest.resource ||
    manifest.dependsOn?.length ||
    manifest.blocker ||
    checks.some((key) => key in manifest)
  ) {
    const plan = pipelineFields(manifest)
    if (!plan.prepared) return { error: 'Run is not prepared. Complete code, config, launcher and required review.' }
    for (const dep of plan.dependsOn) {
      const prior = readRunManifest(root, dep)
      if (!prior || deriveRunState(prior, settings) !== 'completed') return { error: `Unmet dependency: ${dep}` }
    }
    if (plan.resource) {
      const pipeline = summarizePipeline(listRuns(root).runs, policy)
      const row = pipeline.resources.find((r) => r.resource === plan.resource)
      if (row?.running) launchWarning = `Resource occupied: ${plan.resource}`
      else if (row?.dispatch !== id) launchWarning = `Not next for ${plan.resource}; check queue: ${row?.dispatch || 'none'}`
      if (launchWarning && (checkOnly || input.reconcile !== true || reported.at === undefined || !input.evidence?.trim())) {
        return { error: launchWarning }
      }
    }
  }
  if (checkOnly) return { run: id, allowed: true }
  const recorded = typeof manifest.startedAt === 'string' && !Number.isNaN(Date.parse(manifest.startedAt)) ? manifest.startedAt : ''
  const startedAt = reported.at !== undefined ? new Date(reported.at).toISOString() : recorded !== '' ? recorded : new Date().toISOString()
  const next = { ...manifest, state: 'running', status: 'running', startedAt }
  if (launchWarning) Object.assign(next, { launchWarning, launchEvidence: input.evidence })
  if (reported.at !== undefined) next.startedAtSource = 'reported'
  else if (typeof manifest.startedAtSource !== 'string' || manifest.startedAtSource === '') next.startedAtSource = 'tool'
  if (approval === 'auto') next.approval = { ...(manifest.approval ?? {}), state: 'auto' }
  writeRunManifest(root, id, next)
  return { run: id, state: 'running', startedAt, ...(launchWarning ? { launchWarning } : {}) }
}

export function finishRun(root, input = {}) {
  const id = validRunId(input.run)
  if (id === '') return { error: 'run id must match [A-Za-z0-9._-]' }
  const state = String(input.state ?? '')
  if (!['completed', 'stopped', 'failed'].includes(state)) {
    return { error: 'state must be completed, stopped or failed' }
  }
  const manifest = readRunManifest(root, id)
  if (manifest === undefined) return { error: `run "${id}" has no manifest` }
  const settings = readExperimentSettings(root)
  const current = deriveRunState(manifest, settings)
  if (TERMINAL_RUN_STATES.has(current)) return { error: `run "${id}" is already ${current}` }
  const reportedStart = parseRunInstant(input.startedAt, 'startedAt')
  if (reportedStart.error !== undefined) return { error: reportedStart.error }
  const reportedEnd = parseRunInstant(input.finishedAt, 'finishedAt')
  if (reportedEnd.error !== undefined) return { error: reportedEnd.error }
  const recorded = typeof manifest.startedAt === 'string' && !Number.isNaN(Date.parse(manifest.startedAt)) ? Date.parse(manifest.startedAt) : NaN
  const startedMs = reportedStart.at !== undefined ? reportedStart.at : recorded
  const finishedMs = reportedEnd.at !== undefined ? reportedEnd.at : Date.now()
  if (!Number.isNaN(startedMs) && finishedMs < startedMs) {
    return { error: `run "${id}": finishedAt is before startedAt` }
  }
  if (state === 'completed' && Number.isNaN(startedMs)) {
    return { error: `run "${id}" has no recorded start; pass startedAt from the launcher log, or close it as stopped` }
  }
  const finishedAt = new Date(finishedMs).toISOString()
  const stop =
    state === 'stopped' && !Number.isNaN(startedMs)
      ? stopAssessment({ ...manifest, startedAt: new Date(startedMs).toISOString() }, input, finishedMs)
      : null
  const next = {
    ...manifest,
    ...(stop ? { stopKind: input.stopKind ?? 'unverified', stopWarning: stop.error ?? '' } : {}),
    state,
    status: state,
    finishedAt,
    reason: String(input.reason ?? ''),
    evidence: String(input.evidence ?? '')
  }
  if (reportedStart.at !== undefined) {
    next.startedAt = new Date(reportedStart.at).toISOString()
    next.startedAtSource = 'reported'
  }
  next.finishedAtSource = reportedEnd.at !== undefined ? 'reported' : 'tool'
  writeRunManifest(root, id, next)
  return {
    run: id,
    state,
    finishedAt,
    ...finishPendingArchives(root, next.architectureRefs),
    ...(next.stopWarning ? { stopWarning: next.stopWarning } : {})
  }
}

export function cancelRun(root, input = {}) {
  const id = validRunId(input.run)
  if (id === '') return { error: 'run id must match [A-Za-z0-9._-]' }
  const manifest = readRunManifest(root, id)
  if (manifest === undefined) return { error: `run "${id}" has no manifest` }
  const state = deriveRunState(manifest, readExperimentSettings(root))
  if (TERMINAL_RUN_STATES.has(state)) return { error: `run "${id}" is already ${state}` }
  if (!CANCELABLE_RUN_STATES.includes(state)) {
    return { error: `run "${id}" is running; record its actual outcome with finish instead` }
  }
  if (typeof manifest.startedAt === 'string' && !Number.isNaN(Date.parse(manifest.startedAt))) {
    return { error: `run "${id}" has a recorded start; record its actual outcome instead` }
  }
  const at = new Date().toISOString()
  const by = typeof input.by === 'string' && input.by.trim() !== '' ? input.by.trim().slice(0, 40) : 'user'
  const previous = typeof manifest.approval === 'object' && manifest.approval !== null ? manifest.approval : {}
  const next = {
    ...manifest,
    state: 'canceled',
    status: 'canceled',
    canceledAt: at,
    canceledBy: by,
    reason: String(input.reason ?? ''),
    approval: {
      ...previous,
      state: 'revoked',
      at,
      by,
      previousState: typeof previous.state === 'string' ? previous.state : ''
    }
  }
  writeRunManifest(root, id, next)
  return { run: id, state: 'canceled', approval: 'revoked', canceledAt: at, ...finishPendingArchives(root, next.architectureRefs) }
}

export function setRunApproval(root, runId, decision) {
  const id = String(runId ?? '')
  if (!/^[A-Za-z0-9._-]+$/.test(id) || id === '.' || id === '..') return { error: 'invalid run id' }
  const file = path.join(root, 'runs', id, 'manifest.json')
  const current = readTextFile(file)
  if (current === '') return { error: `run "${id}" has no manifest` }
  let parsed
  try {
    parsed = JSON.parse(current)
  } catch {
    return { error: `run "${id}" has an unreadable manifest` }
  }
  if (parsed === null || typeof parsed !== 'object') return { error: `run "${id}" has an unreadable manifest` }
  const settings = readExperimentSettings(root)
  const derived = deriveRunState(parsed, settings)
  if (decision === 'rejected' && derived === 'running') {
    return { error: 'Cannot reject a running experiment. Record its actual outcome instead.' }
  }
  if (TERMINAL_RUN_STATES.has(derived)) {
    return { error: `run "${id}" is already ${derived}; its approval can no longer change` }
  }
  const lifecycle =
    decision === 'rejected'
      ? 'rejected'
      : derived === 'awaiting_approval' || derived === 'planned' || derived === 'approved'
        ? 'approved'
        : derived
  const next = {
    ...parsed,
    state: lifecycle,
    status: lifecycle,
    approval: { state: decision, at: new Date().toISOString(), by: 'user' }
  }
  const temp = `${file}.tmp-${process.pid}`
  fs.writeFileSync(temp, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  fs.renameSync(temp, file)
  return {
    ok: true,
    run: id,
    state: lifecycle,
    approval: decision,
    ...(decision === 'rejected' ? finishPendingArchives(root, next.architectureRefs) : {})
  }
}
