import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import {
  arrangeArchitectureCard,
  buildDashboardState,
  buildNext,
  cancelRun,
  decideItem,
  isZoteroItemKey,
  openProjectFile,
  openZoteroItem,
  readArchitectureCard,
  saveArchitectureCard,
  setArchitectureArchived,
  setAutoArchive,
  setRunApproval,
  withWorkspaceLockAsync,
  writeExperimentSettings,
  writeWorklogSettings
} from '../core/index.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const PUBLIC_DIR = path.join(HERE, 'public')
const MAX_BODY_BYTES = 256 * 1024
const SESSION_COOKIE = 'rsteam_ui_session'
const SECURITY_HEADERS = Object.freeze({
  'Content-Security-Policy': "frame-ancestors 'self'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer'
})

const ALLOWED_ASSETS = new Map([
  ['app.js', 'application/javascript; charset=utf-8'],
  ['styles.css', 'text/css; charset=utf-8']
])

const MIME_BY_EXT = {
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.log': 'text/plain; charset=utf-8',
  '.tex': 'text/plain; charset=utf-8',
  '.bib': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.tsv': 'text/tab-separated-values; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jsonl': 'application/x-ndjson; charset=utf-8',
  '.yaml': 'text/yaml; charset=utf-8',
  '.yml': 'text/yaml; charset=utf-8',
  '.py': 'text/plain; charset=utf-8',
  '.js': 'text/plain; charset=utf-8',
  '.mjs': 'text/plain; charset=utf-8',
  '.ts': 'text/plain; charset=utf-8',
  '.sh': 'text/plain; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf'
}

function isLoopbackHost(raw) {
  const value = String(raw ?? '').trim().toLowerCase()
  if (!value) return false
  const hostname = value.startsWith('[') ? value.slice(1, value.indexOf(']')) : value.split(':')[0]
  return hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '::1'
}

function trustedRequest(req) {
  const host = typeof req.headers?.host === 'string' ? req.headers.host.trim().toLowerCase() : ''
  if (!host || !isLoopbackHost(host)) return false
  const origin = req.headers?.origin
  if (!origin) return true
  try {
    const parsed = new URL(origin)
    return parsed.protocol === 'http:' && parsed.host.toLowerCase() === host
  } catch {
    return false
  }
}

function applySecurityHeaders(res) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value)
}

function sessionCookie(token) {
  return `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/`
}

function readCookie(req, name) {
  const raw = req.headers?.cookie
  if (typeof raw !== 'string' || raw.trim() === '') return ''
  for (const part of raw.split(';')) {
    const at = part.indexOf('=')
    if (at < 0) continue
    if (part.slice(0, at).trim() !== name) continue
    const value = part.slice(at + 1).trim()
    try {
      return decodeURIComponent(value)
    } catch {
      return ''
    }
  }
  return ''
}

function tokensMatch(candidate, expected) {
  if (typeof candidate !== 'string' || candidate.length === 0) return false
  const left = Buffer.from(candidate, 'utf8')
  const right = Buffer.from(expected, 'utf8')
  return left.length === right.length && timingSafeEqual(left, right)
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  })
  res.end(`${JSON.stringify(payload)}\n`)
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0
    const chunks = []
    req.on('data', (chunk) => {
      total += chunk.length
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Request body is too large'))
        req.destroy()
        return
      }
      chunks.push(Buffer.from(chunk))
    })
    req.on('end', () => {
      try {
        resolve(chunks.length === 0 ? {} : JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

function resolveInsideRoot(root, relPath) {
  if (typeof relPath !== 'string' || relPath.trim() === '') return null
  const abs = path.resolve(root, relPath)
  const rel = path.relative(root, abs)
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) return null
  return abs
}

function snapshot(root) {
  return {
    ...buildDashboardState(root),
    next: buildNext(root)
  }
}

export function createUiServer({ root, host = '127.0.0.1', port = 3847 } = {}) {
  if (typeof root !== 'string' || root.trim() === '') {
    throw new Error('createUiServer requires a project root path')
  }
  const projectRoot = path.resolve(root)
  const bootstrapToken = randomBytes(32).toString('base64url')
  const sessionToken = randomBytes(32).toString('base64url')
  let bootstrapConsumed = false

  const server = http.createServer(async (req, res) => {
    applySecurityHeaders(res)
    try {
      if (!trustedRequest(req)) {
        sendJson(res, 403, { ok: false, error: 'Requests must originate from localhost.' })
        return
      }
      const url = new URL(req.url ?? '/', `http://${host}:${port}`)
      const pathname = url.pathname

      if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html') && url.searchParams.has('token')) {
        const presented = url.searchParams.get('token') ?? ''
        if (bootstrapConsumed || !tokensMatch(presented, bootstrapToken)) {
          sendJson(res, 401, { ok: false, error: 'Invalid or already used dashboard link. Restart `rsteam ui` for a new link.' })
          return
        }
        bootstrapConsumed = true
        res.writeHead(302, {
          location: '/',
          'set-cookie': sessionCookie(sessionToken),
          'cache-control': 'no-store'
        })
        res.end()
        return
      }

      if (!tokensMatch(readCookie(req, SESSION_COOKIE), sessionToken)) {
        sendJson(res, 401, { ok: false, error: 'Dashboard session required. Open the link printed by `rsteam ui`.' })
        return
      }

      if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8')
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
        res.end(html)
        return
      }

      if (req.method === 'GET' && pathname.startsWith('/assets/')) {
        const name = pathname.slice('/assets/'.length)
        const mime = ALLOWED_ASSETS.get(name)
        if (!mime) {
          sendJson(res, 404, { ok: false, error: 'Asset not found' })
          return
        }
        const content = fs.readFileSync(path.join(PUBLIC_DIR, name))
        res.writeHead(200, { 'content-type': mime, 'cache-control': 'no-store' })
        res.end(content)
        return
      }

      if (req.method === 'GET' && pathname === '/api/state') {
        sendJson(res, 200, { ok: true, ...snapshot(projectRoot) })
        return
      }

      if (req.method === 'GET' && pathname === '/api/file') {
        const target = url.searchParams.get('path') ?? ''
        const abs = resolveInsideRoot(projectRoot, target)
        if (!abs) {
          sendJson(res, 403, { ok: false, error: 'Path must stay inside project root.' })
          return
        }
        if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
          sendJson(res, 404, { ok: false, error: 'File not found.' })
          return
        }
        const realRoot = fs.realpathSync(projectRoot)
        const realFile = fs.realpathSync(abs)
        const realRel = path.relative(realRoot, realFile)
        if (realRel.startsWith('..') || path.isAbsolute(realRel)) {
          sendJson(res, 403, { ok: false, error: 'Resolved path escapes project root.' })
          return
        }
        const ext = path.extname(abs).toLowerCase()
        const mime = MIME_BY_EXT[ext] ?? 'application/octet-stream'
        const bytes = fs.readFileSync(abs)
        res.writeHead(200, { 'content-type': mime, 'cache-control': 'no-store' })
        res.end(bytes)
        return
      }

      if (req.method === 'POST' && pathname === '/api/action') {
        const body = await readJsonBody(req)
        const op = String(body?.op ?? '')

        if (op === 'open-file') {
          const out = openProjectFile(projectRoot, body.path)
          sendJson(res, out.ok ? 200 : 400, out)
          return
        }
        if (op === 'open-zotero') {
          if (!isZoteroItemKey(body.id)) {
            sendJson(res, 400, { ok: false, error: 'Invalid Zotero item key.' })
            return
          }
          const out = openZoteroItem(body.id)
          sendJson(res, out.ok ? 200 : 500, out)
          return
        }

        const result = await withWorkspaceLockAsync(projectRoot, async () => {
          if (op === 'item-decide') {
            return decideItem(projectRoot, { id: body.itemId, decision: body.decision, reason: body.reason })
          }
          if (op === 'exp-approve') {
            if (body.decision !== 'approved' && body.decision !== 'rejected') {
              return { status: 400, error: 'decision must be approved or rejected' }
            }
            const out = setRunApproval(projectRoot, body.runId, body.decision)
            return out.error ? { status: 409, error: out.error } : out
          }
          if (op === 'exp-cancel') {
            const out = cancelRun(projectRoot, { run: body.runId, reason: body.reason, by: 'user' })
            return out.error ? { status: 409, error: out.error } : out
          }
          if (op === 'approval-mode') {
            if (body.mode !== 'required' && body.mode !== 'auto') {
              return { status: 400, error: 'mode must be required or auto' }
            }
            return writeExperimentSettings(projectRoot, { approval: body.mode })
          }
          if (op === 'decision-mode') {
            if (body.mode !== 'human' && body.mode !== 'advisor') {
              return { status: 400, error: 'mode must be human or advisor' }
            }
            return writeWorklogSettings(projectRoot, { blockedMode: body.mode })
          }
          if (op === 'arch-auto') {
            const out = setAutoArchive(projectRoot, body.enabled === true)
            return out.error ? { status: 400, error: out.error } : out
          }
          if (op === 'arch-archive') {
            const out = setArchitectureArchived(projectRoot, body.id, body.archived === true)
            return out.error ? { status: 404, error: out.error } : out
          }
          if (op === 'arch-arrange') {
            const card = readArchitectureCard(projectRoot, body.id)
            if (!card) return { status: 404, error: `No architecture card "${String(body.id)}".` }
            const arranged = arrangeArchitectureCard(card)
            const saved = saveArchitectureCard(projectRoot, { ...card, canvas: arranged.canvas, nodes: arranged.nodes }, card.version)
            return saved.error ? { status: 409, error: saved.error } : saved
          }
          if (op === 'arch-annotate') {
            const card = readArchitectureCard(projectRoot, body.id)
            if (!card) return { status: 404, error: `No architecture card "${String(body.id)}".` }
            const text = typeof body.text === 'string' ? body.text.trim().slice(0, 800) : ''
            if (!text) return { status: 400, error: 'Note text is required.' }
            const targets = Array.isArray(body.targets) ? body.targets : []
            const saved = saveArchitectureCard(projectRoot, { ...card, notes: [...(card.notes ?? []), { text, targets }] }, card.version)
            return saved.error ? { status: 409, error: saved.error } : saved
          }
          return { status: 400, error: `Unknown op "${op}".` }
        })

        if (result?.error) {
          sendJson(res, result.status ?? 400, { ok: false, error: result.error })
          return
        }
        sendJson(res, 200, { ok: true, result, state: snapshot(projectRoot) })
        return
      }

      sendJson(res, 404, { ok: false, error: 'Not found' })
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      sendJson(res, 400, { ok: false, error: msg })
    }
  })

  return {
    server,
    root: projectRoot,
    url: `http://${host}:${port}`,
    bootstrapToken
  }
}
