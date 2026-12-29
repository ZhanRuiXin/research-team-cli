import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { worklogDirs, writePlan } from './worklog.js'
import { normalizeRepoPath } from './project.js'

const execFileAsync = promisify(execFile)

const GITIGNORE_TEMPLATE = `.research/.lock
.research/.idempotency.json
tmp/
*.log
__pycache__/
.venv/
.dsh-worktrees/
`

async function runGit(cwd, args) {
  return execFileAsync('git', args, {
    cwd,
    windowsHide: true,
    maxBuffer: 1024 * 1024,
    env: { ...process.env, LC_ALL: 'C' }
  })
}

function oneLine(value) {
  return String(value === null || value === undefined ? '' : value).replace(/\s+/g, ' ').trim()
}

export async function initWorkspace(cwd, objective = '') {
  const created = []
  const notes = []
  let repoRoot
  try {
    const { stdout } = await runGit(cwd, ['rev-parse', '--show-toplevel'])
    repoRoot = stdout.trim()
    notes.push(`git: already inside a repository at ${repoRoot}`)
  } catch {
    repoRoot = undefined
  }

  let gitState
  if (repoRoot !== undefined) {
    gitState = 'existing'
  } else {
    try {
      await runGit(cwd, ['init'])
      gitState = 'created'
      notes.push('git: initialized a new repository (nothing committed)')
    } catch (error) {
      gitState = 'failed'
      notes.push(`git: init failed (${oneLine(error instanceof Error ? error.message : error)})`)
    }
  }

  const dirs = worklogDirs(cwd)
  if (!fs.existsSync(dirs.planFile)) {
    const goal = oneLine(objective)
    writePlan(cwd, { objective: goal.length > 0 ? goal : 'TODO' })
    created.push('.research/worklog/plan.json')
  } else {
    notes.push('worklog: the JSON store already exists; nothing was overwritten')
  }
  const legacy = ['PLAN.md', 'INDEX.md'].filter((name) => fs.existsSync(path.join(cwd, 'worklog', name)))
  if (legacy.length > 0) {
    notes.push(
      'legacy worklog detected at worklog/: run `rsteam migrate scan`, then `rsteam migrate plan`, then `rsteam migrate apply --confirm` after user approval; nothing was imported here'
    )
  }

  if (gitState === 'created') {
    const ignorePath = path.join(cwd, '.gitignore')
    if (!fs.existsSync(ignorePath)) {
      fs.writeFileSync(ignorePath, GITIGNORE_TEMPLATE, 'utf8')
      created.push('.gitignore')
    }
  }

  return {
    cwd,
    gitState,
    ...(repoRoot === undefined ? {} : { repoRoot }),
    created,
    notes
  }
}

export const WRITE_ENVELOPES = Object.freeze({
  advisor: Object.freeze([]),
  researcher: Object.freeze(['literature/', 'notes/', '.research/docs/', '.research/literature.json']),
  data: Object.freeze(['data/', 'manifests/', 'scripts/', 'reports/', 'docs/reports/']),
  designer: Object.freeze(['docs/design/', '.research/designs/', '.research/architecture/']),
  builder: Object.freeze(['src/', 'configs/', 'tests/']),
  runner: Object.freeze(['runs/', 'logs/', 'checkpoints/']),
  reviewer: Object.freeze([]),
  writer: Object.freeze(['docs/paper/', 'docs/figures/', 'paper/', 'figures/']),
  lead: null
})

const INTERNAL_STATE_PATHS = Object.freeze([
  '.research/.lock',
  '.research/.idempotency.json',
  '.research/library-log.jsonl',
  '.research/worklog/',
  '.research/decisions.jsonl',
  '.research/evidence.jsonl',
  '.research/schema.json',
  '.research/migration-report.json',
  '.research/experiment-settings.json',
  '.research/architecture-settings.json',
  '.research/team/'
])

function isInternalStatePath(file) {
  const normalized = normalizeRepoPath(file)
  return INTERNAL_STATE_PATHS.some((entry) => (
    entry.endsWith('/') ? normalized === entry.slice(0, -1) || normalized.startsWith(entry) : normalized === entry
  ))
}

const DOCS_REPORT_DIR = /^\d{3}-[a-z0-9][a-z0-9-]*$/
const DOCS_PAPER_FILE = /^(main|\d{2}-[a-z0-9][a-z0-9-]*)\.(tex|md|docx?|pdf)$/
const DOCS_FIGURE_FILE = /^fig-[a-z0-9][a-z0-9-]*\.(pdf|svg|png|jpe?g|eps|webp)$/
const DOCS_SLUG_SEGMENT = /^[a-z0-9][a-z0-9._-]*$/
const DOCS_UPPER_OK = new Set(['INDEX.md', 'README.md'])
const DOCS_COPY_VARIANT = /(?:[-_.](?:v\d+|version[-_]?\d+|final(?:[-_]?\d+)?|copy(?:[-_]?\d+)?|draft(?:[-_]?\d+)?|old|bak|backup)|[-_](?:19|20)\d{2}[-_]?\d{2}[-_]?\d{2}|[-_]?\d{8})$/i

export function docsNamingIssues(files, designIds = []) {
  const ids = new Set(designIds.filter((id) => typeof id === 'string'))
  const issues = []
  const seen = new Set()
  for (const file of Array.isArray(files) ? files : []) {
    const rel = normalizeRepoPath(file)
    if (!rel.startsWith('docs/') || seen.has(rel)) continue
    seen.add(rel)
    const parts = rel.slice('docs/'.length).split('/')
    const loose = parts.filter((part) => !DOCS_SLUG_SEGMENT.test(part) && !DOCS_UPPER_OK.has(part))
    if (loose.length > 0) {
      issues.push(`${rel}: each path segment is a lowercase ASCII slug, got ${loose.map((part) => `"${part}"`).join(', ')}`)
      continue
    }
    const variant = parts.some((part) => {
      const stem = part.includes('.') ? part.slice(0, part.lastIndexOf('.')) : part
      return DOCS_COPY_VARIANT.test(stem)
    })
    if (variant) {
      issues.push(`${rel}: replace revisions in place; do not create -v2, final, dated, or copied variants`)
      continue
    }
    const [area, second, ...rest] = parts
    if (area === 'reports') {
      if (second === undefined) continue
      if (second === 'INDEX.md' && rest.length === 0) continue
      if (!DOCS_REPORT_DIR.test(second)) {
        issues.push(`${rel}: a report series numbers its folders 001-<slug> (three digits, append-only, never renumbered)`)
      }
      continue
    }
    if (area === 'design') {
      if (second === undefined) continue
      if (rest.length > 0) {
        issues.push(`${rel}: a design document is one file directly under docs/design/, not a subdirectory`)
        continue
      }
      const base = second.endsWith('.md') ? second.slice(0, -3) : second
      if (!second.endsWith('.md')) {
        issues.push(`${rel}: the design document is markdown named after its design id (docs/design/<design-id>.md)`)
      } else if (ids.size > 0 && !ids.has(base)) {
        issues.push(`${rel}: no design record "${base}" under .research/designs/ — create it with \`rsteam design save\`, or name the file after an existing design id`)
      }
      continue
    }
    if (area === 'paper' && second !== undefined) {
      if (!DOCS_PAPER_FILE.test(second)) {
        issues.push(`${rel}: the paper entry is main.tex and its sections are NN-<slug>.tex (two digits), with exports sharing the stem`)
      }
      continue
    }
    if (area === 'figures' && second !== undefined && !DOCS_FIGURE_FILE.test(second)) {
      issues.push(`${rel}: a shared figure is named fig-<slug>.<ext> (pdf, svg, png, jpg, eps or webp)`)
    }
  }
  return issues
}

export function checkScope(role, files, envelopes = WRITE_ENVELOPES) {
  if (!Object.prototype.hasOwnProperty.call(envelopes, role)) {
    return { error: `unknown role "${role}"; expected one of ${Object.keys(envelopes).join(', ')}` }
  }
  const envelope = envelopes[role]
  const allowed = []
  const violations = []
  for (const file of Array.isArray(files) ? files : []) {
    const normalized = normalizeRepoPath(file)
    if (normalized === '') continue
    if (isInternalStatePath(normalized)) continue
    const inside = envelope === null || envelope.some((root) => {
      const prefix = root.endsWith('/') ? root : `${root}/`
      return normalized === root || normalized.startsWith(prefix)
    })
    if (inside) allowed.push(normalized)
    else violations.push(normalized)
  }
  return { role, allowed, violations, ok: violations.length === 0, envelope }
}

function normalizeAllowPrefixes(allow) {
  const prefixes = []
  for (const value of Array.isArray(allow) ? allow : []) {
    const normalized = normalizeRepoPath(String(value ?? '').trim()).replace(/^\.\//, '').replace(/\/+$/, '')
    if (normalized === '' || prefixes.includes(normalized)) continue
    prefixes.push(normalized)
  }
  return prefixes
}

/**
 * Single-researcher scope check (Research Mode semantics): every changed file
 * outside internal state must sit under one explicit project-relative prefix.
 */
export function checkAllowedScope(files, allow = []) {
  const prefixes = normalizeAllowPrefixes(allow)
  const allowed = []
  const violations = []
  for (const file of Array.isArray(files) ? files : []) {
    const normalized = normalizeRepoPath(file)
    if (normalized === '') continue
    if (isInternalStatePath(normalized)) continue
    const inside = prefixes.some((prefix) => prefix === '.' || normalized === prefix || normalized.startsWith(`${prefix}/`))
    if (inside) allowed.push(normalized)
    else violations.push(normalized)
  }
  return { mode: 'lite', allow: prefixes, allowed, violations, ok: violations.length === 0 }
}

async function changedFiles(root, { paths, base, head } = {}) {
  let files
  if (Array.isArray(paths) && paths.length > 0) {
    files = paths
  } else if (typeof base === 'string' && base.trim() !== '') {
    const targetHead = typeof head === 'string' && head.trim() !== '' ? head.trim() : 'HEAD'
    try {
      const result = await runGit(root, ['diff', '--name-only', `${base.trim()}..${targetHead}`])
      files = String(result.stdout ?? '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
    } catch (error) {
      return { error: `Cannot read the git diff: ${oneLine(error instanceof Error ? error.message : error)}` }
    }
  } else {
    return { error: 'Pass paths, or base (with an optional head) to read a git diff.' }
  }
  return { files }
}

function researchDesignIds(root) {
  const designIds = []
  try {
    const dir = path.join(root, '.research', 'designs')
    for (const name of fs.readdirSync(dir)) {
      if (name.endsWith('.json')) designIds.push(name.slice(0, -5))
    }
  } catch {}
  return designIds
}

export async function checkGitScope(root, { role, paths, base, head } = {}) {
  const changed = await changedFiles(root, { paths, base, head })
  if (changed.error !== undefined) return { root, error: changed.error }
  const scope = checkScope(role, changed.files)
  if (scope.error !== undefined) return { root, ...scope }
  return {
    root,
    ...scope,
    files: changed.files.map(normalizeRepoPath),
    naming: docsNamingIssues(changed.files, researchDesignIds(root))
  }
}

export async function checkGitAllowedScope(root, { allow, paths, base, head } = {}) {
  if (!Array.isArray(allow)) {
    return { root, error: 'allow must be an array of project-relative path prefixes' }
  }
  const changed = await changedFiles(root, { paths, base, head })
  if (changed.error !== undefined) return { root, error: changed.error }
  const scope = checkAllowedScope(changed.files, allow)
  return {
    root,
    ...scope,
    files: changed.files.map(normalizeRepoPath),
    naming: docsNamingIssues(changed.files, researchDesignIds(root))
  }
}
