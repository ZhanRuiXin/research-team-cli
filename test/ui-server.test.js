import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  claimItem,
  gateItem,
  registerRun,
  saveArchitectureCard,
  upsertItem,
  writePlan
} from '../src/core/index.js'
import { createUiServer } from '../src/ui/server.js'

const BIN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'rsteam.js')

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rsteam-ui-'))
}

async function cleanupTmp(root) {
  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      fs.rmSync(root, { recursive: true, force: true })
      return
    } catch (error) {
      if (attempt === 19) throw error
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }
}

async function startUi(root) {
  const info = createUiServer({ root, port: 0 })
  await new Promise((resolve, reject) => {
    info.server.once('error', reject)
    info.server.listen(0, '127.0.0.1', resolve)
  })
  const base = `http://127.0.0.1:${info.server.address().port}`
  return {
    ...info,
    base,
    bootstrap: `${base}/?token=${encodeURIComponent(info.bootstrapToken)}`,
    close: () => new Promise((resolve) => info.server.close(resolve))
  }
}

function assertSecurityHeaders(res) {
  assert.equal(res.headers.get('content-security-policy'), "frame-ancestors 'self'")
  assert.equal(res.headers.get('x-frame-options'), 'DENY')
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer')
}

function cookieFrom(res) {
  const raw = res.headers.get('set-cookie') ?? ''
  assert.match(raw, /^rsteam_ui_session=[A-Za-z0-9_-]{43}; HttpOnly; SameSite=Strict; Path=\/$/)
  return raw.split(';')[0]
}

function spawnUiCli(root) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [BIN, 'ui', '--port', '0', '--no-browser'], {
      cwd: root,
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    })
    let output = ''
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      try { child.kill() } catch {}
      reject(new Error(`rsteam ui did not print a bootstrap link: ${output}`))
    }, 15000)
    const onData = (chunk) => {
      output += chunk.toString()
      const match = output.match(/rsteam dashboard running at (http:\/\/127\.0\.0\.1:\d+\/\?token=[A-Za-z0-9_-]+)/)
      if (match && !settled) {
        settled = true
        clearTimeout(timer)
        resolve({ child, url: match[1], output })
      }
    }
    child.stdout.on('data', onData)
    child.stderr.on('data', onData)
    child.once('error', (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      reject(error)
    })
    child.once('exit', (code, signal) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      reject(new Error(`rsteam ui exited before printing a link (code=${code}, signal=${signal}): ${output}`))
    })
  })
}

async function stopUiCli(child) {
  if (child.exitCode !== null) return
  await new Promise((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      resolve()
    }
    child.once('exit', finish)
    try { child.kill() } catch { finish() }
    const timer = setTimeout(() => {
      if (done) return
      try { child.kill('SIGKILL') } catch {}
      finish()
    }, 3000)
    timer.unref?.()
  })
}

test('UI server enforces token-gated bootstrap, session cookie, same-origin requests, security headers, and human actions', async () => {
  const root = makeTmp()
  let ui = null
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

    ui = await startUi(root)

    // Nothing is readable or writable before a valid bootstrap link is opened.
    const unauthHtml = await fetch(`${ui.base}/`, { redirect: 'manual' })
    assert.equal(unauthHtml.status, 401)
    assertSecurityHeaders(unauthHtml)
    const unauthState = await fetch(`${ui.base}/api/state`)
    assert.equal(unauthState.status, 401)
    assertSecurityHeaders(unauthState)
    assert.equal((await fetch(`${ui.base}/assets/app.js`)).status, 401)
    const unauthPost = await fetch(`${ui.base}/api/action`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: 'rsteam_ui_session=wrong' },
      body: JSON.stringify({ op: 'item-decide', itemId: 't-ui', decision: 'accept' })
    })
    assert.equal(unauthPost.status, 401)

    const badBootstrap = await fetch(`${ui.base}/?token=not-the-token`, { redirect: 'manual' })
    assert.equal(badBootstrap.status, 401)
    assertSecurityHeaders(badBootstrap)
    assert.equal(badBootstrap.headers.get('set-cookie'), null)

    // The bootstrap link redirects to a clean URL and sets an HttpOnly Strict
    // cookie; the same link can be opened again while this server is running.
    const boot = await fetch(ui.bootstrap, { redirect: 'manual' })
    assert.equal(boot.status, 302)
    assert.equal(boot.headers.get('location'), '/')
    assert.equal(boot.headers.get('cache-control'), 'no-store')
    assertSecurityHeaders(boot)
    const cookie = cookieFrom(boot)
    const reusedLink = await fetch(ui.bootstrap, { redirect: 'manual' })
    assert.equal(reusedLink.status, 302)
    assert.equal(reusedLink.headers.get('location'), '/')
    assert.equal(cookieFrom(reusedLink), cookie)

    const wrongCookie = await fetch(`${ui.base}/api/state`, {
      headers: { cookie: 'rsteam_ui_session=wrong' }
    })
    assert.equal(wrongCookie.status, 401)

    const html = await fetch(`${ui.base}/`, { headers: { cookie } })
    assert.equal(html.status, 200)
    assertSecurityHeaders(html)
    const htmlText = await html.text()
    assert.match(htmlText, /rsteam/)
    assert.equal(htmlText.includes(ui.bootstrapToken), false)
    const appJs = await fetch(`${ui.base}/assets/app.js`, { headers: { cookie } })
    assert.equal(appJs.status, 200)
    assertSecurityHeaders(appJs)
    const styles = await fetch(`${ui.base}/assets/styles.css`, { headers: { cookie } })
    assert.equal(styles.status, 200)

    // Origin must be the exact local dashboard origin, not merely some loopback page.
    const evilOrigin = await fetch(`${ui.base}/api/state`, {
      headers: { cookie, origin: 'https://evil.example' }
    })
    assert.equal(evilOrigin.status, 403)
    assertSecurityHeaders(evilOrigin)
    const crossPortOrigin = await fetch(`${ui.base}/api/state`, {
      headers: { cookie, origin: `http://127.0.0.1:${ui.server.address().port + 1}` }
    })
    assert.equal(crossPortOrigin.status, 403)
    const rejectedAction = await fetch(`${ui.base}/api/action`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie, origin: 'http://127.0.0.1:1' },
      body: JSON.stringify({ op: 'item-decide', itemId: 't-ui', decision: 'accept' })
    })
    assert.equal(rejectedAction.status, 403)

    const stateRes = await (await fetch(`${ui.base}/api/state`, { headers: { cookie } })).json()
    assert.equal(stateRes.ok, true)
    assert.equal(stateRes.worklog.objective, 'Dashboard Test')
    assert.equal(stateRes.pendingHuman.items.length, 1)
    assert.equal(stateRes.pendingHuman.runs.length, 1)

    // File preview + traversal block
    const okFile = await fetch(`${ui.base}/api/file?path=docs/hello.md`, { headers: { cookie } })
    assert.equal(okFile.status, 200)
    assert.match(await okFile.text(), /Hello World/)
    const badFile = await fetch(`${ui.base}/api/file?path=../../windows/win.ini`, { headers: { cookie } })
    assert.equal(badFile.status, 403)

    const post = async (payload) =>
      fetch(`${ui.base}/api/action`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie, origin: ui.base },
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

    const final = await (await fetch(`${ui.base}/api/state`, { headers: { cookie } })).json()
    assert.equal(final.experimentSettings.approval, 'auto')
    assert.equal(final.decisionMode, 'advisor')
    assert.equal(final.autoArchiveArchitectures, false)
    assert.equal(final.architectures[0].archived, true)
    assert.equal(final.architectures[0].notes.length, 1)
  } finally {
    if (ui) await ui.close()
    await cleanupTmp(root)
  }
})

test('UI server rotates its bootstrap token and session cookie on restart', async () => {
  const root = makeTmp()
  let first = null
  let second = null
  try {
    writePlan(root, { objective: 'Rotation Test' })
    first = await startUi(root)
    const oldBootstrap = first.bootstrap
    const oldBootstrapToken = first.bootstrapToken
    const firstBoot = await fetch(oldBootstrap, { redirect: 'manual' })
    assert.equal(firstBoot.status, 302)
    const oldCookie = cookieFrom(firstBoot)
    assert.equal((await fetch(`${first.base}/api/state`, { headers: { cookie: oldCookie } })).status, 200)
    await first.close()
    first = null

    second = await startUi(root)
    const oldLink = await fetch(`${second.base}/?token=${encodeURIComponent(oldBootstrapToken)}`, { redirect: 'manual' })
    assert.equal(oldLink.status, 401)
    const oldCookieState = await fetch(`${second.base}/api/state`, { headers: { cookie: oldCookie } })
    assert.equal(oldCookieState.status, 401)

    const secondBoot = await fetch(second.bootstrap, { redirect: 'manual' })
    assert.equal(secondBoot.status, 302)
    const newCookie = cookieFrom(secondBoot)
    assert.notEqual(newCookie.split('=')[1], oldCookie.split('=')[1])
    const state = await (await fetch(`${second.base}/api/state`, { headers: { cookie: newCookie } })).json()
    assert.equal(state.ok, true)
    assert.equal(state.worklog.objective, 'Rotation Test')
  } finally {
    if (first) await first.close()
    if (second) await second.close()
    await cleanupTmp(root)
  }
})

test('rsteam ui prints a reusable bootstrap link and serves state only after it is opened', async () => {
  const root = makeTmp()
  try {
    writePlan(root, { objective: 'CLI UI Test' })
    const { child, url, output } = await spawnUiCli(root)
    try {
      assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/\?token=[A-Za-z0-9_-]{43}$/)
      assert.match(output, /This reusable link authorizes this dashboard process; do not share it\./)
      const origin = new URL(url).origin
      assert.equal((await fetch(`${origin}/api/state`)).status, 401)

      const boot = await fetch(url, { redirect: 'manual' })
      assert.equal(boot.status, 302)
      const cookie = cookieFrom(boot)
      const state = await (await fetch(`${origin}/api/state`, { headers: { cookie } })).json()
      assert.equal(state.ok, true)
      assert.equal(state.worklog.objective, 'CLI UI Test')

      const replay = await fetch(url, { redirect: 'manual' })
      assert.equal(replay.status, 302)
      assert.equal(replay.headers.get('location'), '/')
    } finally {
      await stopUiCli(child)
    }
  } finally {
    await cleanupTmp(root)
  }
})
