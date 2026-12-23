import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const LOCK_FILE = path.join('.research', '.lock')
const IDEMPOTENCY_FILE = path.join('.research', '.idempotency.json')
const MAX_IDEMPOTENCY_ENTRIES = 200

export class LockError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'LockError'
    this.code = code
  }
}

function sleepSync(ms) {
  const buf = new SharedArrayBuffer(4)
  Atomics.wait(new Int32Array(buf), 0, 0, Math.max(1, ms))
}

function sleepAsync(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(1, ms)))
}

function isLockStale(lockPath, staleMs) {
  try {
    const stat = fs.statSync(lockPath)
    if (Date.now() - stat.mtimeMs > staleMs) return true
    const raw = fs.readFileSync(lockPath, 'utf8')
    const parsed = JSON.parse(raw)
    if (typeof parsed?.at === 'string') {
      const atMs = Date.parse(parsed.at)
      if (Number.isFinite(atMs) && Date.now() - atMs > staleMs) return true
    }
  } catch {
    return false
  }
  return false
}

function tryAcquire(lockPath, staleMs) {
  fs.mkdirSync(path.dirname(lockPath), { recursive: true })
  try {
    const fd = fs.openSync(lockPath, 'wx')
    const payload = JSON.stringify({
      pid: process.pid,
      host: os.hostname(),
      at: new Date().toISOString()
    })
    fs.writeFileSync(fd, `${payload}\n`, 'utf8')
    fs.closeSync(fd)
    return true
  } catch (error) {
    if (error?.code !== 'EEXIST') throw error
    if (isLockStale(lockPath, staleMs)) {
      try {
        fs.unlinkSync(lockPath)
      } catch {
        // another waiter may have cleared it
      }
      try {
        const fd = fs.openSync(lockPath, 'wx')
        const payload = JSON.stringify({
          pid: process.pid,
          host: os.hostname(),
          at: new Date().toISOString()
        })
        fs.writeFileSync(fd, `${payload}\n`, 'utf8')
        fs.closeSync(fd)
        return true
      } catch (retryError) {
        if (retryError?.code === 'EEXIST') return false
        throw retryError
      }
    }
    return false
  }
}

function release(lockPath) {
  try {
    fs.unlinkSync(lockPath)
  } catch {
    // already released
  }
}

/**
 * Acquire a cross-process workspace mutex at `.research/.lock` synchronously.
 * Read commands must NEVER call this so they stay strictly side-effect free.
 */
export function withWorkspaceLock(root, fn, { timeoutMs = 5000, staleMs = 30000 } = {}) {
  const lockPath = path.join(root, LOCK_FILE)
  const deadline = Date.now() + timeoutMs
  let delay = 15
  while (!tryAcquire(lockPath, staleMs)) {
    if (Date.now() >= deadline) {
      throw new LockError(
        'LOCK_BUSY',
        `Workspace lock is held by another process (${lockPath}). Retry shortly or inspect stale lock.`
      )
    }
    sleepSync(delay)
    delay = Math.min(100, Math.round(delay * 1.5))
  }
  try {
    return fn()
  } finally {
    release(lockPath)
  }
}

/**
 * Async variant of withWorkspaceLock for HTTP handlers and async commands.
 */
export async function withWorkspaceLockAsync(root, fn, { timeoutMs = 5000, staleMs = 30000 } = {}) {
  const lockPath = path.join(root, LOCK_FILE)
  const deadline = Date.now() + timeoutMs
  let delay = 15
  while (!tryAcquire(lockPath, staleMs)) {
    if (Date.now() >= deadline) {
      throw new LockError(
        'LOCK_BUSY',
        `Workspace lock is held by another process (${lockPath}). Retry shortly or inspect stale lock.`
      )
    }
    await sleepAsync(delay)
    delay = Math.min(100, Math.round(delay * 1.5))
  }
  try {
    return await fn()
  } finally {
    release(lockPath)
  }
}

function readIdempotencyStore(root) {
  const file = path.join(root, IDEMPOTENCY_FILE)
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.entries)) {
      return parsed.entries
    }
  } catch {
    // missing or unreadable
  }
  return []
}

export function readIdempotency(root, key) {
  if (typeof key !== 'string' || key.trim() === '') return undefined
  const entries = readIdempotencyStore(root)
  const hit = entries.find((entry) => entry && entry.key === key)
  return hit ? hit.result : undefined
}

export function writeIdempotency(root, key, result) {
  if (typeof key !== 'string' || key.trim() === '') return
  const file = path.join(root, IDEMPOTENCY_FILE)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const entries = readIdempotencyStore(root).filter((entry) => entry && entry.key !== key)
  entries.push({ key, at: new Date().toISOString(), result })
  const trimmed = entries.slice(-MAX_IDEMPOTENCY_ENTRIES)
  const tmp = `${file}.${process.pid}.tmp`
  try {
    fs.writeFileSync(tmp, `${JSON.stringify({ version: 1, entries: trimmed }, null, 2)}\n`, { flag: 'w' })
    fs.renameSync(tmp, file)
  } finally {
    fs.rmSync(tmp, { force: true })
  }
}
