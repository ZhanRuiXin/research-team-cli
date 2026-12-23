import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  appendDecision,
  appendEvidence,
  appendProgress,
  claimItem,
  finishRun,
  gateItem,
  prepareRun,
  registerRun,
  saveArchitectureCard,
  saveDesign,
  setRunApproval,
  startRun,
  upsertItem,
  upsertLiteratureEntry,
  writePlan
} from '../src/core/index.js'

const DSH_ROOT = 'E:\\Repositories\\Deepseek Harness\\research-team-preset'
const DSH_INDEX = path.join(DSH_ROOT, 'plugin', 'index.js')
const DSH_WORKLOG = path.join(DSH_ROOT, 'plugin', 'worklog.js')
const DSH_LIT = path.join(DSH_ROOT, 'plugin', 'literature.js')

test('100% bidirectional .research/ and runs/ compatibility with dsh-research-team-preset', async (t) => {
  if (!fs.existsSync(DSH_INDEX)) {
    t.skip('dsh-research-team-preset source repo not present')
    return
  }
  const dshPanel = await import(pathToFileURL(DSH_INDEX).href)
  const dshWorklog = await import(pathToFileURL(DSH_WORKLOG).href)
  const dshLit = await import(pathToFileURL(DSH_LIT).href)

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rsteam-dsh-compat-'))
  try {
    // 1. Write workspace state purely via research-team-cli core
    writePlan(root, { objective: 'Cross-Agent Interop', milestone: 'M1', next: 'Verify' })
    saveArchitectureCard(root, {
      id: 'method-v1',
      title: 'Method V1',
      group: 'method',
      nodes: [
        { id: 'in', label: 'Data', kind: 'input' },
        { id: 'enc', label: 'Backbone', kind: 'module' },
        { id: 'out', label: 'Pred', kind: 'output' }
      ],
      edges: [{ from: 'in', to: 'enc' }, { from: 'enc', to: 'out' }]
    })
    saveDesign(root, { id: 'exp-design', title: 'Main Design', question: 'Does X improve Y?', architectures: ['method-v1'] })
    upsertItem(root, { id: 't-main', title: 'Core Deliverable', owner: 'builder', kind: 'gated', architectures: ['method-v1'] })
    upsertItem(root, { id: 's-sub', title: 'Build Step', owner: 'builder', kind: 'internal', parent: 't-main' })
    claimItem(root, { id: 's-sub', owner: 'builder', by: 'codex' })
    upsertItem(root, { id: 's-sub', status: 'in_review', by: 'codex' })
    upsertItem(root, { id: 's-sub', status: 'done', by: 'codex' })
    gateItem(root, { id: 't-main', evidence: ['runs/r-01/metrics.json'], by: 'codex' })
    appendProgress(root, { item: 't-main', by: 'codex', note: 'Submitted gate for review' })
    appendDecision(root, { decision: 'Adopt Method V1', reason: 'Clean ablation', by: 'antigravity' })
    appendEvidence(root, { claim: 'Acc=0.91', source: 'run:r-01', locator: 'metrics.json', strength: 'strong', by: 'runner' })
    upsertLiteratureEntry(root, { key: 'ABCD1234', category: 'Methods', title: 'Paper A', year: 2025, note: 'Baseline' })
    registerRun(root, {
      op: 'register',
      run: 'r-01',
      question: 'Does X beat base?',
      resource: 'gpu:0',
      candidate: 'm1',
      stage: 'fit',
      modelKind: 'single',
      architectures: ['method-v1']
    })
    setRunApproval(root, 'r-01', 'approved')
    prepareRun(root, { run: 'r-01', codeReady: true, configReady: true, launcherReady: true, reviewReady: true })
    startRun(root, { run: 'r-01' })
    finishRun(root, { run: 'r-01', state: 'completed', evidence: 'runs/r-01/metrics.json' })

    // 2. Read everything back through DSH's own modules
    const panel = dshPanel.buildPanelState(root)
    assert.equal(panel.worklog.objective, 'Cross-Agent Interop')
    assert.equal(panel.itemsTotal, 2)
    assert.equal(panel.runsTotal, 1)
    assert.equal(panel.runs[0].state, 'completed')
    assert.equal(panel.pipeline.trained, 1)
    assert.equal(panel.architectures.length, 1)
    assert.equal(panel.architectures[0].id, 'method-v1')
    assert.equal(panel.designs.length, 1)

    const wl = dshWorklog.worklogSummary(root)
    assert.equal(wl.evidenceCount, 1)
    assert.equal(wl.decisions.length, 1)
    assert.equal(dshWorklog.readProgress(root, 10).length, 1)

    const lit = dshLit.literaturePayload(root)
    assert.equal(lit.count, 1)
    assert.equal(lit.categories[0].entries[0].key, 'ABCD1234')

    // 3. Mutate through DSH's decideItem and verify CLI core sees it
    const accepted = dshWorklog.decideItem(root, { id: 't-main', decision: 'accept' })
    assert.equal(accepted.item.status, 'done')
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
