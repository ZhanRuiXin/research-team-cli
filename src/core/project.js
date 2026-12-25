import fs from 'node:fs'
import path from 'node:path'

/** Convert Windows or mixed separators into clean POSIX repo-relative paths. */
export function normalizeRepoPath(file) {
  return String(file ?? '').replace(/\\/g, '/').replace(/^\.\//, '')
}

function hasResearchDir(dir) {
  try {
    return fs.statSync(path.join(dir, '.research')).isDirectory()
  } catch {
    return false
  }
}

function gitCommonRepoRoot(startDir) {
  const dotGit = path.join(startDir, '.git')
  let stat
  try {
    stat = fs.statSync(dotGit)
  } catch {
    return undefined
  }
  if (stat.isDirectory()) return startDir
  if (!stat.isFile()) return undefined
  try {
    const content = fs.readFileSync(dotGit, 'utf8')
    const match = content.match(/^gitdir:\s*(.+)$/m)
    if (!match) return undefined
    const gitDir = path.resolve(startDir, match[1].trim())
    const commonDirFile = path.join(gitDir, 'commondir')
    if (fs.existsSync(commonDirFile)) {
      const commonRel = fs.readFileSync(commonDirFile, 'utf8').trim()
      const commonGitDir = path.resolve(gitDir, commonRel)
      if (path.basename(commonGitDir) === '.git') return path.dirname(commonGitDir)
      return path.dirname(commonGitDir)
    }
    const worktreesMarker = `${path.sep}.git${path.sep}worktrees${path.sep}`
    const idx = gitDir.indexOf(worktreesMarker)
    if (idx !== -1) return gitDir.slice(0, idx)
  } catch {
    return undefined
  }
  return undefined
}

/**
 * Resolve the shared project root without any host-specific registry.
 * Priority:
 *   1. explicit `root` option (--root)
 *   2. `env.RSTEAM_ROOT`
 *   3. nearest ancestor inside the enclosing git repository containing `.research/`
 *      (a directory outside any git repo never inherits a stray ancestor `.research/`)
 *   4. git repo / worktree main repo (if it contains `.research/`, return it;
 *      otherwise return the git toplevel when not initializing a specific dir)
 *   5. resolved `cwd`
 */
export function resolveProjectRoot({ root, cwd = process.cwd(), env = process.env, forInit = false } = {}) {
  if (typeof root === 'string' && root.trim() !== '') {
    return path.resolve(root.trim())
  }
  if (typeof env?.RSTEAM_ROOT === 'string' && env.RSTEAM_ROOT.trim() !== '') {
    return path.resolve(env.RSTEAM_ROOT.trim())
  }
  const start = path.resolve(cwd)
  if (hasResearchDir(start)) return start

  // Find the enclosing git boundary first. A `.research/` above that boundary
  // belongs to an unrelated parent directory (for example a stray workspace
  // left in the system temp folder) and must not capture `start`.
  let current = start
  let firstGitTop
  while (true) {
    if (gitCommonRepoRoot(current) !== undefined) {
      firstGitTop = current
      break
    }
    const parent = path.dirname(current)
    if (parent === current) break
    current = parent
  }
  if (firstGitTop === undefined) return start

  // Prefer the nearest `.research/` inside this repository (including the
  // worktree root itself) before falling back to the worktree's common root.
  current = start
  while (true) {
    if (hasResearchDir(current)) return current
    if (current === firstGitTop) break
    current = path.dirname(current)
  }
  const common = gitCommonRepoRoot(firstGitTop)
  if (common !== undefined && hasResearchDir(common)) return common
  if (!forInit) return firstGitTop
  return start
}

export function resolveActor({ by, env = process.env } = {}) {
  if (typeof by === 'string' && by.trim() !== '') return by.trim().slice(0, 40)
  if (typeof env?.RSTEAM_ACTOR === 'string' && env.RSTEAM_ACTOR.trim() !== '') {
    return env.RSTEAM_ACTOR.trim().slice(0, 40)
  }
  return ''
}

export function resolveEnforcedRole({ env = process.env } = {}) {
  if (typeof env?.RSTEAM_ROLE === 'string' && env.RSTEAM_ROLE.trim() !== '') {
    return env.RSTEAM_ROLE.trim().toLowerCase()
  }
  return ''
}
