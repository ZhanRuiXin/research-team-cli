import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ADVISOR_GUIDANCE,
  LibraryError,
  LiteratureError,
  LockError,
  appendDecision,
  appendEvidence,
  appendLibraryLog,
  appendProgress,
  applyMigration,
  architectureArchiveHint,
  arrangeArchitectureCard,
  missingNodeDescriptions,
  attachmentCreateProblem,
  autoArchiveEnabled,
  buildNext,
  buildReminder,
  buildResume,
  buildState,
  buildVerify,
  cancelRun,
  checkArchitectureCard,
  checkGitAllowedScope,
  checkGitScope,
  checkStop,
  claimItem,
  createLibraryClient,
  decideItem,
  finishRun,
  gateItem,
  getLiteratureEntry,
  initWorkspace,
  itemKey,
  listArchitectureCards,
  listDecisions,
  listDesigns,
  listEvidence,
  listRuns,
  literaturePayload,
  planMigration,
  policyRequest,
  prepareRun,
  readArchitectureCard,
  readDesign,
  readExperimentSettings,
  readIdempotency,
  readItem,
  readLibraryLog,
  readProgress,
  readRunManifest,
  readWorklogSettings,
  registerRun,
  removeArchitectureCard,
  removeCategory,
  removeLiteratureEntry,
  resolveActor,
  resolveProjectRoot,
  rollbackMigration,
  saveArchitectureCard,
  saveDesign,
  scanProject,
  setArchitectureArchived,
  setAutoArchive,
  setRunApproval,
  startRun,
  upsertCategory,
  upsertItem,
  upsertLiteratureEntry,
  verifyMigration,
  withWorkspaceLock,
  withWorkspaceLockAsync,
  worklogItem,
  worklogSummary,
  writeExperimentSettings,
  writeIdempotency,
  writePlan,
  writeWorklogSettings
} from '../core/index.js'
import {
  REMINDER_DEFAULT_MAX_CHARS,
  REMINDER_MAX_MAX_CHARS,
  REMINDER_MIN_MAX_CHARS
} from '../core/reminder.js'
import {
  EXIT_CONFLICT,
  EXIT_HUMAN,
  EXIT_INPUT,
  EXIT_OK,
  asArray,
  classifyError,
  parseArgv,
  parseIntegerFlag,
  parseJsonFlag,
  readStructuredInput,
  shouldUseJson,
  writeEnvelope
} from './io.js'
import { checkRoleEnforcement, requireHumanGate } from './guard.js'
import { HOOK_HOSTS, runHookCommand } from './hook.js'
import { COMMAND_REGISTRY, querySchema, renderActionHelp, renderResourceHelp, renderTopHelp } from './schema.js'
import { GLOBAL_SETUP_HOSTS, setupGlobalHosts, setupWorkspace } from '../setup/index.js'
import { createUiServer } from '../ui/server.js'
import { openUrl } from './ui-open.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const PKG_VERSION = JSON.parse(fs.readFileSync(path.join(HERE, '..', '..', 'package.json'), 'utf8')).version

const ZOTERO_OP_ALIASES = {
  'tag-list': 'tagList',
  'collection-list': 'collectionList',
  'collection-items': 'collectionItems',
  'saved-search-items': 'savedSearchItems',
  'note-update': 'noteUpdate',
  'note-delete': 'noteDelete',
  'tag-delete': 'tagDelete',
  'collection-update': 'collectionUpdate',
  'collection-delete': 'collectionDelete',
  'save-search': 'saveSearch',
  'delete-saved-search': 'deleteSavedSearch',
  'fulltext-put': 'fulltextPut'
}

const ZOTERO_DESTRUCTIVE = new Set(['delete', 'noteDelete', 'collectionDelete', 'tagDelete', 'deleteSavedSearch'])
const ZOTERO_READ = new Set([
  'status', 'search', 'item', 'annotations', 'fulltext', 'file', 'export', 'fields',
  'tagList', 'collectionList', 'collectionItems', 'searches', 'savedSearchItems', 'trash', 'log'
])

function mergeFlagInput(body, flags, keys) {
  const out = { ...body }
  for (const [kebab, target] of Object.entries(keys)) {
    if (flags[kebab] !== undefined) out[target] = flags[kebab]
  }
  return out
}

function normalizeTextList(value) {
  if (Array.isArray(value)) return value.map(String)
  if (typeof value === 'string' && value.trim() !== '') return [value]
  return undefined
}

function normalizeCsvOrArray(value) {
  if (Array.isArray(value)) {
    return value.flatMap((v) => String(v).split(',')).map((s) => s.trim()).filter(Boolean)
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed === '') return []
    return trimmed.split(',').map((s) => s.trim()).filter(Boolean)
  }
  return undefined
}

function renderResumeText(data) {
  const lines = [...(data.summaryLines ?? [])]
  if (Array.isArray(data.items) && data.items.length > 0) {
    lines.push('', 'Open items:')
    for (const item of data.items.slice(0, 12)) {
      const parent = item.parent ? ` (step of ${item.parent})` : ''
      lines.push(`  - [${item.status}] ${item.id} (${item.owner || 'unassigned'}) ${item.title}${parent}`)
    }
  }
  if (Array.isArray(data.runs) && data.runs.length > 0) {
    lines.push('', 'Open runs:')
    for (const r of data.runs.slice(0, 12)) {
      lines.push(`  - [${r.state}] ${r.name}${r.resource ? ` @ ${r.resource}` : ''} (${r.approval})`)
    }
  }
  if (Array.isArray(data.progress) && data.progress.length > 0) {
    lines.push('', 'Recent progress:')
    for (const p of data.progress.slice(-5)) lines.push(`  ${p}`)
  }
  return lines.join('\n')
}

function renderNextText(data) {
  const lines = [`Next actions (${data.recommendedActions.length}):`]
  for (const a of data.recommendedActions) {
    lines.push(`  - [${a.action}] ${a.type}: ${a.summary}`)
  }
  if (data.recommendedActions.length === 0) lines.push('  (nothing queued or pending)')
  return lines.join('\n')
}

function renderVerifyText(data) {
  const lines = [`Verify: ${data.ok ? 'PASS' : 'FAIL'}${data.item ? ` (${data.item.id})` : ''}`]
  for (const issue of data.blockingIssues ?? []) lines.push(`  [BLOCK] ${issue.code}: ${issue.message}`)
  for (const warn of data.warnings ?? []) lines.push(`  [WARN]  ${warn}`)
  if (data.blockingIssues?.length === 0 && data.warnings?.length === 0) {
    lines.push('  All checks passed.')
  }
  return lines.join('\n')
}

export async function runCli(argv, { env = process.env, stream = process.stdout, stderr = process.stderr, cwd = process.cwd() } = {}) {
  const startedAt = Date.now()
  const { positionals, flags } = parseArgv(argv)
  const format = typeof flags.format === 'string' ? flags.format.toLowerCase() : undefined
  const dryRun = flags['dry-run'] === true
  const idempotencyKey = typeof flags['idempotency-key'] === 'string' ? flags['idempotency-key'].trim() : ''
  const actor = resolveActor({ by: flags.actor ?? flags.by, env })

  const respondOk = (data, { textRenderer, meta } = {}) => {
    writeEnvelope({
      ok: true,
      data,
      format,
      textRenderer,
      stream,
      meta: { latency_ms: Date.now() - startedAt, ...meta }
    })
    return EXIT_OK
  }

  const respondErr = (errObj, meta = {}) => {
    const exitCode = errObj.exitCode ?? 1
    writeEnvelope({
      ok: false,
      error: {
        code: errObj.code,
        message: errObj.message,
        action: errObj.action,
        retryable: Boolean(errObj.retryable),
        ...(errObj.hint ? { hint: errObj.hint } : {})
      },
      format,
      stream,
      meta: { latency_ms: Date.now() - startedAt, ...meta }
    })
    return exitCode
  }

  const respondCoreError = (message, rawCode = '') => {
    const info = classifyError(message, rawCode)
    return respondErr({ ...info, message: String(message) })
  }

  if (flags.version && positionals.length === 0) {
    return respondOk({ version: PKG_VERSION }, { textRenderer: () => `rsteam ${PKG_VERSION}` })
  }

  const [cmd, sub, arg1] = positionals
  if (!cmd || (flags.help && !cmd)) {
    stream.write(`${renderTopHelp()}\n`)
    return EXIT_OK
  }
  if (flags.help && cmd && !sub) {
    stream.write(`${renderResourceHelp(cmd)}\n`)
    return EXIT_OK
  }
  if (flags.help && cmd && sub) {
    stream.write(`${renderActionHelp(cmd, sub)}\n`)
    return EXIT_OK
  }

  if (cmd === 'schema') {
    const schema = querySchema(sub)
    if (!schema) return respondCoreError(`Unknown schema target "${sub}".`, 'UNKNOWN_COMMAND')
    return respondOk(schema, { textRenderer: (d) => JSON.stringify(d, null, 2) })
  }

  const isInitCmd = cmd === 'init' || (cmd === 'worklog' && sub === 'init')
  let hookPayload = null
  if (cmd === 'hook') {
    if (!HOOK_HOSTS.includes(sub)) {
      stderr.write(`rsteam hook: unknown host "${sub || ''}"; supported: ${HOOK_HOSTS.join(', ')}\n`)
      return EXIT_INPUT
    }
    try {
      const hasExplicitInput = flags.input !== undefined || flags['input-file'] !== undefined || flags.stdin === true
      hookPayload = await readStructuredInput(hasExplicitInput ? flags : { ...flags, stdin: true })
    } catch (error) {
      stderr.write(`rsteam hook: ${error instanceof Error ? error.message : String(error)}\n`)
      return EXIT_INPUT
    }
  }
  let hookCwd = cwd
  if (cmd === 'hook' && hookPayload !== null) {
    const payloadCwd = typeof hookPayload.cwd === 'string' ? hookPayload.cwd.trim() : ''
    const workspacePath = Array.isArray(hookPayload.workspacePaths)
      ? hookPayload.workspacePaths.find((value) => typeof value === 'string' && value.trim() !== '')?.trim() ?? ''
      : ''
    if (payloadCwd !== '') hookCwd = payloadCwd
    else if (workspacePath !== '') hookCwd = workspacePath
  }
  const root = resolveProjectRoot({ root: flags.root, cwd: hookCwd, env, forInit: isInitCmd })

  const archArchiveMeta = () => {
    const hint = architectureArchiveHint(root)
    return hint ? { architectureArchiveHint: hint } : {}
  }
  const archDescriptionMeta = (value) => {
    const missing = missingNodeDescriptions(value?.card ?? value)
    return missing.length === 0 ? {} : {
      architectureDescriptionWarning: `Missing node description for: ${missing.join(', ')}. Give every node a concise description (up to ${120} characters) that says what it represents or computes.`
    }
  }

  const runMutation = (fn) => {
    if (dryRun) {
      return { ok: true, value: fn(true) }
    }
    return withWorkspaceLock(root, () => {
      if (idempotencyKey) {
        const cached = readIdempotency(root, idempotencyKey)
        if (cached !== undefined) {
          return { ok: true, value: cached, replayed: true }
        }
      }
      const value = fn(false)
      if (value && typeof value === 'object' && typeof value.error === 'string') {
        return { ok: false, value }
      }
      if (idempotencyKey) writeIdempotency(root, idempotencyKey, value)
      return { ok: true, value, replayed: false }
    })
  }

  try {
    let body = {}
    if (cmd !== 'hook' && (flags.input !== undefined || flags['input-file'] !== undefined || flags.stdin === true)) {
      body = await readStructuredInput(flags)
    }

    /* ---------------- init ---------------- */
    if (cmd === 'init') {
      const objective = typeof flags.objective === 'string' ? flags.objective : typeof body.objective === 'string' ? body.objective : ''
      if (dryRun) {
        return respondOk({ dryRun: true, root, objective, wouldCreate: ['.research/worklog/plan.json'] })
      }
      const result = await withWorkspaceLockAsync(root, () => initWorkspace(root, objective))
      return respondOk(result, {
        textRenderer: (d) =>
          [
            `Initialized workspace: ${d.cwd}`,
            `Git: ${d.gitState}${d.repoRoot ? ` (${d.repoRoot})` : ''}`,
            ...(d.created.length ? [`Created: ${d.created.join(', ')}`] : []),
            ...d.notes.map((n) => `Note: ${n}`)
          ].join('\n')
      })
    }

    /* ---------------- resume ---------------- */
    if (cmd === 'resume') {
      const data = buildResume(root, {
        compact: flags.compact === true,
        since: typeof flags.since === 'string' ? flags.since : '',
        item: typeof flags.item === 'string' ? flags.item : ''
      })
      return respondOk(data, { textRenderer: renderResumeText })
    }

    /* ---------------- state ---------------- */
    if (cmd === 'state') {
      const data = buildState(root)
      return respondOk(data)
    }

    /* ---------------- next ---------------- */
    if (cmd === 'next') {
      const data = buildNext(root, {
        role: typeof flags.role === 'string' ? flags.role : '',
        resource: typeof flags.resource === 'string' ? flags.resource : ''
      })
      return respondOk(data, { textRenderer: renderNextText })
    }

    /* ---------------- reminder ---------------- */
    if (cmd === 'reminder') {
      const maxChars = parseIntegerFlag(flags['max-chars'], 'max-chars')
      if (
        maxChars !== undefined &&
        (maxChars < REMINDER_MIN_MAX_CHARS || maxChars > REMINDER_MAX_MAX_CHARS)
      ) {
        return respondCoreError(
          `max-chars must be between ${REMINDER_MIN_MAX_CHARS} and ${REMINDER_MAX_MAX_CHARS}.`,
          'VALIDATION_ERROR'
        )
      }
      const data = buildReminder(root, {
        maxChars: maxChars ?? REMINDER_DEFAULT_MAX_CHARS,
        since: typeof flags.since === 'string' ? flags.since : ''
      })
      if (!shouldUseJson(format, stream)) {
        if (data.text !== '') stream.write(data.text.endsWith('\n') ? data.text : `${data.text}\n`)
        return EXIT_OK
      }
      return respondOk(data, { textRenderer: (d) => d.text })
    }

    /* ---------------- host hook adapters ---------------- */
    if (cmd === 'hook') {
      return runHookCommand({
        host: sub,
        flags,
        root,
        payload: hookPayload ?? {},
        env,
        stream,
        stderr
      })
    }

    /* ---------------- verify ---------------- */
    if (cmd === 'verify') {
      const itemId = typeof flags.item === 'string' ? flags.item : sub
      const paths =
        flags.paths !== undefined || flags.path !== undefined
          ? normalizeCsvOrArray(flags.paths ?? flags.path) ?? []
          : asArray(body.paths)
      let allow
      if (flags.allow !== undefined || body.allow !== undefined) {
        allow = normalizeCsvOrArray(flags.allow ?? body.allow)
        if (allow === undefined) {
          return respondCoreError('--allow needs one or more project-relative path prefixes.', 'VALIDATION_ERROR')
        }
      }
      const data = await buildVerify(root, {
        item: itemId,
        role: typeof flags.role === 'string' ? flags.role : '',
        base: typeof flags.base === 'string' ? flags.base : '',
        head: typeof flags.head === 'string' ? flags.head : '',
        paths,
        allow
      })
      if (data.error) return respondCoreError(data.error)
      return respondOk(data, { textRenderer: renderVerifyText })
    }

    /* ---------------- setup ---------------- */
    if (cmd === 'setup') {
      const globalHost = typeof flags.host === 'string' ? flags.host.trim().toLowerCase() : ''
      if (globalHost !== '') {
        if (flags.global !== true) return respondCoreError('`--host` must be combined with `--global`.', 'VALIDATION_ERROR')
        if (flags.target !== undefined || flags['global-target'] !== undefined || flags['skills-dir'] !== undefined) {
          return respondCoreError('`--host` must be combined only with --global; --target, --global-target, and --skills-dir are not allowed.', 'VALIDATION_ERROR')
        }
        const hosts = globalHost === 'all' ? [...GLOBAL_SETUP_HOSTS] : [globalHost]
        const result = setupGlobalHosts({
          hosts,
          env,
          force: flags.force === true,
          dryRun,
          includeHooks: flags.hooks !== false
        })
        if (result.error) return respondCoreError(result.error)
        return respondOk(result, {
          textRenderer: (d) => {
            const lines = [
              `Global setup ${d.dryRun ? '(dry-run) ' : ''}complete for ${d.hosts.join(', ')}`,
              ...d.updated.map((entry) => `  + ${entry}`),
              ...d.skipped.map((entry) => `  = ${entry} (kept)`),
              d.hooksConfigured ? '' : 'Reminder hooks were not configured (--no-hooks).'
            ].filter((line) => line !== '')
            if (d.hosts.some((host) => host === 'codex' || host === 'agy')) {
              lines.push('Review and trust any new hook in the host where required; then reload or restart the host.')
            }
            lines.push('Start: in a new project ask the agent to start an rsteam research workflow with an objective; in an initialized project ask it to continue.')
            return lines.join('\n')
          }
        })
      }
      const target = typeof flags.target === 'string' ? flags.target : 'all'
      const result = setupWorkspace(root, {
        target,
        globalSkills: flags.global === true || flags['global-skills'] === true,
        globalTarget: typeof flags['global-target'] === 'string' ? flags['global-target'] : 'shared',
        skillsDir: typeof flags['skills-dir'] === 'string' ? flags['skills-dir'] : '',
        force: flags.force === true,
        dryRun
      })
      if (result.error) return respondCoreError(result.error)
      return respondOk(result, {
        textRenderer: (d) =>
          [
            `Setup ${d.dryRun ? '(dry-run) ' : ''}complete for ${d.root}`,
            ...d.updated.map((u) => `  + ${u}`),
            ...d.skipped.map((s) => `  = ${s} (kept)`)
          ].join('\n')
      })
    }

    /* ---------------- ui ---------------- */
    if (cmd === 'ui') {
      const port = parseIntegerFlag(flags.port, 'port') ?? 3847
      const host = typeof flags.host === 'string' ? flags.host : '127.0.0.1'
      const { server, url, bootstrapToken } = createUiServer({ root, host, port })
      await new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(port, host, resolve)
      })
      const addr = server.address()
      const actualUrl = typeof addr === 'object' && addr ? `http://${host}:${addr.port}` : url
      const bootstrapUrl = `${actualUrl}/?token=${encodeURIComponent(bootstrapToken)}`
      process.stderr.write(`rsteam dashboard running at ${bootstrapUrl}\nProject root: ${root}\nThis reusable link authorizes this dashboard process; do not share it.\nPress Ctrl+C to stop.\n`)
      if (flags['no-browser'] !== true) openUrl(bootstrapUrl)
      await new Promise((resolve) => {
        const shutdown = () => {
          server.close(() => resolve())
        }
        process.once('SIGINT', shutdown)
        process.once('SIGTERM', shutdown)
      })
      return EXIT_OK
    }

    /* ---------------- config ---------------- */
    if (cmd === 'config') {
      const op = sub || 'get'
      if (op === 'get') {
        return respondOk({
          root,
          approval: readExperimentSettings(root).approval,
          decisionMode: readWorklogSettings(root).blockedMode,
          archAutoArchive: autoArchiveEnabled(root)
        })
      }
      if (op === 'approval') {
        const gate = requireHumanGate('change experiment approval mode', env)
        if (gate) return respondErr(gate)
        const mode = arg1 ?? flags.mode
        if (mode !== 'required' && mode !== 'auto') return respondCoreError('mode must be required or auto')
        if (dryRun) return respondOk({ dryRun: true, approval: mode })
        const out = withWorkspaceLock(root, () => writeExperimentSettings(root, { approval: mode }))
        return respondOk(out)
      }
      if (op === 'decision-mode') {
        const gate = requireHumanGate('change blocked decision mode', env)
        if (gate) return respondErr(gate)
        const mode = arg1 ?? flags.mode
        if (mode !== 'human' && mode !== 'advisor') return respondCoreError('mode must be human or advisor')
        if (dryRun) return respondOk({ dryRun: true, decisionMode: mode })
        const out = withWorkspaceLock(root, () => writeWorklogSettings(root, { blockedMode: mode }))
        return respondOk({ mode: out.blockedMode, ...(out.blockedMode === 'advisor' ? { message: ADVISOR_GUIDANCE } : {}) })
      }
      if (op === 'arch-auto') {
        const gate = requireHumanGate('change architecture auto-archive setting', env)
        if (gate) return respondErr(gate)
        const raw = arg1 ?? flags.enabled
        const enabled = raw === true || raw === 'on' || raw === 'true' ? true : raw === false || raw === 'off' || raw === 'false' ? false : null
        if (enabled === null) return respondCoreError('value must be on or off')
        if (dryRun) return respondOk({ dryRun: true, archAutoArchive: enabled })
        const out = withWorkspaceLock(root, () => setAutoArchive(root, enabled))
        if (out.error) return respondCoreError(out.error)
        return respondOk({ archAutoArchive: out.enabled })
      }
      return respondCoreError(`Unknown config action "${op}".`, 'UNKNOWN_COMMAND')
    }

    /* ---------------- approve (human-only) ---------------- */
    if (cmd === 'approve') {
      const gate = requireHumanGate(`approve ${sub ?? ''} ${arg1 ?? ''}`.trim(), env)
      if (gate) return respondErr(gate)
      if (sub === 'item') {
        const id = arg1 ?? flags.id
        const decision = flags.decision ?? positionals[3]
        const reason = typeof flags.reason === 'string' ? flags.reason : body.reason
        if (dryRun) return respondOk({ dryRun: true, id, decision, reason })
        const out = withWorkspaceLock(root, () => decideItem(root, { id, decision, reason }))
        if (out.error) return respondCoreError(out.error)
        return respondOk(out)
      }
      if (sub === 'exp') {
        const runId = arg1 ?? flags.run ?? flags.id
        const decision = flags.decision ?? positionals[3]
        if (decision !== 'approved' && decision !== 'rejected') {
          return respondCoreError('decision must be approved or rejected')
        }
        if (dryRun) return respondOk({ dryRun: true, run: runId, decision })
        const out = withWorkspaceLock(root, () => setRunApproval(root, runId, decision))
        if (out.error) return respondCoreError(out.error)
        return respondOk(out)
      }
      return respondCoreError(`Unknown approve target "${sub}". Expected "item" or "exp".`, 'UNKNOWN_COMMAND')
    }

    /* ---------------- worklog ---------------- */
    if (cmd === 'worklog') {
      if (!sub) return respondCoreError('Missing worklog action. Run `rsteam worklog --help`.', 'UNKNOWN_COMMAND')
      if (sub === 'init') {
        const objective = typeof flags.objective === 'string' ? flags.objective : body.objective
        if (dryRun) return respondOk({ dryRun: true, op: 'init', objective })
        const out = withWorkspaceLock(root, () => {
          const planFile = path.join(root, '.research', 'worklog', 'plan.json')
          if (!fs.existsSync(planFile)) writePlan(root, { objective: objective ?? 'TODO' })
          return worklogSummary(root)
        })
        return respondOk(out)
      }
      if (sub === 'list') return respondOk(worklogSummary(root))
      if (sub === 'get') return respondOkOrErr(worklogItem(root, flags.id ?? arg1), respondOk, respondCoreError)
      if (sub === 'progress') {
        const limit = parseIntegerFlag(flags.limit, 'limit') ?? 20
        return respondOk({ progress: readProgress(root, limit) })
      }
      if (sub === 'decision-mode') {
        return respondOk({ mode: readWorklogSettings(root).blockedMode })
      }
      if (sub === 'plan') {
        const patch = mergeFlagInput(body, flags, {
          objective: 'objective',
          milestone: 'milestone',
          next: 'next'
        })
        const milestones = normalizeTextList(flags.milestones ?? flags.milestone ?? body.milestones)
        if (milestones !== undefined && flags.milestones !== undefined) patch.milestones = milestones
        const res = runMutation((isDry) => (isDry ? { dryRun: true, patch } : { plan: writePlan(root, patch) }))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      if (sub === 'note') {
        const input = {
          note: typeof flags.note === 'string' ? flags.note : body.note ?? arg1,
          item: typeof flags.id === 'string' ? flags.id : body.id ?? body.item,
          by: actor || body.by
        }
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : appendProgress(root, input)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      if (sub === 'claim') {
        const owner = String(flags.owner ?? body.owner ?? '').trim()
        const roleBlock = checkRoleEnforcement(owner, env)
        if (roleBlock) return respondErr(roleBlock)
        const input = {
          id: flags.id ?? arg1 ?? body.id,
          owner,
          by: actor || owner,
          takeover: flags.takeover === true || body.takeover === true
        }
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : claimItem(root, input)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      if (sub === 'gate') {
        const input = mergeFlagInput(body, flags, {
          id: 'id',
          summary: 'summary',
          base: 'base',
          head: 'head',
          next: 'next'
        })
        if (arg1 && !input.id) input.id = arg1
        const ev = normalizeTextList(flags.evidence)
        if (ev) input.evidence = ev
        if (flags.checklist !== undefined) input.checklist = parseJsonFlag(flags.checklist, 'checklist')
        if (actor && !input.by) input.by = actor
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : gateItem(root, input)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      if (sub === 'update') {
        const input = mergeFlagInput(body, flags, {
          id: 'id',
          title: 'title',
          owner: 'owner',
          status: 'status',
          kind: 'kind',
          parent: 'parent',
          next: 'next',
          blocked: 'blocked',
          reason: 'reason',
          summary: 'summary',
          base: 'base',
          head: 'head'
        })
        if (arg1 && !input.id) input.id = arg1
        const ev = normalizeTextList(flags.evidence)
        if (ev) input.evidence = ev
        const archs = normalizeCsvOrArray(flags.architectures ?? flags.arch)
        if (archs !== undefined) input.architectures = archs
        if (flags.checklist !== undefined) input.checklist = parseJsonFlag(flags.checklist, 'checklist')
        if (flags.deliverables !== undefined) input.deliverables = parseJsonFlag(flags.deliverables, 'deliverables')
        if (actor && !input.by) input.by = actor
        if (input.status === 'done' && (input.kind === 'gated' || readItem(root, input.id)?.kind === 'gated')) {
          return respondErr({
            exitCode: EXIT_HUMAN,
            code: 'HUMAN_APPROVAL_REQUIRED',
            action: 'human_approval',
            retryable: false,
            message: 'done belongs to the user: a gated item must be accepted via `rsteam approve item` or `rsteam ui`.',
            hint: 'Submit it with `rsteam worklog gate` and ask the human user to accept.'
          })
        }
        if (input.status === 'in_progress') {
          const prev = readItem(root, input.id)
          if (prev === undefined || prev.status !== 'in_progress') {
            return respondCoreError(
              'cannot enter in_progress through update; use `worklog claim` with the item owner.',
              'INVALID_TRANSITION'
            )
          }
        }
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : upsertItem(root, input)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      return respondCoreError(`Unknown worklog action "${sub}".`, 'UNKNOWN_COMMAND')
    }

    /* ---------------- exp ---------------- */
    if (cmd === 'exp') {
      if (!sub) return respondCoreError('Missing exp action. Run `rsteam exp --help`.', 'UNKNOWN_COMMAND')
      if (sub === 'list') {
        const selected = listRuns(root)
        const stateData = buildState(root)
        return respondOk({
          policy: stateData.policy,
          pipeline: stateData.pipeline,
          runs: selected.runs,
          ...selected.meta
        })
      }
      if (sub === 'get') {
        const id = String(flags.run ?? arg1 ?? body.run ?? '')
        const manifest = readRunManifest(root, id)
        if (!manifest) return respondCoreError(`run "${id}" has no manifest`)
        return respondOk(manifest)
      }
      if (sub === 'policy') {
        const input = mergeFlagInput(body, flags, {
          objective: 'objective',
          constraints: 'constraints',
          resource: 'resource'
        })
        if (flags.revision !== undefined) input.revision = parseIntegerFlag(flags.revision, 'revision')
        if (flags['queue-depth'] !== undefined || flags.queueDepth !== undefined) {
          input.queueDepth = parseIntegerFlag(flags.queueDepth ?? flags['queue-depth'], 'queueDepth')
        }
        const hasPatch = ['objective', 'constraints', 'resource', 'queueDepth'].some((k) => input[k] !== undefined)
        if (!hasPatch) return respondOk(policyRequest(root, {}, true))
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : policyRequest(root, input, true)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      if (sub === 'register') {
        const input = mergeFlagInput(body, flags, {
          run: 'run',
          question: 'question',
          hypothesis: 'hypothesis',
          decisionRule: 'decisionRule',
          'decision-rule': 'decisionRule',
          seeds: 'seeds',
          budget: 'budget',
          resource: 'resource',
          candidate: 'candidate',
          stage: 'stage',
          modelKind: 'modelKind',
          'model-kind': 'modelKind',
          budgetSource: 'budgetSource',
          'budget-source': 'budgetSource',
          budgetEvidence: 'budgetEvidence',
          'budget-evidence': 'budgetEvidence',
          owner: 'owner',
          blocker: 'blocker',
          eta: 'eta'
        })
        if (arg1 && !input.run) input.run = arg1
        if (flags.priority !== undefined) input.priority = parseIntegerFlag(flags.priority, 'priority')
        if (flags.hardLimitSeconds !== undefined || flags['hard-limit-seconds'] !== undefined) {
          input.hardLimitSeconds = parseIntegerFlag(flags.hardLimitSeconds ?? flags['hard-limit-seconds'], 'hardLimitSeconds')
        }
        const deps = normalizeCsvOrArray(flags.dependsOn ?? flags['depends-on'])
        if (deps !== undefined) input.dependsOn = deps
        const archs = normalizeCsvOrArray(flags.architectures ?? flags.arch)
        if (archs !== undefined) input.architectures = archs
        input.op = 'register'
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : registerRun(root, input)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      if (sub === 'prepare') {
        const input = mergeFlagInput(body, flags, {
          run: 'run',
          owner: 'owner',
          eta: 'eta',
          blocker: 'blocker',
          codeReady: 'codeReady',
          'code-ready': 'codeReady',
          configReady: 'configReady',
          'config-ready': 'configReady',
          launcherReady: 'launcherReady',
          'launcher-ready': 'launcherReady',
          reviewReady: 'reviewReady',
          'review-ready': 'reviewReady'
        })
        if (arg1 && !input.run) input.run = arg1
        const archs = normalizeCsvOrArray(flags.architectures ?? flags.arch)
        if (archs !== undefined) input.architectures = archs
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : prepareRun(root, input)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      if (sub === 'check-start') {
        const input = { ...body, run: flags.run ?? arg1 ?? body.run }
        const out = startRun(root, input, true)
        if (out.error) return respondCoreError(out.error)
        return respondOk(out)
      }
      if (sub === 'check-stop') {
        const input = mergeFlagInput(body, flags, {
          run: 'run',
          stopKind: 'stopKind',
          'stop-kind': 'stopKind',
          reason: 'reason',
          evidence: 'evidence'
        })
        if (arg1 && !input.run) input.run = arg1
        if (Array.isArray(input.evidence)) input.evidence = input.evidence.join('; ')
        const out = checkStop(root, input)
        if (out.error) return respondCoreError(out.error)
        return respondOk(out)
      }
      if (sub === 'start') {
        const input = mergeFlagInput(body, flags, {
          run: 'run',
          startedAt: 'startedAt',
          'started-at': 'startedAt',
          reconcile: 'reconcile',
          evidence: 'evidence'
        })
        if (arg1 && !input.run) input.run = arg1
        if (Array.isArray(input.evidence)) input.evidence = input.evidence.join('; ')
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : startRun(root, input, false)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      if (sub === 'finish') {
        const input = mergeFlagInput(body, flags, {
          run: 'run',
          state: 'state',
          reason: 'reason',
          evidence: 'evidence',
          stopKind: 'stopKind',
          'stop-kind': 'stopKind',
          startedAt: 'startedAt',
          'started-at': 'startedAt',
          finishedAt: 'finishedAt',
          'finished-at': 'finishedAt'
        })
        if (arg1 && !input.run) input.run = arg1
        if (Array.isArray(input.evidence)) input.evidence = input.evidence.join('; ')
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : finishRun(root, input)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      if (sub === 'cancel' || sub === 'withdraw' || sub === 'revoke') {
        const input = {
          run: flags.run ?? arg1 ?? body.run,
          reason: flags.reason ?? body.reason ?? '',
          by: actor || 'agent'
        }
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : cancelRun(root, input)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      if (sub === 'reject') {
        const gate = requireHumanGate(`reject experiment "${flags.run ?? arg1 ?? ''}"`, env)
        if (gate) return respondErr(gate)
        const id = flags.run ?? arg1 ?? body.run
        if (dryRun) return respondOk({ dryRun: true, run: id, decision: 'rejected' })
        const out = withWorkspaceLock(root, () => setRunApproval(root, id, 'rejected'))
        if (out.error) return respondCoreError(out.error)
        return respondOk(out)
      }
      return respondCoreError(`Unknown exp action "${sub}".`, 'UNKNOWN_COMMAND')
    }

    /* ---------------- arch ---------------- */
    if (cmd === 'arch') {
      if (!sub) return respondCoreError('Missing arch action. Run `rsteam arch --help`.', 'UNKNOWN_COMMAND')
      if (sub === 'list') return respondOk(listArchitectureCards(root), { meta: archArchiveMeta() })
      if (sub === 'get') {
        const id = flags.id ?? arg1
        const card = readArchitectureCard(root, id)
        if (!card) return respondCoreError(`No architecture card "${String(id)}".`)
        return respondOk(card)
      }
      if (sub === 'check') {
        const id = flags.id ?? arg1
        const card = readArchitectureCard(root, id)
        if (!card) return respondCoreError(`No architecture card "${String(id)}".`)
        return respondOk(checkArchitectureCard(card), { meta: { ...archArchiveMeta(), ...archDescriptionMeta(card) } })
      }
      if (sub === 'save') {
        const cardInput = body.card ?? body
        const id = flags.id ?? cardInput.id ?? arg1
        const expectedVersion =
          flags.expectedVersion !== undefined || flags['expected-version'] !== undefined
            ? parseIntegerFlag(flags.expectedVersion ?? flags['expected-version'], 'expectedVersion')
            : body.expectedVersion
        const card = { ...cardInput, ...(id ? { id } : {}) }
        const res = runMutation((isDry) => (isDry ? { dryRun: true, card, expectedVersion } : saveArchitectureCard(root, card, expectedVersion)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: { ...archArchiveMeta(), ...archDescriptionMeta(res.value), ...(res.replayed ? { idempotent_replay: true } : {}) } })
      }
      if (sub === 'arrange') {
        const id = flags.id ?? arg1
        const res = runMutation((isDry) => {
          const card = readArchitectureCard(root, id)
          if (!card) return { error: `No architecture card "${String(id)}".` }
          const arranged = arrangeArchitectureCard(card)
          if (isDry) return { dryRun: true, id: card.id, moved: arranged.moved, canvas: arranged.canvas }
          const saved = saveArchitectureCard(root, { ...card, canvas: arranged.canvas, nodes: arranged.nodes }, card.version)
          if (saved.error) return saved
          const audit = checkArchitectureCard(saved)
          return { ok: audit.ok, id: saved.id, version: saved.version, canvas: saved.canvas, moved: arranged.moved, nodes: audit.nodes, edges: audit.edges, issues: audit.issues }
        })
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: archArchiveMeta() })
      }
      if (sub === 'archive' || sub === 'restore') {
        const id = flags.id ?? arg1
        const res = runMutation((isDry) => (isDry ? { dryRun: true, id, archived: sub === 'archive' } : setArchitectureArchived(root, id, sub === 'archive')))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: archArchiveMeta() })
      }
      if (sub === 'remove') {
        const id = flags.id ?? arg1
        if (flags.confirm !== true && !dryRun) {
          return respondErr({
            exitCode: EXIT_HUMAN,
            code: 'HUMAN_APPROVAL_REQUIRED',
            action: 'human_approval',
            retryable: false,
            message: 'arch remove requires --confirm true.'
          })
        }
        const res = runMutation((isDry) => (isDry ? { dryRun: true, id, wouldRemove: true } : removeArchitectureCard(root, id)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value)
      }
      return respondCoreError(`Unknown arch action "${sub}".`, 'UNKNOWN_COMMAND')
    }

    /* ---------------- decision ---------------- */
    if (cmd === 'decision') {
      if (sub === 'list') {
        const limit = parseIntegerFlag(flags.limit, 'limit') ?? 20
        return respondOk({ decisions: listDecisions(root, limit) })
      }
      if (sub === 'append') {
        const input = mergeFlagInput(body, flags, {
          decision: 'decision',
          reason: 'reason',
          commit: 'commit'
        })
        if (arg1 && !input.decision) input.decision = arg1
        if (actor && !input.by) input.by = actor
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : appendDecision(root, input)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      return respondCoreError(`Unknown decision action "${sub}".`, 'UNKNOWN_COMMAND')
    }

    /* ---------------- evidence ---------------- */
    if (cmd === 'evidence') {
      if (sub === 'list') {
        const limit = parseIntegerFlag(flags.limit, 'limit') ?? 40
        return respondOk({ evidence: listEvidence(root, limit) })
      }
      if (sub === 'append') {
        const input = mergeFlagInput(body, flags, {
          claim: 'claim',
          source: 'source',
          locator: 'locator',
          strength: 'strength'
        })
        if (arg1 && !input.claim) input.claim = arg1
        if (actor && !input.by) input.by = actor
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : appendEvidence(root, input)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      return respondCoreError(`Unknown evidence action "${sub}".`, 'UNKNOWN_COMMAND')
    }

    /* ---------------- design ---------------- */
    if (cmd === 'design') {
      if (sub === 'list') return respondOk({ designs: listDesigns(root) })
      if (sub === 'get') {
        const id = flags.id ?? arg1
        const d = readDesign(root, id)
        if (!d) return respondCoreError(`no design "${String(id)}"`)
        return respondOk(d)
      }
      if (sub === 'save') {
        const input = mergeFlagInput(body, flags, {
          id: 'id',
          title: 'title',
          question: 'question',
          budget: 'budget',
          status: 'status',
          doc: 'doc'
        })
        if (arg1 && !input.id) input.id = arg1
        const hyps = normalizeTextList(flags.hypotheses ?? flags.hypothesis)
        if (hyps) input.hypotheses = hyps
        const metrics = normalizeCsvOrArray(flags.metrics ?? flags.metric)
        if (metrics) input.metrics = metrics
        const archs = normalizeCsvOrArray(flags.architectures ?? flags.arch)
        if (archs !== undefined) input.architectures = archs
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : saveDesign(root, input)))
        if (!res.ok) return respondCoreError(res.value.error)
        return respondOk(res.value, { meta: res.replayed ? { idempotent_replay: true } : {} })
      }
      return respondCoreError(`Unknown design action "${sub}".`, 'UNKNOWN_COMMAND')
    }

    /* ---------------- scope ---------------- */
    if (cmd === 'scope') {
      if (sub !== 'check') return respondCoreError(`Unknown scope action "${sub}".`, 'UNKNOWN_COMMAND')
      const role = String(flags.role ?? body.role ?? '').trim()
      const paths =
        flags.paths !== undefined || flags.path !== undefined
          ? normalizeCsvOrArray(flags.paths ?? flags.path) ?? []
          : asArray(body.paths)
      const hasAllow = flags.allow !== undefined || body.allow !== undefined
      const rawAllow = flags.allow ?? body.allow
      const allow = hasAllow ? normalizeCsvOrArray(rawAllow) : undefined
      if (hasAllow && allow === undefined) {
        return respondCoreError('--allow needs one or more project-relative path prefixes.', 'VALIDATION_ERROR')
      }
      if (hasAllow && role !== '') {
        return respondCoreError('Pass either --role or --allow, not both.', 'VALIDATION_ERROR')
      }
      if (!hasAllow && role === '') {
        return respondCoreError('Scope check needs --role <role> or --allow <prefix>[,<prefix>...].', 'VALIDATION_ERROR')
      }
      const base = flags.base ?? body.base
      const head = flags.head ?? body.head
      const out = hasAllow
        ? await checkGitAllowedScope(root, { allow, paths, base, head })
        : await checkGitScope(root, { role, paths, base, head })
      if (out.error) return respondCoreError(out.error)
      return respondOk(out, {
        textRenderer: (d) =>
          [
            `Scope check for ${d.mode === 'lite' ? 'explicit allow-list' : d.role}: ${d.ok ? 'PASS' : 'FAIL'}`,
            ...(d.violations ?? []).map((f) =>
              d.mode === 'lite' ? `  - outside allowed prefixes: ${f}` : `  - outside envelope: ${f}`
            ),
            ...(d.naming ?? []).map((w) => `  - naming warning: ${w}`)
          ].join('\n')
      })
    }

    /* ---------------- lit ---------------- */
    if (cmd === 'lit') {
      if (sub === 'list') return respondOk(literaturePayload(root))
      if (sub === 'get') return respondOk(getLiteratureEntry(root, flags.key ?? arg1 ?? body.key))
      if (sub === 'category') {
        const input = { id: flags.id ?? body.id, label: flags.label ?? arg1 ?? body.label }
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : { category: upsertCategory(root, input), index: literaturePayload(root) }))
        return respondOk(res.value)
      }
      if (sub === 'remove-category' || sub === 'removeCategory') {
        const id = flags.id ?? arg1 ?? body.id
        const res = runMutation((isDry) => (isDry ? { dryRun: true, id } : (removeCategory(root, id), literaturePayload(root))))
        return respondOk(res.value)
      }
      if (sub === 'add' || sub === 'update') {
        const input = mergeFlagInput(body, flags, {
          key: 'key',
          category: 'category',
          title: 'title',
          note: 'note'
        })
        if (arg1 && !input.key) input.key = arg1
        const authors = normalizeTextList(flags.authors ?? flags.author)
        if (authors) input.authors = authors
        if (flags.year !== undefined) input.year = parseIntegerFlag(flags.year, 'year')
        const res = runMutation((isDry) => (isDry ? { dryRun: true, input } : { entry: upsertLiteratureEntry(root, input), index: literaturePayload(root) }))
        return respondOk(res.value)
      }
      if (sub === 'remove') {
        const key = flags.key ?? arg1 ?? body.key
        const res = runMutation((isDry) => (isDry ? { dryRun: true, key } : { ...removeLiteratureEntry(root, key), index: literaturePayload(root) }))
        return respondOk(res.value)
      }
      return respondCoreError(`Unknown lit action "${sub}".`, 'UNKNOWN_COMMAND')
    }

    /* ---------------- zotero ---------------- */
    if (cmd === 'zotero') {
      const rawOp = sub || ''
      const op = ZOTERO_OP_ALIASES[rawOp] ?? rawOp
      if (!op) return respondCoreError('Missing zotero action. Run `rsteam zotero --help`.', 'UNKNOWN_COMMAND')
      if (ZOTERO_DESTRUCTIVE.has(op) && flags.confirm !== true && body.confirm !== true && !dryRun) {
        return respondErr({
          exitCode: EXIT_HUMAN,
          code: 'LIBRARY_UNCONFIRMED',
          action: 'human_approval',
          retryable: false,
          message: `zotero ${rawOp} removes or moves objects; pass --confirm true to proceed.`
        })
      }
      const args = { ...body, ...flags }
      if (arg1 && !args.ref && !args.query && !args.name && !args.collection && !args.searchKey) {
        if (op === 'search') args.query = arg1
        else if (op === 'collection' || op === 'tagDelete' || op === 'saveSearch') args.name = arg1
        else if (op === 'collectionItems' || op === 'collectionUpdate' || op === 'collectionDelete') args.collection = arg1
        else if (op === 'savedSearchItems' || op === 'deleteSavedSearch') args.searchKey = arg1
        else args.ref = arg1
      }
      if (flags.limit !== undefined) args.limit = parseIntegerFlag(flags.limit, 'limit')
      if (flags.offset !== undefined) args.offset = parseIntegerFlag(flags.offset, 'offset')
      if (flags.add !== undefined) args.add = normalizeCsvOrArray(flags.add)
      if (flags.remove !== undefined) args.remove = normalizeCsvOrArray(flags.remove)
      if (flags.data !== undefined) args.data = parseJsonFlag(flags.data, 'data')
      if (flags.fields !== undefined) args.fields = parseJsonFlag(flags.fields, 'fields')
      if (flags.conditions !== undefined) args.conditions = parseJsonFlag(flags.conditions, 'conditions')

      if (op === 'log') return respondOk({ entries: readLibraryLog(root, args.limit ?? 10) })
      if (!ZOTERO_READ.has(op) && dryRun) {
        return respondOk({ dryRun: true, op, args: { ref: args.ref, name: args.name, collection: args.collection, filePath: args.filePath, add: args.add, remove: args.remove } })
      }

      const client = createLibraryClient({ env })
      const log = (entry) => appendLibraryLog(root, { at: new Date().toISOString(), by: actor, ...entry })

      if (op === 'status') return respondOk(await client.status())
      if (op === 'search') return respondOk(await client.search(args.query, args))
      if (op === 'item') return respondOk(await client.item(args.ref, { children: args.children === true }))
      if (op === 'annotations') return respondOk({ key: itemKey(args.ref), annotations: await client.annotations(args.ref) })
      if (op === 'fulltext') return respondOk(await client.fulltext(args.ref))
      if (op === 'file') return respondOk(await client.file(args.ref))
      if (op === 'export') {
        const refs = Array.isArray(args.add) && args.add.length > 0 ? args.add : args.ref !== undefined ? [args.ref] : []
        return respondOk(await client.export(refs, args.format))
      }
      if (op === 'fields') return respondOk({ itemType: args.itemType ?? 'journalArticle', fields: await client.fields(args.itemType) })
      if (op === 'tagList') return respondOk({ tags: await client.tagList({ limit: args.limit }) })
      if (op === 'collectionList') return respondOk({ collections: await client.listCollections() })
      if (op === 'collectionItems') return respondOk(await client.collectionItems(args.collection ?? args.ref, args))
      if (op === 'searches') return respondOk({ searches: await client.searches() })
      if (op === 'savedSearchItems') return respondOk(await client.savedSearchItems(args.searchKey ?? args.ref, args))
      if (op === 'trash') return respondOk({ items: await client.trash({ limit: args.limit }) })
      if (op === 'create') {
        const list = Array.isArray(args.data) ? args.data : args.data !== undefined ? [args.data] : []
        if (list.length === 0) return respondCoreError('zotero create needs data (an item object or array).', 'LIBRARY_INVALID')
        const problem = attachmentCreateProblem(list)
        if (problem !== null) return respondCoreError(problem, 'LIBRARY_INVALID')
        const created = await client.create(list)
        log({ op, keys: [created.key], version: created.version })
        return respondOk(created)
      }
      if (op === 'update') {
        const updated = await client.update(args.ref, args.fields)
        log({ op, key: updated.key, fields: Object.keys(args.fields ?? {}) })
        return respondOk(updated)
      }
      if (op === 'attach') {
        const filePath = args.filePath ?? args['file-path']
        if (typeof filePath !== 'string' || filePath.length === 0) {
          return respondCoreError('zotero attach needs --filePath and --ref.', 'LIBRARY_INVALID')
        }
        const attached = await client.attach(args.ref, filePath, {
          title: args.name,
          contentType: typeof args.fields?.contentType === 'string' ? args.fields.contentType : undefined
        })
        log({ op, key: attached.key, parent: attached.parent, bytes: attached.bytes ?? 0, uploaded: attached.uploaded })
        return respondOk(attached)
      }
      if (op === 'note') {
        const created = await client.note(args.ref, args.markdown, args.add ?? [])
        log({ op, key: created.key, parent: created.parent })
        return respondOk(created)
      }
      if (op === 'noteUpdate') {
        const updated = await client.noteUpdate(args.ref, args.markdown)
        log({ op, key: updated.key })
        return respondOk(updated)
      }
      if (op === 'noteDelete') {
        const removed = await client.noteDelete(args.ref)
        log({ op, key: removed.key })
        return respondOk(removed)
      }
      if (op === 'tags') {
        const result = await client.tags(args.ref, args.add ?? [], args.remove ?? [])
        if (result.changed) log({ op, key: result.key, add: args.add ?? [], remove: args.remove ?? [] })
        return respondOk(result)
      }
      if (op === 'tagDelete') {
        const removed = await client.tagDelete(args.name)
        log({ op, tag: removed.tag })
        return respondOk(removed)
      }
      if (op === 'collections') {
        const result = await client.collections(args.ref, args.add ?? [], args.remove ?? [])
        if (result.changed) log({ op, key: result.key, add: args.add ?? [], remove: args.remove ?? [] })
        return respondOk(result)
      }
      if (op === 'collection') {
        const result = await client.ensureCollection(args.name, args.parent)
        if (result.created) log({ op, key: result.key, name: result.name })
        return respondOk(result)
      }
      if (op === 'collectionUpdate') {
        const updated = await client.collectionUpdate(args.collection ?? args.ref, args.fields ?? {})
        log({ op, key: updated.key, fields: Object.keys(args.fields ?? {}) })
        return respondOk(updated)
      }
      if (op === 'collectionDelete') {
        const removed = await client.collectionDelete(args.collection ?? args.ref)
        log({ op, key: removed.key })
        return respondOk(removed)
      }
      if (op === 'delete') {
        const removed = await client.trashItem(args.ref)
        log({ op, key: removed.key })
        return respondOk(removed)
      }
      if (op === 'restore') {
        const restored = await client.restoreItem(args.ref)
        log({ op, key: restored.key })
        return respondOk(restored)
      }
      if (op === 'saveSearch') {
        const created = await client.saveSearch(args.name, args.conditions)
        log({ op, key: created.key, name: created.name })
        return respondOk(created)
      }
      if (op === 'deleteSavedSearch') {
        const removed = await client.deleteSavedSearch(args.searchKey ?? args.ref)
        log({ op, key: removed.key })
        return respondOk(removed)
      }
      if (op === 'fulltextPut') {
        const written = await client.fulltextPut(args.ref, args.text)
        log({ op, key: written.key, chars: written.indexedChars })
        return respondOk(written)
      }
      return respondCoreError(`Unknown zotero action "${rawOp}".`, 'UNKNOWN_COMMAND')
    }

    /* ---------------- migrate ---------------- */
    if (cmd === 'migrate') {
      if (sub === 'scan') return respondOk(scanProject(root))
      if (sub === 'plan') return respondOk(planMigration(root))
      if (sub === 'verify') return respondOk(verifyMigration(root))
      if (sub === 'apply') {
        const confirm = flags.confirm === true || body.confirm === true
        if (dryRun) return respondOk(planMigration(root))
        if (!confirm) return respondCoreError('apply needs confirm: true after reviewing `rsteam migrate plan`.', 'HUMAN_APPROVAL_REQUIRED')
        const out = withWorkspaceLock(root, () => applyMigration(root, { confirm: true }))
        if (out.error) return respondCoreError(out.error)
        return respondOk(out)
      }
      if (sub === 'rollback') {
        if (dryRun) {
          const preview = rollbackMigration(root, {
            backup: flags.backup ?? body.backup,
            dryRun: true
          })
          if (preview.error) return respondCoreError(preview.error)
          return respondOk(preview)
        }
        const confirm = flags.confirm === true || body.confirm === true
        if (!confirm) return respondCoreError('rollback needs confirm: true.', 'HUMAN_APPROVAL_REQUIRED')
        const out = withWorkspaceLock(root, () => rollbackMigration(root, { confirm: true, backup: flags.backup ?? body.backup }))
        if (out.error) return respondCoreError(out.error)
        return respondOk(out)
      }
      return respondCoreError(`Unknown migrate action "${sub}".`, 'UNKNOWN_COMMAND')
    }

    return respondCoreError(`Unknown command "${cmd}". Run \`rsteam --help\`.`, 'UNKNOWN_COMMAND')
  } catch (error) {
    if (error instanceof LibraryError || error instanceof LiteratureError || error instanceof LockError) {
      return respondCoreError(error.message, error.code)
    }
    if (error instanceof SyntaxError) {
      return respondErr({
        exitCode: EXIT_INPUT,
        code: 'INVALID_JSON',
        action: 'fix_input',
        retryable: false,
        message: error.message,
        hint: 'Provide valid JSON via --input, --input-file, or --stdin.'
      })
    }
    return respondCoreError(error instanceof Error ? error.message : String(error))
  }
}

function respondOkOrErr(value, okFn, errFn) {
  if (value && typeof value === 'object' && typeof value.error === 'string') return errFn(value.error)
  return okFn(value)
}

export { COMMAND_REGISTRY, EXIT_OK, EXIT_INPUT, EXIT_CONFLICT, EXIT_HUMAN }
