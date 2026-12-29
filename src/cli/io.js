import fs from 'node:fs'

export const EXIT_OK = 0
export const EXIT_RUNTIME = 1
export const EXIT_INPUT = 2
export const EXIT_CONFLICT = 3
export const EXIT_HUMAN = 4
export const EXIT_EXTERNAL = 5

export const SCHEMA_VERSION = '1.0.0'

/**
 * Deterministically classify any core/library/literature/lock error into a
 * machine-routable exit code + universal action hint.
 */
export function classifyError(message, rawCode = '') {
  const msg = String(message ?? '')
  const code = String(rawCode ?? '')

  // Explicit human-gate / confirmation errors
  if (
    code === 'HUMAN_APPROVAL_REQUIRED' ||
    code === 'LIBRARY_UNCONFIRMED' ||
    /done belongs to the user|needs the user's approval|needs approval|requires confirm|confirm: true|HUMAN_APPROVAL_REQUIRED/i.test(msg)
  ) {
    return {
      exitCode: EXIT_HUMAN,
      code: code || 'HUMAN_APPROVAL_REQUIRED',
      action: 'human_approval',
      retryable: false,
      hint: 'Pause this branch and ask the human user to approve in an interactive terminal or via `rsteam ui`.'
    }
  }

  // External service unavailable (Zotero down/sandboxed, git missing/failed)
  if (
    code === 'ZOTERO_UNREACHABLE' ||
    code === 'LIBRARY_UNAVAILABLE' ||
    code === 'LIBRARY_DISABLED' ||
    code === 'LIBRARY_OLD' ||
    /not reachable|Cannot read the git diff|git: init failed|no system opener/i.test(msg)
  ) {
    return {
      exitCode: EXIT_EXTERNAL,
      code: code || 'EXTERNAL_UNAVAILABLE',
      action: 'external_unavailable',
      retryable: true,
      hint: 'External dependency is unavailable in this environment; record the gap or use the documented fallback.'
    }
  }

  // State/version/concurrency/stop/role conflicts -> pause and review / replan
  if (
    code === 'LOCK_BUSY' ||
    code === 'LIBRARY_CONFLICT' ||
    code === 'ROLE_RESTRICTED' ||
    code === 'INVALID_TRANSITION' ||
    /version conflict|Policy revision changed|pinned at v|already running|already (completed|stopped|failed|canceled|rejected)|Unmet dependency|Resource occupied|Not next for|owned by|cannot move|cannot enter in_progress|entered only by|still has \d+ open step|An estimate cannot authorize a stop|No verified elapsed hard limit|Scientific stop requires|Research-only blocked decisions|Restore architecture|Cannot create architecture|Cannot restore architecture|active \(unarchived\)|Cannot prepare|Cannot reject|Recover project policy|not prepared|Run is not prepared|still referenced by active work|Cannot verify architecture|Link a successor|no work item|only running experiments can be checked|no migration backup/i.test(msg)
  ) {
    const inferredCode =
      code ||
      (/version conflict/i.test(msg) ? 'VERSION_CONFLICT' :
       /pinned at v/i.test(msg) ? 'ARCH_VERSION_DRIFT' :
       /Policy revision changed/i.test(msg) ? 'POLICY_REVISION_CONFLICT' :
       /owned by/i.test(msg) ? 'CLAIM_CONFLICT' :
       /cannot move/i.test(msg) ? 'INVALID_TRANSITION' :
       /Resource occupied/i.test(msg) ? 'RESOURCE_OCCUPIED' :
       /Unmet dependency/i.test(msg) ? 'UNMET_DEPENDENCY' :
       /stop/i.test(msg) ? 'STOP_REJECTED' : 'STATE_CONFLICT')
    return {
      exitCode: EXIT_CONFLICT,
      code: inferredCode,
      action: 'pause_and_review',
      retryable: code === 'LOCK_BUSY',
      hint:
        code === 'LOCK_BUSY'
          ? 'Another process is mutating .research/. Retry shortly.'
          : 'Stop modifying blindly, inspect current workspace state (`rsteam resume`), and review/replan.'
    }
  }

  // Input / validation errors
  if (
    code === 'LITERATURE_INVALID' ||
    code === 'LIBRARY_INVALID' ||
    code === 'UNKNOWN_COMMAND' ||
    /required|must match|must be|Unknown op|invalid |expected one of|Pass paths|Pass either|needs |cannot be its own parent|cannot have a parent|is itself a step|is internal|not a valid|no design|no entry|no category|No architecture card|Unknown experiment|has no manifest|Provide stopKind/i.test(msg)
  ) {
    return {
      exitCode: EXIT_INPUT,
      code: code || 'VALIDATION_ERROR',
      action: 'fix_input',
      retryable: false,
      hint: 'Check command arguments with `rsteam schema <resource.action>` and retry with valid input.'
    }
  }

  return {
    exitCode: EXIT_RUNTIME,
    code: code || 'RUNTIME_ERROR',
    action: 'pause_and_review',
    retryable: false,
    hint: ''
  }
}

export function shouldUseJson(explicitFormat, stream = process.stdout) {
  if (explicitFormat === 'json') return true
  if (explicitFormat === 'text') return false
  return !Boolean(stream?.isTTY)
}

export function writeEnvelope({ ok, data, error, meta, format, textRenderer, stream = process.stdout }) {
  const useJson = shouldUseJson(format, stream)
  const fullMeta = {
    schema_version: SCHEMA_VERSION,
    ...meta
  }
  if (useJson) {
    const payload = ok
      ? { ok: true, data, meta: fullMeta }
      : { ok: false, error, meta: fullMeta }
    stream.write(`${JSON.stringify(payload, null, 2)}\n`)
    return
  }
  if (!ok) {
    const target = process.stderr
    target.write(`Error [${error.code}] (${error.action}): ${error.message}\n`)
    if (error.hint) target.write(`Hint: ${error.hint}\n`)
    return
  }
  const archiveHint = typeof meta?.architectureArchiveHint === 'string' && meta.architectureArchiveHint !== ''
    ? `\nArchive hint: ${meta.architectureArchiveHint}\n`
    : ''
  const descriptionWarning = typeof meta?.architectureDescriptionWarning === 'string' && meta.architectureDescriptionWarning !== ''
    ? `\nDescription warning: ${meta.architectureDescriptionWarning}\n`
    : ''
  const metaNotes = `${archiveHint}${descriptionWarning}`
  if (typeof textRenderer === 'function') {
    const text = textRenderer(data)
    stream.write(`${text.endsWith('\n') ? text : `${text}\n`}${metaNotes}`)
  } else if (typeof data === 'string') {
    stream.write(`${data.endsWith('\n') ? data : `${data}\n`}${metaNotes}`)
  } else {
    stream.write(`${JSON.stringify(data, null, 2)}\n${metaNotes}`)
  }
}

const REPEATABLE_FLAGS = new Set([
  'evidence',
  'paths',
  'path',
  'arch',
  'architectures',
  'dependsOn',
  'depends-on',
  'hypotheses',
  'hypothesis',
  'metrics',
  'metric',
  'milestones',
  'milestone',
  'add',
  'remove',
  'authors',
  'author',
  'targets',
  'keys',
  'allow'
])

const BOOLEAN_FLAGS = new Set([
  'help',
  'version',
  'dry-run',
  'confirm',
  'compact',
  'reconcile',
  'children',
  'force',
  'global',
  'global-skills',
  'no-browser',
  'code-ready',
  'config-ready',
  'launcher-ready',
  'review-ready',
  'codeReady',
  'configReady',
  'launcherReady',
  'reviewReady',
  'takeover',
  'yes'
])

export function toCamelKey(flag) {
  return flag.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())
}

export function coerceScalar(raw) {
  if (raw === 'true') return true
  if (raw === 'false') return false
  return raw
}

/**
 * Zero-dependency CLI argument parser supporting:
 *   --flag value, --flag=value, --flag, --no-flag, repeatable flags, positional args
 */
export function parseArgv(argv) {
  const positionals = []
  const flags = {}
  let afterDoubleDash = false
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (afterDoubleDash) {
      positionals.push(token)
      continue
    }
    if (token === '--') {
      afterDoubleDash = true
      continue
    }
    if (token === '-h') {
      flags.help = true
      continue
    }
    if (token === '-v') {
      flags.version = true
      continue
    }
    if (token.startsWith('--no-') && token.length > 5) {
      const name = token.slice(5)
      flags[name] = false
      continue
    }
    if (token.startsWith('--') && token.length > 2) {
      const eq = token.indexOf('=')
      let name
      let value
      let hasInline = false
      if (eq !== -1) {
        name = token.slice(2, eq)
        value = token.slice(eq + 1)
        hasInline = true
      } else {
        name = token.slice(2)
      }
      if (hasInline) {
        if (REPEATABLE_FLAGS.has(name)) {
          if (!Array.isArray(flags[name])) flags[name] = []
          flags[name].push(value)
        } else {
          flags[name] = coerceScalar(value)
        }
      } else if (BOOLEAN_FLAGS.has(name)) {
        const next = argv[i + 1]
        if (next === 'true' || next === 'false') {
          flags[name] = next === 'true'
          i += 1
        } else {
          flags[name] = true
        }
      } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        value = argv[i + 1]
        i += 1
        if (REPEATABLE_FLAGS.has(name)) {
          if (!Array.isArray(flags[name])) flags[name] = []
          flags[name].push(value)
        } else {
          flags[name] = value
        }
      } else {
        flags[name] = true
      }
      continue
    }
    positionals.push(token)
  }
  return { positionals, flags }
}

export async function readStructuredInput(flags) {
  let raw = ''
  if (typeof flags['input-file'] === 'string') {
    raw = fs.readFileSync(flags['input-file'], 'utf8')
  } else if (typeof flags.input === 'string') {
    raw = flags.input
  } else if (flags.stdin === true) {
    raw = await new Promise((resolve, reject) => {
      const chunks = []
      process.stdin.on('data', (c) => chunks.push(Buffer.from(c)))
      process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
      process.stdin.on('error', reject)
    })
  } else {
    return {}
  }
  const trimmed = raw.trim()
  if (trimmed === '') return {}
  const parsed = JSON.parse(trimmed)
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JSON input must be an object')
  }
  return parsed
}

export function asArray(value) {
  if (Array.isArray(value)) return value
  if (typeof value === 'string' && value.trim() !== '') return [value]
  return undefined
}

export function parseJsonFlag(value, label) {
  if (value === undefined) return undefined
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch (error) {
    throw new Error(`${label} must be valid JSON: ${error.message}`)
  }
}

export function parseIntegerFlag(value, label) {
  if (value === undefined) return undefined
  const num = Number(value)
  if (!Number.isSafeInteger(num)) throw new Error(`${label} must be an integer, got "${value}"`)
  return num
}
