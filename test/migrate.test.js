import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { applyMigration, planMigration, rollbackMigration, scanProject, verifyMigration } from '../src/core/index.js'

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rsteam-migrate-'))
}

test('pre-0.4 markdown worklog scan, plan, apply, verify, and rollback', () => {
  const root = makeTmp()
  try {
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
      '# t-legacy — Legacy Item\n\n- id: t-legacy\n- owner: builder\n- status: in_progress\n- updated: 2026-01-01\n- next: Do work\n\n## Checklist\n\n- [x] Step A — done note\n\n## Evidence\n\n- logs/a.txt\n\n<!-- research-worklog:body -->\nImportant historical body.\n'
    )
    fs.writeFileSync(
      path.join(root, 'docs', 'evidence.md'),
      '| claim | source | locator | strength | at |\n| --- | --- | --- | --- | --- |\n| Old claim | paper1 | p.3 | strong | 2026-01-02 |\n'
    )

    const scan = scanProject(root)
    assert.equal(scan.needsMigration, true)
    assert.equal(scan.legacy.cards, 1)

    const dry = planMigration(root)
    assert.equal(dry.changes.items, 1)
    assert.equal(dry.changes.evidence, 1)
    assert.equal(dry.changes.bodies, 1)
    assert.equal(fs.existsSync(path.join(root, '.research')), false)

    // Without confirm must fail
    assert.match(applyMigration(root, { confirm: false }).error, /confirm: true/)

    const applied = applyMigration(root, { confirm: true })
    assert.equal(applied.migrated, true)
    assert.equal(applied.report.imported.items, 1)
    assert.equal(verifyMigration(root).ok, true)

    // Originals kept intact
    assert.equal(fs.existsSync(path.join(root, 'worklog', 'PLAN.md')), true)

    // Rollback restores pre-migration state
    const rolled = rollbackMigration(root, { confirm: true })
    assert.equal(rolled.rolledBack, true)
    assert.equal(fs.existsSync(path.join(root, '.research', 'worklog', 'items', 't-legacy.json')), false)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
