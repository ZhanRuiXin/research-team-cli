import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  appendDecision,
  appendEvidence,
  appendProgress,
  claimItem,
  decideItem,
  gateItem,
  listDecisions,
  listDesigns,
  listEvidence,
  listItems,
  readItem,
  readPlan,
  readProgress,
  saveDesign,
  upsertItem,
  worklogSummary,
  writePlan,
  writeWorklogSettings
} from '../src/core/index.js'

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rsteam-worklog-'))
}

test('plan, gated/internal hierarchy, claim, gate, and user acceptance lifecycle', () => {
  const root = makeTmp()
  try {
    const plan = writePlan(root, { objective: 'Test objective', milestone: 'M1', milestones: ['M1', 'M2'], next: 'Start' })
    assert.equal(plan.objective, 'Test objective')
    assert.equal(readPlan(root).milestone, 'M1')

    // Internal step without parent must fail
    const orphan = upsertItem(root, { id: 's-1', title: 'Orphan step', owner: 'builder', kind: 'internal' })
    assert.match(orphan.error, /gated parent/)

    // Create gated parent
    const parent = upsertItem(root, {
      id: 't-1',
      title: 'Deliver baseline',
      owner: 'builder',
      kind: 'gated',
      deliverables: [{ label: 'Report', path: 'docs\\reports\\001-base\\report.md' }]
    })
    assert.equal(parent.created, true)
    assert.equal(parent.item.deliverables[0].path, 'docs/reports/001-base/report.md')

    // Cannot self-close gated item
    const badDone = upsertItem(root, { id: 't-1', status: 'done', by: 'builder' })
    assert.match(badDone.error, /done belongs to the user/)

    // Create child step
    const step = upsertItem(root, { id: 's-1', title: 'Implement loader', owner: 'builder', kind: 'internal', parent: 't-1' })
    assert.equal(step.item.parent, 't-1')

    // Claiming step starts todo parent
    const badClaim = claimItem(root, { id: 's-1', owner: 'runner' })
    assert.match(badClaim.error, /owned by builder/)
    const claimed = claimItem(root, { id: 's-1', owner: 'builder', by: 'codex' })
    assert.equal(claimed.item.status, 'in_progress')
    assert.equal(readItem(root, 't-1').status, 'in_progress')

    // Gate blocked while step is open
    const gateBlocked = gateItem(root, { id: 't-1', evidence: ['test log'] })
    assert.match(gateBlocked.error, /open step/)

    // Close internal step (in_progress -> in_review -> done)
    assert.equal(upsertItem(root, { id: 's-1', status: 'in_review', by: 'codex' }).item.status, 'in_review')
    const stepDone = upsertItem(root, { id: 's-1', status: 'done', by: 'codex' })
    assert.equal(stepDone.item.status, 'done')

    // Gate requires evidence
    const gateNoEv = gateItem(root, { id: 't-1' })
    assert.match(gateNoEv.error, /needs evidence/)

    // Gate with evidence succeeds
    const gated = gateItem(root, { id: 't-1', evidence: ['runs/r1/log.txt'], summary: 'Done', base: 'a', head: 'b' })
    assert.equal(gated.item.status, 'in_review')

    // Adding an open step to in_review parent reopens it
    const reopened = upsertItem(root, { id: 's-2', title: 'Follow up', owner: 'builder', kind: 'internal', parent: 't-1' })
    assert.equal(reopened.reopened.status, 'in_progress')
    assert.equal(readItem(root, 't-1').status, 'in_progress')
    upsertItem(root, { id: 's-2', status: 'canceled', reason: 'not needed' })

    // Re-gate, return, re-gate, accept
    assert.equal(gateItem(root, { id: 't-1', evidence: ['ev2'] }).item.status, 'in_review')
    const returned = decideItem(root, { id: 't-1', decision: 'return', reason: 'Need CI check' })
    assert.equal(returned.item.status, 'in_progress')
    assert.equal(returned.item.next, 'Need CI check')

    assert.equal(gateItem(root, { id: 't-1', evidence: ['ci green'] }).item.status, 'in_review')
    const accepted = decideItem(root, { id: 't-1', decision: 'accept' })
    assert.equal(accepted.item.status, 'done')

    // Closed parent refuses new open step
    const afterClose = upsertItem(root, { id: 's-3', title: 'Too late', owner: 'builder', kind: 'internal', parent: 't-1' })
    assert.match(afterClose.error, /closed work item/)

    assert.equal(listItems(root).length, 3)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('advisor decision mode blocks new blocked status', () => {
  const root = makeTmp()
  try {
    upsertItem(root, { id: 't-1', title: 'Gate', owner: 'designer', kind: 'gated' })
    writeWorklogSettings(root, { blockedMode: 'advisor' })
    const res = upsertItem(root, { id: 't-1', status: 'blocked', blocked: 'Unclear framing' })
    assert.match(res.error, /advisor/)
    writeWorklogSettings(root, { blockedMode: 'human' })
    const ok = upsertItem(root, { id: 't-1', status: 'blocked', blocked: 'Need user API key' })
    assert.equal(ok.item.status, 'blocked')
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('progress, decisions, evidence, and design docs', () => {
  const root = makeTmp()
  try {
    assert.equal(appendProgress(root, { item: 't-1', by: 'codex', note: 'Ran baseline' }).entry.by, 'codex')
    assert.equal(readProgress(root, 10).length, 1)
    assert.ok(appendDecision(root, { decision: 'Use AdamW', reason: 'Stable', commit: 'abc123', by: 'antigravity' }).decision)
    assert.equal(listDecisions(root).length, 1)
    assert.ok(appendEvidence(root, { claim: 'F1=0.82', source: 'run:r1', locator: 'metrics.json', strength: 'strong', by: 'runner' }).evidence)
    assert.equal(listEvidence(root).length, 1)

    const d = saveDesign(root, { id: 'd-01', title: 'Sparse Attn', question: 'Does sparsity preserve recall?' })
    assert.equal(d.doc, 'docs/design/d-01.md')
    assert.equal(fs.existsSync(path.join(root, 'docs', 'design', 'd-01.md')), true)
    assert.equal(listDesigns(root).length, 1)
    assert.equal(worklogSummary(root).evidenceCount, 1)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
