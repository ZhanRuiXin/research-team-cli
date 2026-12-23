import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const BIN = path.join(HERE, '..', 'bin', 'rsteam.js')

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

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rsteam-cli-'))
}

test('CLI contract: non-TTY JSON envelope, exit codes, human gate, idempotency, read-only resume, and setup', () => {
  const root = makeTmp()
  try {
    // Read-only resume on uninitialized dir must NOT create .research/
    const emptyResume = run(['resume', '--compact'], { cwd: root })
    assert.equal(emptyResume.status, 0)
    assert.equal(emptyResume.json.ok, true)
    assert.equal(emptyResume.json.data.initialized, false)
    assert.equal(emptyResume.json.meta.schema_version, '1.0.0')
    assert.equal(fs.existsSync(path.join(root, '.research')), false)

    // schema introspection
    const schema = run(['schema', 'exp.register'], { cwd: root })
    assert.equal(schema.status, 0)
    assert.equal(schema.json.data.method, 'exp.register')

    // progressive --help
    const help = run(['--help'], { cwd: root })
    assert.equal(help.status, 0)
    assert.match(help.stdout, /rsteam \(research-team-cli\)/)

    // --dry-run does not touch disk
    const dryInit = run(['init', '--objective', 'Dry', '--dry-run'], { cwd: root })
    assert.equal(dryInit.status, 0)
    assert.equal(dryInit.json.data.dryRun, true)
    assert.equal(fs.existsSync(path.join(root, '.research')), false)

    // init
    const init = run(['init', '--objective', 'CLI Test Goal'], { cwd: root })
    assert.equal(init.status, 0)
    assert.equal(init.json.ok, true)

    // --stdin + --idempotency-key + RSTEAM_ACTOR
    const created = run(
      ['worklog', 'update', '--stdin', '--idempotency-key', 'idem-1'],
      {
        cwd: root,
        env: { RSTEAM_ACTOR: 'codex' },
        input: JSON.stringify({ id: 't-cli', title: 'Test Gate', owner: 'builder', kind: 'gated' })
      }
    )
    assert.equal(created.status, 0)
    assert.equal(created.json.data.created, true)

    const replayed = run(
      ['worklog', 'update', '--stdin', '--idempotency-key', 'idem-1'],
      {
        cwd: root,
        env: { RSTEAM_ACTOR: 'codex' },
        input: JSON.stringify({ id: 't-cli', title: 'Test Gate', owner: 'builder', kind: 'gated' })
      }
    )
    assert.equal(replayed.status, 0)
    assert.equal(replayed.json.meta.idempotent_replay, true)

    // RSTEAM_ROLE blocks claiming another role's item (exit 3)
    const restricted = run(['worklog', 'claim', '--id', 't-cli', '--owner', 'builder'], {
      cwd: root,
      env: { RSTEAM_ROLE: 'reviewer' }
    })
    assert.equal(restricted.status, 3)
    assert.equal(restricted.json.error.action, 'pause_and_review')

    // Claim properly
    assert.equal(run(['worklog', 'claim', '--id', 't-cli', '--owner', 'builder'], { cwd: root, env: { RSTEAM_ACTOR: 'codex' } }).status, 0)

    // Self-closing gated item as done -> exit 4 (human_approval)
    const selfClose = run(['worklog', 'update', '--id', 't-cli', '--status', 'done'], { cwd: root })
    assert.equal(selfClose.status, 4)
    assert.equal(selfClose.json.error.action, 'human_approval')

    // Gate with evidence
    assert.equal(run(['worklog', 'gate', '--id', 't-cli', '--evidence', 'ok.log'], { cwd: root }).status, 0)

    // Non-TTY approve -> exit 4
    const blockedApprove = run(['approve', 'item', 't-cli', '--decision', 'accept'], { cwd: root })
    assert.equal(blockedApprove.status, 4)
    assert.equal(blockedApprove.json.error.code, 'HUMAN_APPROVAL_REQUIRED')

    // next & verify
    const next = run(['next'], { cwd: root })
    assert.equal(next.status, 0)
    assert.equal(next.json.data.reviewItems.needsHumanAcceptance.length, 1)

    const verify = run(['verify', '--item', 't-cli'], { cwd: root })
    assert.equal(verify.status, 0)
    assert.equal(verify.json.data.ok, true)

    // Human override approves
    const approved = run(['approve', 'item', 't-cli', '--decision', 'accept'], {
      cwd: root,
      env: { RSTEAM_HUMAN_APPROVAL: '1' }
    })
    assert.equal(approved.status, 0)
    assert.equal(approved.json.data.item.status, 'done')

    // Validation error -> exit 2
    const bad = run(['worklog', 'update', '--id', 'bad id with spaces', '--title', 'x'], { cwd: root })
    assert.equal(bad.status, 2)
    assert.equal(bad.json.error.action, 'fix_input')

    // Zotero unreachable -> exit 5
    const zDead = run(['zotero', 'status'], { cwd: root, env: { RSTEAM_ZOTERO_URL: 'http://127.0.0.1:1/api' } })
    assert.equal(zDead.status, 5)
    assert.equal(zDead.json.error.action, 'external_unavailable')

    // setup is idempotent
    const s1 = run(['setup', '--target', 'all'], { cwd: root })
    assert.equal(s1.status, 0)
    assert.equal(fs.existsSync(path.join(root, 'AGENTS.md')), true)
    assert.equal(fs.existsSync(path.join(root, 'CLAUDE.md')), true)
    assert.equal(fs.existsSync(path.join(root, '.agents', 'skills', 'research-core', 'SKILL.md')), true)

    const s2 = run(['setup', '--target', 'all'], { cwd: root })
    assert.equal(s2.status, 0)
    assert.equal(s2.json.data.updated.length, 0)

    // isolated --target skills --skills-dir writes only skills, no AGENTS.md/CLAUDE.md
    const isoRoot = makeTmp()
    const isoSkills = path.join(isoRoot, 'custom-skills')
    try {
      const sIso = run(['setup', '--target', 'skills', '--skills-dir', isoSkills], { cwd: isoRoot })
      assert.equal(sIso.status, 0)
      assert.equal(fs.existsSync(path.join(isoRoot, 'AGENTS.md')), false)
      assert.equal(fs.existsSync(path.join(isoRoot, 'CLAUDE.md')), false)
      assert.equal(fs.existsSync(path.join(isoSkills, 'research-core', 'SKILL.md')), true)
      assert.equal(fs.existsSync(path.join(isoSkills, 'research-write', 'SKILL.md')), true)
      assert.equal(sIso.json.data.updated.length, 6)
    } finally {
      fs.rmSync(isoRoot, { recursive: true, force: true })
    }

    // --format text renders human-readable text
    const txt = run(['resume', '--format', 'text'], { cwd: root })
    assert.equal(txt.status, 0)
    assert.match(txt.stdout, /Objective: CLI Test Goal/)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
