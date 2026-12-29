import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { checkGitScope, checkScope, docsNamingIssues, initWorkspace, resolveProjectRoot } from '../src/core/index.js'

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rsteam-scope-'))
}

test('initWorkspace is idempotent, creates .gitignore, and avoids nested git repos', async () => {
  const root = makeTmp()
  try {
    const first = await initWorkspace(root, 'My Goal')
    assert.equal(first.gitState, 'created')
    assert.equal(fs.existsSync(path.join(root, '.research', 'worklog', 'plan.json')), true)
    const gi = fs.readFileSync(path.join(root, '.gitignore'), 'utf8')
    assert.match(gi, /\.research\/\.lock/)

    const second = await initWorkspace(root, 'Another Goal')
    assert.equal(second.gitState, 'existing')
    assert.equal(second.created.length, 0)

    const nested = path.join(root, 'sub', 'dir')
    fs.mkdirSync(nested, { recursive: true })
    assert.equal(resolveProjectRoot({ cwd: nested, env: {} }), root)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('checkScope and docsNamingIssues enforce write envelopes and ignore internal state paths', () => {
  const ok = checkScope('builder', ['src/model.py', 'tests/test_model.py', '.research/.lock', '.research/worklog/plan.json'])
  assert.equal(ok.ok, true)
  assert.equal(ok.violations.length, 0)

  const bad = checkScope('reviewer', ['src/model.py'])
  assert.equal(bad.ok, false)
  assert.deepEqual(bad.violations, ['src/model.py'])

  const naming = docsNamingIssues(['docs/reports/bad_name/report.md', 'docs/figures/wrong.png', 'docs/reports/001-ok/report.md'], ['d-01'])
  assert.equal(naming.length, 2)
})

test('docsNamingIssues flags revision copies while allowing same-stem exports', () => {
  const copies = docsNamingIssues([
    'docs/reports/001-ok/report.md',
    'docs/reports/001-ok/report.docx',
    'docs/reports/001-ok/report-v2.md',
    'docs/reports/001-ok/report-final.pdf',
    'docs/reports/001-ok/report-2026-12-30.md'
  ])
  assert.equal(copies.length, 3)
  for (const issue of copies) assert.match(issue, /replace revisions in place/)
  const clean = docsNamingIssues(['docs/reports/001-ok/report.md', 'docs/reports/001-ok/report.docx', 'docs/design/question.md'], ['question'])
  assert.deepEqual(clean, [])
})

test('checkGitScope reads git diff range', async () => {
  const root = makeTmp()
  try {
    await initWorkspace(root, 'Scope')
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root })
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root })
    fs.mkdirSync(path.join(root, 'src'), { recursive: true })
    fs.writeFileSync(path.join(root, 'src', 'a.js'), 'export const a = 1\n')
    execFileSync('git', ['add', '.'], { cwd: root })
    execFileSync('git', ['commit', '-m', 'init'], { cwd: root })
    const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()

    fs.writeFileSync(path.join(root, 'src', 'b.js'), 'export const b = 2\n')
    execFileSync('git', ['add', '.'], { cwd: root })
    execFileSync('git', ['commit', '-m', 'add b'], { cwd: root })

    const res = await checkGitScope(root, { role: 'builder', base, head: 'HEAD' })
    assert.equal(res.ok, true)
    assert.deepEqual(res.allowed, ['src/b.js'])
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
