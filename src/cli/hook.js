import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  REMINDER_DEFAULT_MAX_CHARS,
  REMINDER_MAX_MAX_CHARS,
  REMINDER_MIN_MAX_CHARS,
  buildReminder
} from '../core/index.js'
import { EXIT_INPUT, EXIT_OK } from './io.js'

export const HOOK_HOSTS = ['claude', 'codex', 'agy']

const HOST_EVENTS = {
  claude: new Set(['SessionStart', 'UserPromptSubmit']),
  codex: new Set(['SessionStart', 'UserPromptSubmit']),
  agy: new Set(['SessionStart', 'PreInvocation'])
}

// Claude Code and Codex deliver UserPromptSubmit once per user turn, so a
// periodic refresh every six prompts is cheap. Antigravity's PreInvocation
// runs before every model call and keeps injected steps in history, so its
// default is change-driven only; --heartbeat opts into a periodic refresh.
const DEFAULT_HEARTBEAT = { claude: 6, codex: 6, agy: 0 }

function hookError(host, stderr, message) {
  stderr.write(`rsteam hook ${host}: ${message}\n`)
  return EXIT_INPUT
}

function parseIntegerOption(raw, label, { min, max, fallback }) {
  if (raw === undefined) return fallback
  if (typeof raw !== 'string' || raw.trim() === '') return new Error(`${label} must be an integer`)
  const number = Number(raw)
  if (!Number.isSafeInteger(number)) return new Error(`${label} must be an integer, got "${raw}"`)
  if (number < min || number > max) return new Error(`${label} must be between ${min} and ${max}.`)
  return number
}

function hookOptions(host, flags) {
  const heartbeat = parseIntegerOption(flags.heartbeat, 'heartbeat', {
    min: 0,
    max: 100,
    fallback: DEFAULT_HEARTBEAT[host]
  })
  if (heartbeat instanceof Error) return { error: heartbeat.message }
  const maxChars = parseIntegerOption(flags['max-chars'], 'max-chars', {
    min: REMINDER_MIN_MAX_CHARS,
    max: REMINDER_MAX_MAX_CHARS,
    fallback: REMINDER_DEFAULT_MAX_CHARS
  })
  if (maxChars instanceof Error) return { error: maxChars.message }
  return { heartbeat, maxChars }
}

function cacheDir(env) {
  const override = typeof env.RSTEAM_REMINDER_STATE_DIR === 'string' ? env.RSTEAM_REMINDER_STATE_DIR.trim() : ''
  if (override !== '') return path.resolve(override)
  return path.join(os.homedir(), '.config', 'research-team-cli', 'reminders')
}

function readCache(file) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    return parsed
  } catch {
    return null
  }
}

function writeCache(file, value) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const temp = `${file}.tmp-${process.pid}-${Date.now()}`
    fs.writeFileSync(temp, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
    fs.renameSync(temp, file)
    return true
  } catch {
    // The reminder still works without the cache; the next hook call simply
    // treats the session as fresh instead of blocking the host's hook chain.
    return false
  }
}

function readCounter(previous, field) {
  const value = previous[field]
  return Number.isSafeInteger(value) && value >= 0 ? value : 0
}

function buildPlan({
  host,
  flags,
  root,
  env,
  event,
  sessionId,
  forceEvent,
  counterField,
  now
}) {
  const options = hookOptions(host, flags)
  if (options.error) return { error: options.error }

  const workspace = path.resolve(root)
  // A host reminder hook may be installed globally. Stay completely silent in
  // projects that never opted into a research workspace: no output, cache, or
  // state writes, so unrelated coding sessions are unaffected.
  const probe = buildReminder(workspace, { maxChars: options.maxChars, now })
  if (probe.state.initialized !== true) return { silent: true, shouldInject: false }

  const key = crypto.createHash('sha256').update(`${host}\0${sessionId}\0${workspace}`).digest('hex').slice(0, 32)
  const cacheFile = path.join(cacheDir(env), `${key}.json`)
  const previous = readCache(cacheFile) ?? {}
  const previousFingerprint = typeof previous.fingerprint === 'string' ? previous.fingerprint : ''
  const eventsSinceInjection = readCounter(previous, counterField)
  const force = flags.force === true || forceEvent
  const heartbeatDue = !force && options.heartbeat > 0 && previousFingerprint !== '' && eventsSinceInjection + 1 >= options.heartbeat

  const first = buildReminder(workspace, { maxChars: options.maxChars, now, since: force ? '' : previousFingerprint })
  const shouldInject = force || first.unchanged === false || heartbeatDue
  const data = shouldInject && first.unchanged ? buildReminder(workspace, { maxChars: options.maxChars, now }) : first
  writeCache(cacheFile, {
    version: 1,
    fingerprint: data.fingerprint,
    [counterField]: shouldInject ? 0 : eventsSinceInjection + 1,
    updatedAt: data.generatedAt
  })
  return { data, shouldInject }
}

function runPromptHook(host, { flags = {}, root, payload = {}, env = process.env, stream = process.stdout, stderr = process.stderr, now = Date.now() } = {}) {
  const events = HOST_EVENTS[host]
  const event = typeof payload.hook_event_name === 'string' && payload.hook_event_name !== ''
    ? payload.hook_event_name
    : 'UserPromptSubmit'
  if (!events.has(event)) {
    return hookError(host, stderr, `unsupported hook_event_name "${event}" (expected SessionStart or UserPromptSubmit)`)
  }
  const sessionId = typeof payload.session_id === 'string' && payload.session_id.trim() !== ''
    ? payload.session_id.trim()
    : (typeof env.RSTEAM_SESSION_ID === 'string' ? env.RSTEAM_SESSION_ID.trim() : '')
  if (sessionId === '') {
    return hookError(host, stderr, 'hook input needs session_id on stdin (or RSTEAM_SESSION_ID in the environment)')
  }

  const plan = buildPlan({
    host,
    flags,
    root,
    env,
    event,
    sessionId,
    forceEvent: event === 'SessionStart',
    counterField: 'promptsSinceInjection',
    now
  })
  if (plan.error) return hookError(host, stderr, plan.error)
  if (plan.silent) return EXIT_OK

  if (plan.shouldInject) {
    stream.write(`${JSON.stringify({
      hookSpecificOutput: {
        hookEventName: event,
        additionalContext: plan.data.text
      }
    })}\n`)
  }
  return EXIT_OK
}

/**
 * Claude Code / Codex hook adapter: both hosts use hook_event_name,
 * session_id and hookSpecificOutput.additionalContext on stdin/stdout.
 */
export function runClaudeHook(options = {}) {
  return runPromptHook('claude', options)
}

export function runCodexHook(options = {}) {
  return runPromptHook('codex', options)
}

/**
 * Antigravity hook adapter: hooks.json handlers receive camelCase fields
 * (conversationId, rootConversationId, hookEventName) and return injectSteps;
 * PreInvocation runs before each model call. Injected steps persist, so an
 * unchanged state is silent ({}) unless --force or --heartbeat is used.
 */
export function runAgyHook({ flags = {}, root, payload = {}, env = process.env, stream = process.stdout, stderr = process.stderr, now = Date.now() } = {}) {
  const events = HOST_EVENTS.agy
  const event = typeof payload.hookEventName === 'string' ? payload.hookEventName.trim() : ''
  if (!events.has(event)) {
    return hookError('agy', stderr, `unsupported hookEventName "${event}" (expected SessionStart or PreInvocation)`)
  }
  const sessionId = [payload.conversationId, payload.rootConversationId, env.RSTEAM_SESSION_ID]
    .find((value) => typeof value === 'string' && value.trim() !== '')
    ?.trim() ?? ''
  if (sessionId === '') {
    return hookError('agy', stderr, 'hook input needs conversationId on stdin (or RSTEAM_SESSION_ID in the environment)')
  }

  const plan = buildPlan({
    host: 'agy',
    flags,
    root,
    env,
    event,
    sessionId,
    forceEvent: event === 'SessionStart',
    counterField: 'invocationsSinceInjection',
    now
  })
  if (plan.error) return hookError('agy', stderr, plan.error)
  if (plan.silent) {
    stream.write('{}\n')
    return EXIT_OK
  }

  if (plan.shouldInject) {
    stream.write(`${JSON.stringify({
      injectSteps: [
        {
          systemMessage: {
            systemMessage: plan.data.text
          }
        }
      ]
    })}\n`)
  } else {
    stream.write('{}\n')
  }
  return EXIT_OK
}

export function runHookCommand({ host, flags = {}, root, payload = {}, env = process.env, stream = process.stdout, stderr = process.stderr, now = Date.now() } = {}) {
  const options = { flags, root, payload, env, stream, stderr, now }
  if (host === 'claude') return runClaudeHook(options)
  if (host === 'codex') return runCodexHook(options)
  if (host === 'agy') return runAgyHook(options)
  return hookError(host || '', stderr, `unknown host "${host || ''}"; supported: ${HOOK_HOSTS.join(', ')}`)
}
