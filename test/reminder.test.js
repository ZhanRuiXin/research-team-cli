import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  appendDecision,
  appendProgress,
  buildReminder,
  claimItem,
  gateItem,
  policyRequest,
  prepareRun,
  registerRun,
  setRunApproval,
  upsertItem,
  writePlan
} from '../src/core/index.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const BIN = path.join(HERE, '..', 'bin', 'rsteam.js')
const T0 = Date.UTC(2026, 11, 26, 5, 0, 0)

function makeTmp(prefix = 'rsteam-reminder-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

function snapshotFiles(root) {
  const out = {}
  function walk(dir) {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      const rel = path.relative(root, full)
      if (entry.isDirectory()) walk(full)
      else out[rel] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex')
    }
  }
  walk(root)
  return out
}

function run(args, { cwd, env = {}, input } = {}) {
  const res = spawnSync(process.execPath, [BIN, ...args], {
    cwd,
    env: { ...process.env, ...env },
    input,
    encoding: 'utf8'
  })
  let json = null
  if (res.stdout && res.stdout.trim().startsWith('{')) {
    try {
      json = JSON.parse(res.stdout)
    } catch {}
  }
  return { status: res.status, stdout: res.stdout, stderr: res.stderr, json }
}

function seedWorkspace(root) {
  writePlan(root, {
    objective: 'Check sparse attention on long-context QA',
    milestone: 'M1 baseline',
    next: 'Audit the data loader'
  })
  upsertItem(root, { id: 't-deliver', title: 'Deliver baseline report', owner: 'builder', kind: 'gated' })
  upsertItem(root, { id: 's-audit', title: 'Audit the data loader', owner: 'builder', kind: 'internal', parent: 't-deliver' })
  assert.equal(claimItem(root, { id: 's-audit', owner: 'builder', by: 'codex' }).item.status, 'in_progress')

  upsertItem(root, { id: 't-review', title: 'Review baseline protocol', owner: 'reviewer', kind: 'gated' })
  claimItem(root, { id: 't-review', owner: 'reviewer', by: 'codex' })
  const gated = gateItem(root, { id: 't-review', evidence: ['runs/r-ready/log.json'] })
  assert.equal(gated.item.status, 'in_review')

  upsertItem(root, { id: 't-block', title: 'Await GPU quota', owner: 'data', kind: 'gated' })
  const blocked = upsertItem(root, { id: 't-block', status: 'blocked', blocked: 'Need GPU quota' })
  assert.equal(blocked.item.status, 'blocked')

  upsertItem(root, { id: 't-todo', title: 'Prepare evaluation table', owner: 'designer', kind: 'gated' })
  assert.ok(policyRequest(root, { objective: 'Compare sparse baseline', resource: 'gpu:0', queueDepth: 2 }, true).policy)
  assert.ok(registerRun(root, { op: 'register', run: 'r-wait', question: 'Does sparse attention help?', resource: 'gpu:0' }).run)
  assert.ok(registerRun(root, { op: 'register', run: 'r-ready', question: 'Does the baseline reproduce?', resource: 'gpu:0' }).run)
  assert.equal(setRunApproval(root, 'r-ready', 'approved').state, 'approved')
  const prepared = prepareRun(root, {
    run: 'r-ready',
    codeReady: true,
    configReady: true,
    launcherReady: true,
    reviewReady: true
  })
  assert.equal(prepared.prepared, true)
  appendDecision(root, { decision: 'Use sparse attention as the first baseline', reason: 'Cheapest falsification' })
  appendProgress(root, { item: 's-audit', by: 'codex', note: 'Loader audit complete; tokenizer mismatch noted' })
}

test('buildReminder: read-only, compact, stable fingerprint, bounded text, and since suppression', () => {
  const root = makeTmp()
  try {
    assert.equal(fs.existsSync(path.join(root, '.research')), false)
    const uninit = buildReminder(root, { now: T0 })
    assert.equal(fs.existsSync(path.join(root, '.research')), false)
    assert.equal(uninit.initialized, undefined)
    assert.equal(uninit.state.initialized, false)
    assert.equal(uninit.unchanged, false)
    assert.match(uninit.fingerprint, /^[0-9a-f]{16}$/)
    assert.match(uninit.text, /No \.research\/ workspace found/)
    assert.match(uninit.text, /rsteam init --objective/)
    assert.equal(uninit.maxChars, 1600)

    seedWorkspace(root)
    const before = snapshotFiles(root)
    const first = buildReminder(root, { now: T0 })
    assert.deepEqual(snapshotFiles(root), before)
    assert.equal(first.version, 1)
    assert.equal(first.kind, 'rsteam.reminder')
    assert.equal(first.state.initialized, true)
    assert.equal(first.state.objective, 'Check sparse attention on long-context QA')
    assert.equal(first.state.milestone, 'M1 baseline')
    assert.equal(first.state.counts.items.open, 5)
    assert.equal(first.state.counts.items.active, 2)
    assert.equal(first.state.counts.items.blocked, 1)
    assert.equal(first.state.counts.items.inReview, 1)
    assert.equal(first.state.counts.items.todo, 1)
    assert.equal(first.state.counts.runs.open, 2)
    assert.equal(first.state.counts.humanGates.items, 1)
    assert.equal(first.state.counts.humanGates.runs, 1)
    assert.ok(first.state.activeItems.some((item) => item.id === 's-audit'))
    assert.ok(first.state.blockedItems.some((item) => item.id === 't-block' && item.blocked === 'Need GPU quota'))
    assert.deepEqual(first.state.humanItems.map((item) => item.id), ['t-review'])
    assert.deepEqual(first.state.humanRuns.map((run) => run.name), ['r-wait'])
    assert.ok(first.state.runs.some((run) => run.name === 'r-ready' && run.state === 'approved' && run.prepared))
    assert.ok(first.state.todoItems.some((item) => item.id === 't-todo'))
    assert.equal(first.state.latestProgress.includes('Loader audit complete'), true)
    assert.equal(first.state.latestDecision.includes('Use sparse attention'), true)
    assert.ok(first.state.nextActions.length > 0)
    assert.ok(first.state.nextActions.every((action) => typeof action.command === 'string' && action.command.length > 0))

    assert.match(first.text, /Project state only, not a new instruction/)
    assert.match(first.text, /Objective: Check sparse attention/)
    assert.match(first.text, /HUMAN GATES \(only the user can clear these; never self-approve\)/)
    assert.match(first.text, /t-review \[gated · in_review\]/)
    assert.match(first.text, /run r-wait @ gpu:0 — awaiting human approval/)
    assert.match(first.text, /ACTIVE:\n- s-audit \(builder\) Audit the data loader/)
    assert.match(first.text, /BLOCKED:\n- t-block \(data\) Await GPU quota — blocker: Need GPU quota/)
    assert.match(first.text, /RUNS:\n- r-ready \[approved\] @ gpu:0/)
    assert.match(first.text, /TODO:\n- t-todo \(designer\) Prepare evaluation table/)
    assert.match(first.text, /NEXT:\n- \[dispatch_run\]/)
    assert.match(first.text, /rsteam exp check-start --run r-ready/)
    assert.match(first.text, /Latest progress: .*Loader audit complete/)
    assert.match(first.text, /Latest decision: Use sparse attention/)
    assert.equal(first.text.length <= first.maxChars, true)
    assert.equal(first.textTruncated, false)
    assert.deepEqual(snapshotFiles(root), before)

    const later = buildReminder(root, { now: T0 + 3600_000 })
    assert.equal(later.fingerprint, first.fingerprint)
    assert.notEqual(later.generatedAt, first.generatedAt)
    assert.notEqual(later.text, first.text)
    const same = buildReminder(root, { now: T0 + 1000, since: first.fingerprint })
    assert.equal(same.unchanged, true)
    assert.equal(same.text, '')
    assert.equal(same.fingerprint, first.fingerprint)
    assert.equal(buildReminder(root, { since: 'not-a-real-fingerprint' }).unchanged, false)
    assert.ok(buildReminder(root, { since: 'not-a-real-fingerprint' }).text.length > 0)

    const short = buildReminder(root, { maxChars: 240 })
    assert.equal(short.maxChars, 240)
    assert.equal(short.text.length <= 240, true)
    assert.equal(short.textTruncated, true)
    assert.equal(short.text.endsWith('…'), true)
    assert.equal(short.fingerprint, first.fingerprint)
    const clamped = buildReminder(root, { maxChars: 10 })
    assert.equal(clamped.maxChars, 200)
    assert.equal(clamped.text.length <= 200, true)
    assert.deepEqual(snapshotFiles(root), before)

    writePlan(root, { milestone: 'M2 results' })
    const changed = buildReminder(root, { since: first.fingerprint })
    assert.notEqual(changed.fingerprint, first.fingerprint)
    assert.equal(changed.unchanged, false)
    assert.ok(changed.text.includes('M2 results'))
    assert.ok(changed.text.length > 0)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('CLI reminder: JSON/text formats, --since suppression, bounds, schema, and read-only behavior', () => {
  const root = makeTmp()
  try {
    assert.equal(run(['init', '--objective', 'Reminder CLI test'], { cwd: root }).status, 0)
    const created = run(['worklog', 'update', '--stdin'], {
      cwd: root,
      input: JSON.stringify({ id: 't-cli', title: 'Deliver CLI reminder', owner: 'builder', kind: 'gated' })
    })
    assert.equal(created.status, 0)
    assert.equal(run(['worklog', 'claim', '--id', 't-cli', '--owner', 'builder'], { cwd: root }).status, 0)
    assert.equal(run(['worklog', 'gate', '--id', 't-cli', '--evidence', 'ok.log'], { cwd: root }).status, 0)
    const before = snapshotFiles(root)

    const jsonRun = run(['reminder'], { cwd: root })
    assert.equal(jsonRun.status, 0)
    assert.equal(jsonRun.json.ok, true)
    assert.equal(jsonRun.json.meta.schema_version, '1.0.0')
    assert.equal(jsonRun.json.data.kind, 'rsteam.reminder')
    assert.match(jsonRun.json.data.fingerprint, /^[0-9a-f]{16}$/)
    assert.match(jsonRun.json.data.text, /Reminder CLI test/)
    assert.ok(jsonRun.json.data.state)

    const fingerprint = jsonRun.json.data.fingerprint
    const textRun = run(['reminder', '--format', 'text'], { cwd: root })
    assert.equal(textRun.status, 0)
    assert.equal(textRun.stdout.trim().startsWith('{'), false)
    assert.match(textRun.stdout, new RegExp(`^\\[rsteam reminder v1\\] fp ${fingerprint}`))
    assert.equal(
      textRun.stdout.split('\n').slice(1).join('\n').trimEnd(),
      jsonRun.json.data.text.split('\n').slice(1).join('\n').trimEnd()
    )

    const suppressedText = run(['reminder', '--format', 'text', '--since', fingerprint], { cwd: root })
    assert.equal(suppressedText.status, 0)
    assert.equal(suppressedText.stdout, '')
    const suppressedJson = run(['reminder', '--since', fingerprint], { cwd: root })
    assert.equal(suppressedJson.status, 0)
    assert.equal(suppressedJson.json.data.unchanged, true)
    assert.equal(suppressedJson.json.data.text, '')
    assert.equal(suppressedJson.json.data.fingerprint, fingerprint)

    const bounded = run(['reminder', '--format', 'text', '--max-chars', '220'], { cwd: root })
    assert.equal(bounded.status, 0)
    assert.ok(bounded.stdout.trimEnd().length <= 220)
    const boundedJson = run(['reminder', '--max-chars', '220'], { cwd: root })
    assert.equal(boundedJson.json.data.textTruncated, true)
    assert.equal(boundedJson.json.data.maxChars, 220)

    for (const bad of ['199', '8001', 'nope']) {
      const invalid = run(['reminder', '--max-chars', bad], { cwd: root })
      assert.equal(invalid.status, 2)
      assert.equal(invalid.json.ok, false)
      assert.equal(invalid.json.error.action, 'fix_input')
    }

    assert.match(run(['reminder', '--help'], { cwd: root }).stdout, /--since/)
    assert.match(run(['--help'], { cwd: root }).stdout, /reminder/)
    const reminderSchema = JSON.parse(run(['schema', 'reminder'], { cwd: root }).stdout)
    assert.equal(reminderSchema.data.resource, 'reminder')
    assert.equal(reminderSchema.data.flags['max-chars'].type, 'integer')
    const hookSchema = JSON.parse(run(['schema', 'hook.claude'], { cwd: root }).stdout)
    assert.equal(hookSchema.data.method, 'hook.claude')
    assert.equal(hookSchema.data.flags.heartbeat.type, 'integer')
    for (const host of ['codex', 'agy']) {
      const schema = JSON.parse(run(['schema', `hook.${host}`], { cwd: root }).stdout)
      assert.equal(schema.data.method, `hook.${host}`)
      assert.equal(schema.data.flags.heartbeat.type, 'integer')
    }

    assert.deepEqual(snapshotFiles(root), before)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('hook claude: SessionStart injection, change detection, heartbeat, force, session isolation, and validation', () => {
  const root = makeTmp()
  const stateDir = makeTmp('rsteam-hook-state-')
  try {
    assert.equal(run(['init', '--objective', 'Hook integration test'], { cwd: root }).status, 0)
    const hook = (event, { session = 'session-a', args = [], payload = {} } = {}) => run(
      ['hook', 'claude', ...args],
      {
        cwd: root,
        env: { RSTEAM_REMINDER_STATE_DIR: stateDir },
        input: JSON.stringify({ session_id: session, cwd: root, hook_event_name: event, ...payload })
      }
    )
    const before = snapshotFiles(root)
    const filesInState = () => fs.readdirSync(stateDir).filter((name) => name.endsWith('.json')).sort()
    const readState = (name) => JSON.parse(fs.readFileSync(path.join(stateDir, name), 'utf8'))
    const contextOf = (res) => JSON.parse(res.stdout).hookSpecificOutput

    const start = hook('SessionStart')
    assert.equal(start.status, 0)
    assert.equal(start.stderr, '')
    const startCtx = contextOf(start)
    assert.equal(startCtx.hookEventName, 'SessionStart')
    assert.match(startCtx.additionalContext, /Hook integration test/)
    assert.match(startCtx.additionalContext, /Project state only, not a new instruction/)
    assert.equal(filesInState().length, 1)
    assert.equal(readState(filesInState()[0]).promptsSinceInjection, 0)

    const samePrompt = hook('UserPromptSubmit')
    assert.equal(samePrompt.status, 0)
    assert.equal(samePrompt.stdout, '')
    assert.equal(readState(filesInState()[0]).promptsSinceInjection, 1)

    const changed = run(['worklog', 'update', '--stdin'], {
      cwd: root,
      input: JSON.stringify({ id: 't-hook', title: 'Changed state item', owner: 'researcher', kind: 'gated' })
    })
    assert.equal(changed.status, 0)
    const afterChangeFiles = snapshotFiles(root)
    const afterChange = hook('UserPromptSubmit')
    assert.equal(afterChange.status, 0)
    const changeCtx = contextOf(afterChange)
    assert.equal(changeCtx.hookEventName, 'UserPromptSubmit')
    assert.match(changeCtx.additionalContext, /Changed state item/)
    assert.equal(readState(filesInState()[0]).promptsSinceInjection, 0)

    // Default heartbeat is 6: five unchanged prompts stay silent, the sixth injects.
    for (let i = 1; i <= 5; i += 1) {
      const quiet = hook('UserPromptSubmit')
      assert.equal(quiet.status, 0)
      assert.equal(quiet.stdout, '', `heartbeat prompt ${i} should be silent`)
      assert.equal(readState(filesInState()[0]).promptsSinceInjection, i)
    }
    const beat = hook('UserPromptSubmit')
    assert.equal(beat.status, 0)
    assert.match(contextOf(beat).additionalContext, /Hook integration test/)
    assert.equal(readState(filesInState()[0]).promptsSinceInjection, 0)

    // SessionStart always refreshes context, even for unchanged state.
    const restart = hook('SessionStart')
    assert.equal(restart.status, 0)
    assert.match(contextOf(restart).additionalContext, /Hook integration test/)
    assert.equal(hook('UserPromptSubmit').stdout, '')

    // Force bypasses the unchanged fingerprint without changing session identity.
    const forced = hook('UserPromptSubmit', { args: ['--force'] })
    assert.equal(forced.status, 0)
    assert.match(contextOf(forced).additionalContext, /Hook integration test/)

    // A fresh session has its own cache and receives context on the first prompt.
    const other = hook('UserPromptSubmit', { session: 'session-b' })
    assert.equal(other.status, 0)
    assert.match(contextOf(other).additionalContext, /Hook integration test/)
    assert.equal(filesInState().length, 2)

    // heartbeat 0 disables repeat injection for unchanged state.
    const otherQuiet = hook('UserPromptSubmit', { session: 'session-b', args: ['--heartbeat', '0'] })
    assert.equal(otherQuiet.status, 0)
    assert.equal(otherQuiet.stdout, '')
    const otherForced = hook('UserPromptSubmit', { session: 'session-b', args: ['--force'] })
    assert.equal(otherForced.status, 0)
    assert.match(contextOf(otherForced).additionalContext, /Hook integration test/)

    assert.deepEqual(snapshotFiles(root), afterChangeFiles)

    const noSession = run(['hook', 'claude'], {
      cwd: root,
      env: { RSTEAM_REMINDER_STATE_DIR: stateDir },
      input: JSON.stringify({ cwd: root, hook_event_name: 'UserPromptSubmit' })
    })
    assert.equal(noSession.status, 2)
    assert.equal(noSession.stdout, '')
    assert.match(noSession.stderr, /needs session_id/)
    const badEvent = hook('PostToolUse')
    assert.equal(badEvent.status, 2)
    assert.equal(badEvent.stdout, '')
    assert.match(badEvent.stderr, /unsupported hook_event_name/)
    const badHost = run(['hook', 'unknown'], { cwd: root, env: { RSTEAM_REMINDER_STATE_DIR: stateDir }, input: '{}' })
    assert.equal(badHost.status, 2)
    assert.match(badHost.stderr, /unknown host/)
    const badHeartbeat = hook('UserPromptSubmit', { args: ['--heartbeat', '999'] })
    assert.equal(badHeartbeat.status, 2)
    assert.match(badHeartbeat.stderr, /heartbeat must be between 0 and 100/)
    assert.deepEqual(snapshotFiles(root), afterChangeFiles)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
    fs.rmSync(stateDir, { recursive: true, force: true })
  }
})

test('hook codex: SessionStart and UserPromptSubmit use hookSpecificOutput with an isolated cache', () => {
  const root = makeTmp('rsteam-codex-hook-')
  const stateDir = makeTmp('rsteam-codex-state-')
  try {
    assert.equal(run(['init', '--objective', 'Codex hook integration test'], { cwd: root }).status, 0)
    const hook = (event, { session = 'codex-session-a', args = [], payload = {} } = {}) => run(
      ['hook', 'codex', ...args],
      {
        cwd: root,
        env: { RSTEAM_REMINDER_STATE_DIR: stateDir },
        input: JSON.stringify({ session_id: session, cwd: root, hook_event_name: event, ...payload })
      }
    )
    const filesInState = () => fs.readdirSync(stateDir).filter((name) => name.endsWith('.json')).sort()
    const contextOf = (res) => JSON.parse(res.stdout).hookSpecificOutput

    const start = hook('SessionStart', { payload: { source: 'startup', permission_mode: 'default' } })
    assert.equal(start.status, 0)
    assert.equal(start.stderr, '')
    const startCtx = contextOf(start)
    assert.equal(startCtx.hookEventName, 'SessionStart')
    assert.match(startCtx.additionalContext, /Codex hook integration test/)
    assert.equal(filesInState().length, 1)
    assert.equal(JSON.parse(fs.readFileSync(path.join(stateDir, filesInState()[0]), 'utf8')).promptsSinceInjection, 0)

    const samePrompt = hook('UserPromptSubmit', { payload: { prompt: 'continue', turn_id: 'turn-1' } })
    assert.equal(samePrompt.status, 0)
    assert.equal(samePrompt.stdout, '')
    assert.equal(JSON.parse(fs.readFileSync(path.join(stateDir, filesInState()[0]), 'utf8')).promptsSinceInjection, 1)

    const changed = run(['worklog', 'update', '--stdin'], {
      cwd: root,
      input: JSON.stringify({ id: 't-codex-hook', title: 'Changed Codex state item', owner: 'researcher', kind: 'gated' })
    })
    assert.equal(changed.status, 0)
    const afterChangeFiles = snapshotFiles(root)
    const change = hook('UserPromptSubmit', { payload: { prompt: 'continue', turn_id: 'turn-1' } })
    assert.equal(change.status, 0)
    assert.equal(contextOf(change).hookEventName, 'UserPromptSubmit')
    assert.match(contextOf(change).additionalContext, /Changed Codex state item/)
    assert.equal(JSON.parse(fs.readFileSync(path.join(stateDir, filesInState()[0]), 'utf8')).promptsSinceInjection, 0)

    const other = hook('UserPromptSubmit', { session: 'codex-session-b' })
    assert.equal(other.status, 0)
    assert.match(contextOf(other).additionalContext, /Codex hook integration test/)
    assert.equal(filesInState().length, 2)

    const forced = hook('UserPromptSubmit', { session: 'codex-session-b', args: ['--force'] })
    assert.equal(forced.status, 0)
    assert.match(contextOf(forced).additionalContext, /Codex hook integration test/)
    assert.deepEqual(snapshotFiles(root), afterChangeFiles)

    const noSession = run(['hook', 'codex'], {
      cwd: root,
      env: { RSTEAM_REMINDER_STATE_DIR: stateDir },
      input: JSON.stringify({ cwd: root, hook_event_name: 'UserPromptSubmit' })
    })
    assert.equal(noSession.status, 2)
    assert.equal(noSession.stdout, '')
    assert.match(noSession.stderr, /needs session_id/)
    const badEvent = hook('PostToolUse')
    assert.equal(badEvent.status, 2)
    assert.equal(badEvent.stdout, '')
    assert.match(badEvent.stderr, /unsupported hook_event_name/)
    const badHeartbeat = hook('UserPromptSubmit', { args: ['--heartbeat', '999'] })
    assert.equal(badHeartbeat.status, 2)
    assert.match(badHeartbeat.stderr, /heartbeat must be between 0 and 100/)
    assert.deepEqual(snapshotFiles(root), afterChangeFiles)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
    fs.rmSync(stateDir, { recursive: true, force: true })
  }
})

test('hook agy: SessionStart and PreInvocation emit injectSteps, default to change-driven injection, and use workspacePaths as fallback', () => {
  const root = makeTmp('rsteam-agy-hook-')
  const stateDir = makeTmp('rsteam-agy-state-')
  const outside = makeTmp('rsteam-agy-outside-')
  try {
    assert.equal(run(['init', '--objective', 'Agy hook integration test'], { cwd: root }).status, 0)
    const hook = (event, {
      conversation = 'agy-session-a',
      args = [],
      payload = {},
      processCwd = root,
      payloadCwd = root,
      workspacePaths = [root]
    } = {}) => run(
      ['hook', 'agy', ...args],
      {
        cwd: processCwd,
        env: { RSTEAM_REMINDER_STATE_DIR: stateDir },
        input: JSON.stringify({
          conversationId: conversation,
          cwd: payloadCwd,
          workspacePaths,
          hookEventName: event,
          ...payload
        })
      }
    )
    const filesInState = () => fs.readdirSync(stateDir).filter((name) => name.endsWith('.json')).sort()
    const readState = (name) => JSON.parse(fs.readFileSync(path.join(stateDir, name), 'utf8'))
    const injectText = (res) => JSON.parse(res.stdout).injectSteps[0].systemMessage.systemMessage

    const start = hook('SessionStart')
    assert.equal(start.status, 0)
    assert.equal(start.stderr, '')
    assert.match(injectText(start), /Agy hook integration test/)
    assert.equal(filesInState().length, 1)
    assert.equal(readState(filesInState()[0]).invocationsSinceInjection, 0)

    // Default heartbeat is 0 for agy: unchanged PreInvocation calls emit a valid no-op and do not repeat context.
    const quiet1 = hook('PreInvocation', { payload: { invocationNum: 0, lastUserInput: 'continue' } })
    assert.equal(quiet1.status, 0)
    assert.equal(quiet1.stdout, '{}\n')
    assert.equal(quiet1.stderr, '')
    assert.equal(readState(filesInState()[0]).invocationsSinceInjection, 1)
    const quiet2 = hook('PreInvocation', { payload: { invocationNum: 1, lastUserInput: 'continue' } })
    assert.equal(quiet2.status, 0)
    assert.equal(quiet2.stdout, '{}\n')
    assert.equal(readState(filesInState()[0]).invocationsSinceInjection, 2)

    const changed = run(['worklog', 'update', '--stdin'], {
      cwd: root,
      input: JSON.stringify({ id: 't-agy-hook', title: 'Changed agy state item', owner: 'researcher', kind: 'gated' })
    })
    assert.equal(changed.status, 0)
    const afterChangeFiles = snapshotFiles(root)
    const change = hook('PreInvocation', { payload: { invocationNum: 2 } })
    assert.equal(change.status, 0)
    assert.match(injectText(change), /Changed agy state item/)
    assert.equal(readState(filesInState()[0]).invocationsSinceInjection, 0)

    // Explicit heartbeat counts PreInvocation events: first call is silent, second injects.
    const hb1 = hook('PreInvocation', { args: ['--heartbeat', '2'] })
    assert.equal(hb1.status, 0)
    assert.equal(hb1.stdout, '{}\n')
    assert.equal(readState(filesInState()[0]).invocationsSinceInjection, 1)
    const hb2 = hook('PreInvocation', { args: ['--heartbeat', '2'] })
    assert.equal(hb2.status, 0)
    assert.match(injectText(hb2), /Agy hook integration test/)
    assert.equal(readState(filesInState()[0]).invocationsSinceInjection, 0)

    // A fresh conversation receives its first PreInvocation reminder without a SessionStart.
    const other = hook('PreInvocation', { conversation: 'agy-session-b' })
    assert.equal(other.status, 0)
    assert.match(injectText(other), /Agy hook integration test/)
    assert.equal(filesInState().length, 2)

    // cwd may be empty when the workspace is supplied only through workspacePaths.
    const fallback = hook('PreInvocation', {
      conversation: 'agy-session-root',
      processCwd: outside,
      payloadCwd: '',
      workspacePaths: [root]
    })
    assert.equal(fallback.status, 0)
    assert.match(injectText(fallback), /Agy hook integration test/)
    assert.equal(filesInState().length, 3)
    assert.deepEqual(snapshotFiles(root), afterChangeFiles)

    const noSession = run(['hook', 'agy'], {
      cwd: root,
      env: { RSTEAM_REMINDER_STATE_DIR: stateDir },
      input: JSON.stringify({ hookEventName: 'PreInvocation', cwd: root })
    })
    assert.equal(noSession.status, 2)
    assert.equal(noSession.stdout, '')
    assert.match(noSession.stderr, /needs conversationId/)
    const badEvent = hook('UserPromptSubmit')
    assert.equal(badEvent.status, 2)
    assert.equal(badEvent.stdout, '')
    assert.match(badEvent.stderr, /unsupported hookEventName/)
    const badHeartbeat = hook('PreInvocation', { args: ['--heartbeat', '999'] })
    assert.equal(badHeartbeat.status, 2)
    assert.match(badHeartbeat.stderr, /heartbeat must be between 0 and 100/)
    assert.deepEqual(snapshotFiles(root), afterChangeFiles)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
    fs.rmSync(stateDir, { recursive: true, force: true })
    fs.rmSync(outside, { recursive: true, force: true })
  }
})

test('setup and research-core skill point agents at rsteam reminder', () => {
  const root = makeTmp()
  try {
    assert.equal(run(['init', '--objective', 'Prompt test'], { cwd: root }).status, 0)
    assert.equal(run(['setup', '--target', 'agents'], { cwd: root }).status, 0)
    const agents = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8')
    assert.match(agents, /rsteam reminder --format text/)
    const skill = fs.readFileSync(path.join(HERE, '..', 'skills', 'research-core', 'SKILL.md'), 'utf8')
    assert.match(skill, /rsteam reminder --format text/)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
