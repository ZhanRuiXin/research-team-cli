import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  claimItem,
  gateItem,
  registerRun,
  saveArchitectureCard,
  upsertItem,
  writePlan
} from '../src/core/index.js'
import { createUiServer } from '../src/ui/server.js'

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rsteam-ui-'))
}

test('UI server serves assets, state, safe file preview, rejects traversal/untrusted origin, and runs human actions', async () => {
  const root = makeTmp()
  const { server } = createUiServer({ root, port: 0 })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const base = `http://127.0.0.1:${server.address().port}`

  try {
    writePlan(root, { objective: 'Dashboard Test' })
    fs.mkdirSync(path.join(root, 'docs'), { recursive: true })
    fs.writeFileSync(path.join(root, 'docs', 'hello.md'), '# Hello World\n')
    upsertItem(root, { id: 't-ui', title: 'Review Me', owner: 'builder', kind: 'gated' })
    claimItem(root, { id: 't-ui', owner: 'builder' })
    gateItem(root, { id: 't-ui', evidence: ['docs/hello.md'] })
    registerRun(root, { op: 'register', run: 'r-ui', question: 'Q?', resource: 'gpu:0' })
    saveArchitectureCard(root, {
      id: 'c-ui',
      title: 'Card UI',
      nodes: [
        { id: 'a', label: 'Start', kind: 'input' },
        { id: 'b', label: 'End', kind: 'output' }
      ],
      edges: [{ from: 'a', to: 'b' }]
    })

    // HTML & assets
    const html = await fetch(`${base}/`)
    assert.equal(html.status, 200)
    assert.match(await html.text(), /rsteam/)
    assert.equal((await fetch(`${base}/assets/app.js`)).status, 200)
    assert.equal((await fetch(`${base}/assets/styles.css`)).status, 200)

    // Untrusted origin rejected
    const badOrigin = await fetch(`${base}/api/state`, { headers: { Origin: 'https://evil.example' } })
    assert.equal(badOrigin.status, 403)

    // State API
    const stateRes = await (await fetch(`${base}/api/state`)).json()
    assert.equal(stateRes.ok, true)
    assert.equal(stateRes.worklog.objective, 'Dashboard Test')
    assert.equal(stateRes.pendingHuman.items.length, 1)
    assert.equal(stateRes.pendingHuman.runs.length, 1)

    // File preview + traversal block
    const okFile = await fetch(`${base}/api/file?path=docs/hello.md`)
    assert.equal(okFile.status, 200)
    assert.match(await okFile.text(), /Hello World/)
    const badFile = await fetch(`${base}/api/file?path=../../windows/win.ini`)
    assert.equal(badFile.status, 403)

    const post = async (payload) =>
      fetch(`${base}/api/action`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      })

    // Human actions
    assert.equal((await post({ op: 'item-decide', itemId: 't-ui', decision: 'accept' })).status, 200)
    assert.equal((await post({ op: 'exp-approve', runId: 'r-ui', decision: 'approved' })).status, 200)
    assert.equal((await post({ op: 'exp-cancel', runId: 'r-ui', reason: 'done testing' })).status, 200)
    assert.equal((await post({ op: 'approval-mode', mode: 'auto' })).status, 200)
    assert.equal((await post({ op: 'decision-mode', mode: 'advisor' })).status, 200)
    assert.equal((await post({ op: 'arch-auto', enabled: false })).status, 200)
    assert.equal((await post({ op: 'arch-annotate', id: 'c-ui', text: 'Key node', targets: ['a'] })).status, 200)
    assert.equal((await post({ op: 'arch-arrange', id: 'c-ui' })).status, 200)
    assert.equal((await post({ op: 'arch-archive', id: 'c-ui', archived: true })).status, 200)

    const final = await (await fetch(`${base}/api/state`)).json()
    assert.equal(final.experimentSettings.approval, 'auto')
    assert.equal(final.decisionMode, 'advisor')
    assert.equal(final.autoArchiveArchitectures, false)
    assert.equal(final.architectures[0].archived, true)
    assert.equal(final.architectures[0].notes.length, 1)
  } finally {
    await new Promise((r) => server.close(r))
    fs.rmSync(root, { recursive: true, force: true })
  }
})
