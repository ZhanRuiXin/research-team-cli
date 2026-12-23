import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import {
  LibraryError,
  createLibraryClient,
  getLiteratureEntry,
  literaturePayload,
  removeCategory,
  removeLiteratureEntry,
  upsertCategory,
  upsertLiteratureEntry
} from '../src/core/index.js'

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rsteam-lit-'))
}

test('literature index and notes CRUD', () => {
  const root = makeTmp()
  try {
    const cat = upsertCategory(root, { label: 'Methods' })
    assert.equal(cat.id, 'methods')
    upsertLiteratureEntry(root, { key: 'ABCD1234', category: 'Methods', title: 'Attention Is All You Need', year: 2017, note: 'Key baseline' })
    const got = getLiteratureEntry(root, 'ABCD1234')
    assert.equal(got.note, 'Key baseline')
    assert.equal(literaturePayload(root).count, 1)
    assert.equal(removeLiteratureEntry(root, 'ABCD1234').removed, true)
    assert.equal(literaturePayload(root).count, 0)
    removeCategory(root, 'methods')
    assert.equal(literaturePayload(root).categories.length, 0)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('zotero client handles status, search, auth, 401 re-auth, tags, note, export, and unreachable', async () => {
  const tmp = makeTmp()
  let authCalls = 0
  let firstWrite = true
  let itemVersion = 1
  let itemTags = [{ tag: 'old' }]

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8')
      res.setHeader('zotero-server-id', 'srv-123')
      res.setHeader('zotero-api-version', '3')

      if (req.method === 'POST' && url.pathname === '/api/local/authorize') {
        authCalls += 1
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ key: `key-${authCalls}`, remember: true }))
        return
      }
      if (req.method === 'GET' && url.pathname === '/api/users/0/items') {
        if (url.searchParams.get('format') === 'bibtex') {
          res.writeHead(200, { 'content-type': 'text/plain' })
          res.end('@article{test2025, title={Test}}')
          return
        }
        res.setHeader('total-results', '1')
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify([{ key: 'ITEM0001', version: itemVersion, data: { key: 'ITEM0001', itemType: 'journalArticle', title: 'Test Paper', tags: itemTags, collections: [] } }]))
        return
      }
      if (req.method === 'GET' && url.pathname === '/api/users/0/items/ITEM0001') {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ key: 'ITEM0001', version: itemVersion, data: { key: 'ITEM0001', title: 'Test Paper', tags: itemTags, collections: [] } }))
        return
      }
      if (req.method === 'PATCH' && url.pathname === '/api/users/0/items/ITEM0001') {
        if (firstWrite) {
          firstWrite = false
          res.writeHead(401)
          res.end('unauthorized')
          return
        }
        const parsed = JSON.parse(body)
        if (parsed.tags) itemTags = parsed.tags
        itemVersion += 1
        res.writeHead(204)
        res.end()
        return
      }
      if (req.method === 'POST' && url.pathname === '/api/users/0/items') {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ successful: { '0': { key: 'NOTE0001', version: 1 } }, failed: {} }))
        return
      }
      res.writeHead(404)
      res.end('not found')
    })
  })

  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const port = server.address().port
  try {
    const client = createLibraryClient({
      baseUrl: `http://127.0.0.1:${port}/api`,
      keyFile: path.join(tmp, 'zotero-key.json'),
      env: {}
    })
    const st = await client.status()
    assert.equal(st.reachable, true)
    assert.equal(st.serverId, 'srv-123')

    const found = await client.search('Test')
    assert.equal(found.items.length, 1)

    const tagged = await client.tags('ITEM0001', ['new'], ['old'])
    assert.equal(tagged.changed, true)
    assert.deepEqual(tagged.tags, ['new'])
    assert.equal(authCalls, 2) // 401 triggered re-auth replay

    const note = await client.note('ITEM0001', '# Summary\n\n- point 1')
    assert.equal(note.key, 'NOTE0001')

    const bib = await client.export(['ITEM0001'], 'bibtex')
    assert.match(bib.text, /@article\{test2025/)

    // Unreachable returns ZOTERO_UNREACHABLE
    const dead = createLibraryClient({ baseUrl: 'http://127.0.0.1:1/api', keyFile: false, timeoutMs: 800, env: {} })
    await assert.rejects(() => dead.status(), (err) => err instanceof LibraryError && err.code === 'ZOTERO_UNREACHABLE')
  } finally {
    await new Promise((r) => server.close(r))
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
