import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { LockError, normalizeRepoPath, readIdempotency, withWorkspaceLock, writeIdempotency } from '../src/core/index.js'

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rsteam-lock-'))
}

test('withWorkspaceLock acquires, releases, clears stale locks, and rejects busy locks', () => {
  const root = makeTmp()
  try {
    const val = withWorkspaceLock(root, () => 42)
    assert.equal(val, 42)
    const lockPath = path.join(root, '.research', '.lock')
    assert.equal(fs.existsSync(lockPath), false)

    // Fresh active lock causes LOCK_BUSY
    fs.mkdirSync(path.dirname(lockPath), { recursive: true })
    fs.writeFileSync(lockPath, JSON.stringify({ pid: 99999, at: new Date().toISOString() }))
    assert.throws(
      () => withWorkspaceLock(root, () => 1, { timeoutMs: 80, staleMs: 60000 }),
      (err) => err instanceof LockError && err.code === 'LOCK_BUSY'
    )

    // Stale lock is taken over automatically
    const old = new Date(Date.now() - 120000)
    fs.writeFileSync(lockPath, JSON.stringify({ pid: 99999, at: old.toISOString() }))
    fs.utimesSync(lockPath, old, old)
    const taken = withWorkspaceLock(root, () => 'recovered', { timeoutMs: 200, staleMs: 5000 })
    assert.equal(taken, 'recovered')
    assert.equal(fs.existsSync(lockPath), false)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('idempotency store and POSIX path normalization', () => {
  const root = makeTmp()
  try {
    assert.equal(readIdempotency(root, 'k1'), undefined)
    writeIdempotency(root, 'k1', { id: 't-1', created: true })
    assert.deepEqual(readIdempotency(root, 'k1'), { id: 't-1', created: true })
    assert.equal(normalizeRepoPath('.\\docs\\paper\\main.tex'), 'docs/paper/main.tex')
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
