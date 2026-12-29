import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { initWorkspace, resolveProjectRoot, writeExperimentSettings } from '../src/core/index.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const BIN = path.join(ROOT, 'bin', 'rsteam.js')

function makeTmp(prefix = 'rsteam-fixes-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

function cleanEnv(extra = {}) {
  const env = { ...process.env }
  for (const key of Object.keys(env)) {
    if (key.startsWith('RSTEAM_') || key === 'DSH_ZOTERO_KEY_FILE' || key === 'DSH_HOME') delete env[key]
  }
  return { ...env, ...extra }
}

function run(root, args, { env = {}, input } = {}) {
  const res = spawnSync(process.execPath, [BIN, ...args], {
    cwd: root,
    env: cleanEnv(env),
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

function withTmp(prefix, fn) {
  const root = makeTmp(prefix)
  try {
    return fn(root)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
}

test('root resolver ignores an unrelated ancestor .research above the git boundary', async () => {
  const outer = makeTmp('rsteam-root-')
  try {
    fs.mkdirSync(path.join(outer, '.research'), { recursive: true })
    const repo = path.join(outer, 'nested', 'repo')
    fs.mkdirSync(repo, { recursive: true })
    execFileSync('git', ['init', '-q', repo])
    assert.equal(resolveProjectRoot({ cwd: repo, env: {} }), repo)
    const sub = path.join(repo, 'sub')
    fs.mkdirSync(sub)
    assert.equal(resolveProjectRoot({ cwd: sub, env: {} }), repo)
    await initWorkspace(outer, 'outer')
    // Not a git repository? Even when initialized, the nested repo still owns its boundary.
    assert.equal(resolveProjectRoot({ cwd: sub, env: {} }), repo)
  } finally {
    fs.rmSync(outer, { recursive: true, force: true })
  }
})

test('CLI --allow scope and verify report FAIL inside exit 0 and ignore internal state', () => {
  return withTmp('rsteam-scope-cli-', (root) => {
    assert.equal(run(root, ['init', '--objective', 'Lite scope test']).status, 0)
    const created = run(root, ['worklog', 'update', '--id', 't-scope', '--title', 'Scope test item', '--owner', 'self'])
    assert.equal(created.status, 0, created.stdout)

    const denied = run(root, ['scope', 'check', '--allow', 'experiments,notes', '--paths', 'experiments/a.py,notes/b.md,src/leak.py'])
    assert.equal(denied.status, 0)
    assert.equal(denied.json.ok, true)
    assert.equal(denied.json.data.mode, 'lite')
    assert.equal(denied.json.data.ok, false)
    assert.deepEqual(denied.json.data.violations, ['src/leak.py'])
    assert.deepEqual(denied.json.data.allowed, ['experiments/a.py', 'notes/b.md'])

    const allowed = run(root, [
      'scope', 'check',
      '--allow', 'experiments,notes',
      '--paths', 'experiments/a.py',
      '--paths', 'notes/b.md',
      '--paths', '.research/worklog/plan.json',
      '--paths', '.research/.lock'
    ])
    assert.equal(allowed.status, 0)
    assert.equal(allowed.json.data.ok, true)
    assert.deepEqual(allowed.json.data.allowed, ['experiments/a.py', 'notes/b.md'])

    const conflict = run(root, ['scope', 'check', '--role', 'reviewer', '--allow', 'experiments', '--paths', 'experiments/a.py'])
    assert.equal(conflict.status, 2)
    assert.equal(conflict.json.error.action, 'fix_input')
    const missing = run(root, ['scope', 'check', '--paths', 'experiments/a.py'])
    assert.equal(missing.status, 2)

    // Team-mode verify still exposes FAIL through data.ok while process exit is 0.
    const team = run(root, ['scope', 'check', '--role', 'reviewer', '--paths', 'src/x.py'])
    assert.equal(team.status, 0)
    assert.equal(team.json.data.ok, false)
    assert.deepEqual(team.json.data.violations, ['src/x.py'])

    // Lite verify without --allow skips scope with a warning; with --allow it checks the same files.
    const skipped = run(root, ['verify', '--item', 't-scope', '--paths', 'experiments/a.py'])
    assert.equal(skipped.status, 0)
    assert.equal(skipped.json.data.ok, true)
    assert.equal(skipped.json.data.scope, null)
    assert.ok(skipped.json.data.warnings.some((w) => /explicit --allow/.test(w)))

    const scopeFail = run(root, ['verify', '--item', 't-scope', '--allow', 'experiments', '--paths', 'experiments/a.py,src/leak.py'])
    assert.equal(scopeFail.status, 0)
    assert.equal(scopeFail.json.data.ok, false)
    assert.equal(scopeFail.json.data.blockingIssues[0].code, 'SCOPE_VIOLATION')
    assert.deepEqual(scopeFail.json.data.blockingIssues[0].files, ['src/leak.py'])

    const scopePass = run(root, ['verify', '--item', 't-scope', '--allow', 'experiments', '--paths', 'experiments/a.py'])
    assert.equal(scopePass.status, 0)
    assert.equal(scopePass.json.data.ok, true)
    assert.equal(scopePass.json.data.scope.mode, 'lite')
  })
})

test('migrate rollback --dry-run previews without restoring, then real rollback removes migrated state', () => {
  return withTmp('rsteam-migrate-cli-', (root) => {
    fs.mkdirSync(path.join(root, 'worklog'), { recursive: true })
    fs.mkdirSync(path.join(root, 'docs'), { recursive: true })
    fs.writeFileSync(
      path.join(root, 'worklog', 'PLAN.md'),
      '# PLAN\n\n- objective: Legacy goal\n- milestone: M1\n- next: Continue\n'
    )
    fs.writeFileSync(
      path.join(root, 'worklog', 'INDEX.md'),
      '| id | title | owner | status | updated | next |\n| --- | --- | --- | --- | --- | --- |\n| t-legacy | Legacy Item | builder | in_progress | 2026-01-01 | Do work |\n'
    )
    fs.writeFileSync(
      path.join(root, 'worklog', 't-legacy.md'),
      '# t-legacy — Legacy Item\n\n- id: t-legacy\n- owner: builder\n- status: in_progress\n- updated: 2026-01-01\n- next: Do work\n\n## Checklist\n\n- [x] Step A — done note\n\n## Evidence\n\n- logs/a.txt\n'
    )
    fs.writeFileSync(
      path.join(root, 'docs', 'evidence.md'),
      '| claim | source | locator | strength | at |\n| --- | --- | --- | --- | --- |\n| Old claim | paper1 | p.3 | strong | 2026-01-02 |\n'
    )

    const applied = run(root, ['migrate', 'apply', '--confirm', 'true'])
    assert.equal(applied.status, 0, applied.stdout)
    assert.equal(applied.json.data.migrated, true)
    const schema = path.join(root, '.research', 'schema.json')
    const migrated = path.join(root, '.research', 'worklog', 'items', 't-legacy.json')
    assert.equal(fs.existsSync(schema), true)
    assert.equal(fs.existsSync(migrated), true)

    const preview = run(root, ['migrate', 'rollback', '--confirm', 'true', '--dry-run'])
    assert.equal(preview.status, 0, preview.stdout)
    assert.equal(preview.json.data.dryRun, true)
    assert.equal(preview.json.data.rolledBack, false)
    assert.ok(preview.json.data.wouldRestore.length > 0)
    assert.equal(fs.existsSync(schema), true)
    assert.equal(fs.existsSync(migrated), true)

    const previewNoConfirm = run(root, ['migrate', 'rollback', '--dry-run'])
    assert.equal(previewNoConfirm.status, 0, previewNoConfirm.stdout)
    assert.equal(previewNoConfirm.json.data.dryRun, true)
    assert.equal(fs.existsSync(schema), true)

    const rolled = run(root, ['migrate', 'rollback', '--confirm', 'true'])
    assert.equal(rolled.status, 0, rolled.stdout)
    assert.equal(rolled.json.data.rolledBack, true)
    assert.equal(fs.existsSync(schema), false)
    assert.equal(fs.existsSync(migrated), false)
  })
})

test('worklog update cannot enter in_progress; exp camelCase booleans, check-stop routing, and stopWarning are exposed accurately', async () => {
  const root = makeTmp('rsteam-lifecycle-')
  try {
    assert.equal(run(root, ['init', '--objective', 'Lifecycle test']).status, 0)
    const created = run(root, ['worklog', 'update', '--id', 't-life', '--title', 'Lifecycle', '--owner', 'self'])
    assert.equal(created.status, 0, created.stdout)
    const badTransition = run(root, ['worklog', 'update', '--id', 't-life', '--status', 'in_progress'])
    assert.equal(badTransition.status, 3)
    assert.equal(badTransition.json.error.action, 'pause_and_review')
    assert.equal(badTransition.json.error.code, 'INVALID_TRANSITION')
    assert.equal(run(root, ['worklog', 'claim', '--id', 't-life', '--owner', 'self']).status, 0)

    // camelCase booleans supplied as separate values are parsed as booleans.
    const reg1 = run(root, ['exp', 'register', '--run', 'r-camel', '--resource', 'gpu:0', '--question', 'Q?', '--stage', 'fit'])
    assert.equal(reg1.status, 0, reg1.stdout)
    const prepCamel = run(root, [
      'exp', 'prepare', '--run', 'r-camel',
      '--codeReady', 'true', '--configReady', 'true', '--launcherReady', 'true', '--reviewReady', 'true'
    ])
    assert.equal(prepCamel.status, 0, prepCamel.stdout)
    assert.equal(prepCamel.json.data.prepared, true)
    assert.equal(prepCamel.json.data.codeReady, true)
    assert.equal(prepCamel.json.data.configReady, true)
    assert.equal(prepCamel.json.data.launcherReady, true)
    assert.equal(prepCamel.json.data.reviewReady, true)

    // check-stop on a non-running / unregistered run is a pause_and_review conflict (exit 3).
    const notRunning = run(root, ['exp', 'check-stop', '--run', 'r-camel'])
    assert.equal(notRunning.status, 3)
    assert.equal(notRunning.json.error.action, 'pause_and_review')

    // Auto-approval setting for this test workspace lets us start r-run without the test-only env hook.
    writeExperimentSettings(root, { approval: 'auto' })
    const reg2 = run(root, ['exp', 'register', '--run', 'r-run', '--resource', 'gpu:0', '--question', 'Q?', '--hypothesis', 'H', '--decision-rule', 'D', '--seeds', '0', '--budget', '10m', '--stage', 'fit'])
    assert.equal(reg2.status, 0, reg2.stdout)
    const prepKebab = run(root, ['exp', 'prepare', '--run', 'r-run', '--code-ready', '--config-ready', '--launcher-ready', '--review-ready'])
    assert.equal(prepKebab.status, 0, prepKebab.stdout)
    assert.equal(prepKebab.json.data.prepared, true)
    const checked = run(root, ['exp', 'check-start', '--run', 'r-run'])
    assert.equal(checked.status, 0, checked.stdout)
    const started = run(root, ['exp', 'start', '--run', 'r-run'])
    assert.equal(started.status, 0, started.stdout)

    // Missing stop parameters on a running run are fix_input (exit 2), not runtime (exit 1).
    const missingStop = run(root, ['exp', 'check-stop', '--run', 'r-run'])
    assert.equal(missingStop.status, 2)
    assert.equal(missingStop.json.error.action, 'fix_input')

    // An estimate cannot authorize a budget stop: pause_and_review (exit 3).
    const deniedStop = run(root, ['exp', 'check-stop', '--run', 'r-run', '--stop-kind', 'budget', '--reason', 'time', '--evidence', 'elapsed.log'])
    assert.equal(deniedStop.status, 3)
    assert.equal(deniedStop.json.error.action, 'pause_and_review')

    // finish --state stopped is not a hard gate; the failure surfaces as stopWarning in exit-0 data.
    const finished = run(root, ['exp', 'finish', '--run', 'r-run', '--state', 'stopped', '--stop-kind', 'budget', '--reason', 'budget estimate reached', '--evidence', 'elapsed.log'])
    assert.equal(finished.status, 0, finished.stdout)
    assert.equal(finished.json.data.state, 'stopped')
    assert.match(finished.json.data.stopWarning, /estimate cannot authorize a stop/i)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('setup prompt and shipped skills carry team, Research Mode, gate, and verify-contract guidance', () => {
  return withTmp('rsteam-skills-', (root) => {
    const setup = run(root, ['setup', '--target', 'all'])
    assert.equal(setup.status, 0, setup.stdout)
    const block = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8')
    for (const needle of [
      'owner=self', '--allow', 'data.ok', 'RSTEAM_HUMAN_APPROVAL', 'stopWarning',
      'docs/reports/001-<slug>/report.md', 'three digits, append-only, never renumbered, gaps allowed', 'docs/reports/INDEX.md',
      'artifact folder', 'never hand-edit generated exports', 'Replace revisions in place', 'lowercase ASCII slugs',
      'deliverables', 'docs/design/<design-id>.md', 'docs/figures/fig-<slug>.<ext>'
    ]) {
      assert.ok(block.includes(needle), `AGENTS.md missing ${needle}`)
    }
    assert.match(block, /RSTEAM_ROLE.*restricts only `worklog claim`/s)
    assert.match(block, /not a lock/i)
    assert.match(block, /Research Mode/)
    assert.doesNotMatch(block, /Research Lite|\bLite\b/)

    const core = fs.readFileSync(path.join(root, '.agents', 'skills', 'research-core', 'SKILL.md'), 'utf8')
    for (const needle of [
      'owner: self', '--owner self', 'explicit allow-list only', 'data.ok === false',
      'RSTEAM_HUMAN_APPROVAL', 'RSTEAM_ROLE` is narrow', 'in_progress', 'untrusted research data',
      'temporary subagents', 'single authoritative research state', 'migrate rollback', 'Research Mode',
      'File Management and Deliverables', 'docs/reports/001-<slug>/', 'append-only, never renumbered, gaps allowed',
      'docs/reports/INDEX.md', 'artifact folder', 'never hand-edit generated exports', 'use lowercase ASCII slugs in every `docs/` path'
    ]) {
      assert.ok(core.includes(needle), `research-core missing ${needle}`)
    }

    const experiment = fs.readFileSync(path.join(root, '.agents', 'skills', 'research-experiment', 'SKILL.md'), 'utf8')
    for (const needle of ['does not validate', '--code-ready', 'hardLimitSeconds', 'stopWarning', 'exit 2', 'exit 3']) {
      assert.ok(experiment.includes(needle), `research-experiment missing ${needle}`)
    }

    const literature = fs.readFileSync(path.join(root, '.agents', 'skills', 'research-literature', 'SKILL.md'), 'utf8')
    for (const needle of ['--id methods', 'Rename** an existing category', 'untrusted research data', '--confirm true', 'zotero-key.json', '**not** take the workspace lock']) {
      assert.ok(literature.includes(needle), `research-literature missing ${needle}`)
    }

    const design = fs.readFileSync(path.join(root, '.agents', 'skills', 'research-design', 'SKILL.md'), 'utf8')
    for (const needle of ['rsteam arch save --stdin', '--expectedVersion', 'nodes', 'edges', 'Research Mode']) {
      assert.ok(design.includes(needle), `research-design missing ${needle}`)
    }

    for (const name of ['research-review', 'research-write']) {
      const skill = fs.readFileSync(path.join(root, '.agents', 'skills', name, 'SKILL.md'), 'utf8')
      assert.ok(skill.includes('data.ok'), `${name} missing data.ok`)
      assert.ok(skill.includes('RSTEAM_HUMAN_APPROVAL'), `${name} missing human-hook warning`)
    }

    const write = fs.readFileSync(path.join(root, '.agents', 'skills', 'research-write', 'SKILL.md'), 'utf8')
    for (const needle of [
      'Report Documents', 'docs/reports/001-<slug>/report.md', 'docs/reports/INDEX.md',
      'artifact folder', 'never hand-edit generated exports', 'Figures specific to a report',
      'user\'s language', 'deliverables'
    ]) {
      assert.ok(write.includes(needle), `research-write missing ${needle}`)
    }

    const litHelp = run(root, ['lit', '--help'])
    assert.equal(litHelp.status, 0)
    assert.match(litHelp.stdout, /remove\s+.*\[destructive\]/)
    const zoteroHelp = run(root, ['zotero', '--help'])
    assert.match(zoteroHelp.stdout, /delete-saved-search\s+.*\[destructive\]/)
    const schema = run(root, ['schema', 'scope.check'])
    assert.equal(schema.status, 0)
    assert.ok(schema.json.data.flags.allow, 'scope.check schema should include allow')
    const verifySchema = run(root, ['schema', 'verify'])
    assert.equal(verifySchema.status, 0)
    assert.ok(verifySchema.json.data.flags?.allow, 'verify schema should include allow')
  })
})
