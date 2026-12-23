import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  cancelRun,
  checkStop,
  finishRun,
  listRuns,
  policyRequest,
  prepareRun,
  registerRun,
  saveArchitectureCard,
  setRunApproval,
  startRun,
  writeExperimentSettings
} from '../src/core/index.js'

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rsteam-exp-'))
}

test('full experiment lifecycle with approval, readiness, queue order, and stop checks', () => {
  const root = makeTmp()
  try {
    // Policy optimistic revision check
    const p1 = policyRequest(root, { objective: 'Eval', resource: 'gpu:0', queueDepth: 1 }, true)
    assert.equal(p1.policy.revision, 1)
    const pBad = policyRequest(root, { objective: 'Overwrite', revision: 0 }, true)
    assert.match(pBad.error, /revision changed/)

    // Register architecture card to pin
    const card = saveArchitectureCard(root, {
      id: 'model-a',
      title: 'Model A',
      group: 'method',
      nodes: [
        { id: 'in', label: 'Input', kind: 'input' },
        { id: 'out', label: 'Output', kind: 'output' }
      ],
      edges: [{ from: 'in', to: 'out' }]
    })
    assert.equal(card.version, 1)

    // Register run in required approval mode
    const reg = registerRun(root, {
      op: 'register',
      run: 'r-1',
      question: 'Does A beat base?',
      hypothesis: 'H1: +2 F1',
      decisionRule: 'Support if F1 >= 0.80; kill if < 0.72',
      seeds: '3',
      budget: '2h',
      resource: 'gpu:0',
      candidate: 'cand-a',
      stage: 'fit',
      modelKind: 'single',
      architectures: ['model-a']
    })
    assert.equal(reg.state, 'awaiting_approval')
    assert.deepEqual(reg.architectureRefs, [{ id: 'model-a', version: 1 }])

    // Unapproved run cannot start
    assert.match(startRun(root, { run: 'r-1' }, true).error, /approval/)

    // Approve run
    assert.equal(setRunApproval(root, 'r-1', 'approved').state, 'approved')

    // Unprepared run cannot start
    assert.match(startRun(root, { run: 'r-1' }, true).error, /not prepared/)

    // Prepare run
    const prep = prepareRun(root, {
      run: 'r-1',
      codeReady: true,
      configReady: true,
      launcherReady: true,
      reviewReady: true
    })
    assert.equal(prep.prepared, true)

    // Drift on architecture card blocks launch
    saveArchitectureCard(root, { ...card, title: 'Model A v2' }, card.version)
    assert.match(startRun(root, { run: 'r-1' }, true).error, /pinned at v1 and is now v2/)

    // Rebind clears reviewReady until re-confirmed
    const rebound = prepareRun(root, { run: 'r-1', architectures: ['model-a'] })
    assert.equal(rebound.reviewReady, false)
    prepareRun(root, { run: 'r-1', reviewReady: true })

    assert.equal(startRun(root, { run: 'r-1' }, true).allowed, true)
    const started = startRun(root, { run: 'r-1' })
    assert.equal(started.state, 'running')

    // Default budgetSource=estimate cannot authorize a budget stop
    const badStop = checkStop(root, { run: 'r-1', stopKind: 'budget', reason: 'too slow', evidence: 'ETA passed' })
    assert.match(badStop.error, /estimate cannot authorize a stop/)

    // Scientific stop with decisionRule is allowed
    const sciStop = checkStop(root, { run: 'r-1', stopKind: 'scientific', reason: 'below 0.72', evidence: 'epoch 5 F1=0.65' })
    assert.equal(sciStop.allowed, true)

    // Finish completed
    const finished = finishRun(root, { run: 'r-1', state: 'completed', reason: 'done', evidence: 'runs/r-1/metrics.json' })
    assert.equal(finished.state, 'completed')

    // Register & cancel an unstarted run
    writeExperimentSettings(root, { approval: 'auto' })
    registerRun(root, { op: 'register', run: 'r-2', resource: 'gpu:0', dependsOn: ['r-1'] })
    const canceled = cancelRun(root, { run: 'r-2', reason: 'superseded' })
    assert.equal(canceled.state, 'canceled')
    assert.equal(listRuns(root).meta.finishedRunsTotal, 2)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
