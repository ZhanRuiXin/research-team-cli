import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const BASE_URL = 'http://127.0.0.1:23119/api'
const LIBRARY_PATH = '/users/0'
const APP_NAME = 'research-team-cli'
const REQUEST_TIMEOUT_MS = 15000

export class LibraryError extends Error {
  constructor(code, message, status) {
    super(message)
    this.name = 'LibraryError'
    this.code = code
    this.status = status
  }
}

export function itemKey(ref) {
  if (typeof ref !== 'string') return ''
  const trimmed = ref.trim()
  const match = /([A-Z0-9]{8})(?:[/?#]|$)/.exec(trimmed.toUpperCase())
  if (match !== null) return match[1]
  return /^[A-Z0-9]{8}$/.test(trimmed.toUpperCase()) ? trimmed.toUpperCase() : ''
}

async function md5File(file) {
  return await new Promise((resolve, reject) => {
    const hash = crypto.createHash('md5')
    const stream = fs.createReadStream(file)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('error', reject)
    stream.on('end', () => resolve(hash.digest('hex')))
  })
}

const CONTENT_TYPES = {
  '.pdf': 'application/pdf',
  '.epub': 'application/epub+zip',
  '.html': 'text/html',
  '.htm': 'text/html',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
}

function contentTypeFor(file) {
  return CONTENT_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream'
}

export function attachmentCreateProblem(list) {
  for (const item of list) {
    if (item === null || typeof item !== 'object' || item.itemType !== 'attachment') continue
    const mode = typeof item.linkMode === 'string' ? item.linkMode : ''
    if (mode === 'linked_file') {
      if (typeof item.path !== 'string' || item.path.trim().length === 0) {
        return 'a linked_file attachment needs an absolute path; without one Zotero stores a record that cannot open its file.'
      }
    }
    if (mode === 'linked_url') {
      if (typeof item.url !== 'string' || item.url.trim().length === 0) {
        return 'a linked_url attachment needs a url.'
      }
    }
  }
  return null
}

function multipartFileBody(field, filename, contentType, bytes) {
  const boundary = `----rsteam-zotero-${crypto.randomBytes(16).toString('hex')}`
  const safeName = String(filename).replace(/["\r\n]/g, '_')
  const head = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="${field}"; filename="${safeName}"\r\n` +
      `Content-Type: ${contentType}\r\n\r\n`,
    'utf8'
  )
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8')
  return { boundary, body: Buffer.concat([head, bytes, tail]) }
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function noteHtml(markdown) {
  if (typeof markdown !== 'string' || markdown.trim().length === 0) {
    throw new LibraryError('LIBRARY_INVALID', 'note needs markdown text.')
  }
  const blocks = markdown.replace(/\r\n?/g, '\n').split(/\n{2,}/)
  const html = blocks.map((block) => {
    const lines = block.split('\n').map((line) => line.trim()).filter((line) => line.length > 0)
    if (lines.length === 0) return ''
    if (lines.every((line) => /^[-*]\s+/.test(line))) {
      const items = lines.map((line) => `<li>${escapeHtml(line.replace(/^[-*]\s+/, ''))}</li>`).join('')
      return `<ul>${items}</ul>`
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(lines[0])
    if (heading !== null && lines.length === 1) {
      const level = heading[1].length
      return `<h${level}>${escapeHtml(heading[2])}</h${level}>`
    }
    return `<p>${lines.map(escapeHtml).join('<br/>')}</p>`
  })
  const body = html.filter((part) => part.length > 0).join('')
  return body.length > 0 ? body : '<p></p>'
}

function trimText(text, limit) {
  const value = typeof text === 'string' ? text.trim() : ''
  return value.length > limit ? `${value.slice(0, limit)}...` : value
}

function compactItem(object) {
  const data = object?.data ?? object ?? {}
  const creators = Array.isArray(data.creators) ? data.creators : []
  const names = creators
    .map((creator) => (typeof creator?.lastName === 'string' ? creator.lastName : typeof creator?.name === 'string' ? creator.name : ''))
    .filter((name) => name.length > 0)
  return {
    key: typeof object?.key === 'string' ? object.key : typeof data.key === 'string' ? data.key : '',
    version: typeof object?.version === 'number' ? object.version : typeof data.version === 'number' ? data.version : 0,
    itemType: typeof data.itemType === 'string' ? data.itemType : '',
    title: typeof data.title === 'string' ? data.title : '',
    creators: names.join(', '),
    date: typeof data.date === 'string' ? data.date : '',
    doi: typeof data.DOI === 'string' ? data.DOI : '',
    tags: Array.isArray(data.tags) ? data.tags.map((tag) => tag?.tag ?? '').filter((tag) => tag.length > 0) : [],
    collections: Array.isArray(data.collections) ? data.collections : []
  }
}

function collectionName(entry) {
  return typeof entry?.data?.name === 'string' ? entry.data.name : typeof entry?.name === 'string' ? entry.name : ''
}

const DEFAULT_KEY_RELATIVE = path.join('.config', 'research-team-cli', 'zotero-key.json')
const LEGACY_DSH_KEY_RELATIVE = path.join('.dsh', 'research-team', 'zotero-key.json')
let lastKeyStore = { file: '', error: '' }

function keyFilesOf(options = {}) {
  if (options.keyFile === false) return []
  if (Array.isArray(options.keyFiles) && options.keyFiles.length > 0) {
    return options.keyFiles.filter((file) => typeof file === 'string' && file.length > 0)
  }
  if (typeof options.keyFile === 'string' && options.keyFile.length > 0) return [options.keyFile]
  const env = options.env ?? process.env
  const files = []
  const push = (p) => {
    if (typeof p === 'string' && p.length > 0) files.push(p)
  }
  push(env.RSTEAM_ZOTERO_KEY_FILE)
  push(env.DSH_ZOTERO_KEY_FILE)
  const home = os.homedir()
  push(path.join(home, DEFAULT_KEY_RELATIVE))
  push(path.join(home, LEGACY_DSH_KEY_RELATIVE))
  if (typeof env.USERPROFILE === 'string' && env.USERPROFILE !== home) {
    push(path.join(env.USERPROFILE, DEFAULT_KEY_RELATIVE))
    push(path.join(env.USERPROFILE, LEGACY_DSH_KEY_RELATIVE))
  }
  if (typeof env.DSH_HOME === 'string' && env.DSH_HOME.length > 0) {
    push(path.join(env.DSH_HOME, 'research-team', 'zotero-key.json'))
  }
  return [...new Set(files)]
}

function readKeyFile(file, baseUrl) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (
      parsed !== null &&
      typeof parsed === 'object' &&
      parsed.baseUrl === baseUrl &&
      typeof parsed.serverId === 'string' &&
      typeof parsed.key === 'string'
    ) {
      return { key: parsed.key, serverId: parsed.serverId, file }
    }
  } catch {
    // no key stored yet, or unreadable
  }
  return null
}

function readStoredKey(files, baseUrl) {
  for (const file of files) {
    const stored = readKeyFile(file, baseUrl)
    if (stored !== null) return stored
  }
  return null
}

function writeKeyFile(file, baseUrl, remembered) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(
    file,
    JSON.stringify({ baseUrl, serverId: remembered.serverId, key: remembered.key, at: new Date().toISOString() }, null, 2) + '\n',
    { mode: 0o600 }
  )
  const check = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (check.key !== remembered.key) throw new Error('the stored key did not survive a read-back')
}

function writeStoredKey(files, baseUrl, remembered) {
  if (files.length === 0) {
    lastKeyStore = { file: '', error: 'key caching is disabled' }
    return ''
  }
  const errors = []
  for (const file of files) {
    try {
      writeKeyFile(file, baseUrl, remembered)
      lastKeyStore = { file, error: '' }
      return file
    } catch (error) {
      errors.push(`${file}: ${error?.message ?? error}`)
    }
  }
  lastKeyStore = { file: '', error: errors.join('; ') }
  return ''
}

function removeStoredKeys(files) {
  for (const file of files) {
    try {
      fs.unlinkSync(file)
    } catch {
      // nothing stored
    }
  }
}

export function createLibraryClient(options = {}) {
  const env = options.env ?? process.env
  const baseUrl = (typeof options.baseUrl === 'string' ? options.baseUrl : env.RSTEAM_ZOTERO_URL || BASE_URL).replace(/\/+$/, '')
  const fetchImpl = options.fetch ?? globalThis.fetch
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS
  if (typeof fetchImpl !== 'function') {
    throw new LibraryError('ZOTERO_UNREACHABLE', 'This runtime has no fetch; Zotero local API access needs Node 22 or newer.')
  }
  const keyFiles = keyFilesOf(options)
  const envApiKey = typeof env.RSTEAM_ZOTERO_API_KEY === 'string' ? env.RSTEAM_ZOTERO_API_KEY.trim() : ''
  const envServerId = typeof env.RSTEAM_ZOTERO_SERVER_ID === 'string' ? env.RSTEAM_ZOTERO_SERVER_ID.trim() : ''
  let remembered = null
  let keyStore = envApiKey ? 'env' : 'none'
  let keyStoreError = ''
  let pendingAuthorization = null

  async function loadRemembered(id) {
    if (envApiKey) {
      if (!envServerId || envServerId === id) {
        keyStore = 'env'
        return { key: envApiKey, serverId: id }
      }
    }
    if (remembered !== null) return remembered.serverId === id ? remembered : null
    const stored = readStoredKey(keyFiles, baseUrl)
    if (stored !== null) {
      remembered = stored
      keyStore = 'file'
      return stored.serverId === id ? remembered : null
    }
    return null
  }

  async function persistRemembered() {
    if (envApiKey) return
    const file = writeStoredKey(keyFiles, baseUrl, remembered)
    if (file !== '') {
      keyStore = 'file'
      keyStoreError = ''
    } else {
      keyStore = 'none'
      keyStoreError = lastKeyStore.error
    }
  }

  async function forgetRemembered() {
    if (envApiKey) return
    remembered = null
    removeStoredKeys(keyFiles)
  }

  async function send(method, pathname, { headers = {}, body, redirect } = {}) {
    let response
    try {
      response = await fetchImpl(`${baseUrl}${pathname}`, {
        method,
        headers,
        body,
        redirect,
        signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(timeoutMs)
          : undefined
      })
    } catch (error) {
      throw new LibraryError(
        'ZOTERO_UNREACHABLE',
        `Zotero's local API is not reachable at ${baseUrl}: ${error?.message ?? error}. ` +
          'Start Zotero and enable Settings > Advanced > "Allow other applications on this computer to communicate with Zotero".'
      )
    }
    const text = typeof response.text === 'function' ? await response.text().catch(() => '') : ''
    let json = null
    if (text.length > 0) {
      try {
        json = JSON.parse(text)
      } catch {
        json = null
      }
    }
    return { response, text, json }
  }

  async function sendAbsolute(url, opts = {}) {
    try {
      const response = await fetchImpl(url, {
        method: opts.method ?? 'POST',
        headers: opts.headers ?? {},
        body: opts.body,
        signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(opts.timeoutMs ?? timeoutMs)
          : undefined
      })
      const text = typeof response.text === 'function' ? await response.text().catch(() => '') : ''
      let json = null
      if (text.length > 0) {
        try {
          json = JSON.parse(text)
        } catch {
          json = null
        }
      }
      return { response, text, json }
    } catch (error) {
      throw new LibraryError('ZOTERO_UNREACHABLE', `The attachment upload endpoint is not reachable: ${error?.message ?? error}`)
    }
  }

  function absoluteUploadUrl(href) {
    if (/^https?:/i.test(href)) return href
    const origin = baseUrl.replace(/\/api$/, '')
    return href.startsWith('/') ? `${origin}${href}` : `${origin}/${href}`
  }

  function statusOf(response) {
    return typeof response?.status === 'number' ? response.status : 0
  }

  function failure(prefix, response, text) {
    const detail = trimText(text, 300)
    return detail.length > 0 ? `${prefix} (${statusOf(response)}): ${detail}` : `${prefix} (${statusOf(response)})`
  }

  async function serverId() {
    const { response, text } = await send('GET', `${LIBRARY_PATH}/items?limit=1`)
    if (statusOf(response) === 403) {
      throw new LibraryError('LIBRARY_DISABLED', 'Zotero refused the local API. Enable Settings > Advanced > "Allow other applications on this computer to communicate with Zotero".', 403)
    }
    if (!response.ok) throw new LibraryError('ZOTERO_UNREACHABLE', failure('Zotero answered', response, text), statusOf(response))
    const id = typeof response.headers?.get === 'function' ? response.headers.get('zotero-server-id') : null
    if (typeof id !== 'string' || id.length === 0) {
      throw new LibraryError('LIBRARY_OLD', 'Zotero did not return a Zotero-Server-ID header; local API writes need Zotero 10 or newer.')
    }
    return id
  }

  async function authorize(id) {
    const stored = await loadRemembered(id)
    if (stored !== null) return stored.key
    const { response, json, text } = await send('POST', '/local/authorize', {
      headers: { 'Content-Type': 'application/json', 'Zotero-Server-ID': id },
      body: JSON.stringify({ appName: APP_NAME })
    })
    const status = statusOf(response)
    if (status === 429) {
      const wait = typeof response.headers?.get === 'function' ? response.headers.get('retry-after') : null
      throw new LibraryError('LIBRARY_RATE_LIMIT', `Zotero is showing too many authorization dialogs; retry after ${wait ?? 'about a minute'}.`, 429)
    }
    if (status === 403) {
      throw new LibraryError('LIBRARY_DENIED', 'The local write authorization was denied in Zotero. Ask the user to allow it, then retry.', 403)
    }
    if (!response.ok || typeof json?.key !== 'string') {
      throw new LibraryError('LIBRARY_AUTH', failure('Zotero refused the local write authorization', response, text), status)
    }
    if (json.remember !== false) {
      remembered = { key: json.key, serverId: id }
      await persistRemembered(id)
    }
    return json.key
  }

  function authorizeOnce(id) {
    if (pendingAuthorization === null) {
      pendingAuthorization = authorize(id).finally(() => {
        pendingAuthorization = null
      })
    }
    return pendingAuthorization
  }

  async function write(method, pathname, body, headers = {}, opts = {}) {
    const id = await serverId()
    const form = opts.form === true
    const payload = body === undefined ? undefined : form ? new URLSearchParams(body).toString() : JSON.stringify(body)
    const run = async (apiKey) =>
      send(method, pathname, {
        headers: {
          'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json',
          'Zotero-Server-ID': id,
          'Zotero-API-Key': apiKey,
          ...headers
        },
        body: payload
      })
    const stored = await loadRemembered(id)
    let apiKey = stored !== null ? stored.key : await authorizeOnce(id)
    let result = await run(apiKey)
    if (statusOf(result.response) === 401 && !envApiKey) {
      await forgetRemembered()
      apiKey = await authorizeOnce(id)
      result = await run(apiKey)
    }
    const status = statusOf(result.response)
    if (status === 428) {
      throw new LibraryError('LIBRARY_NO_SERVER_ID', 'Zotero rejected the write because the server id was missing; retry after fetching status.', 428)
    }
    if (status === 412) {
      throw new LibraryError('LIBRARY_CONFLICT', 'The item changed since it was read (version or server id conflict). Read it again and retry.', 412)
    }
    if (status === 403) {
      throw new LibraryError('LIBRARY_DENIED', 'The local write authorization was denied in Zotero. Ask the user to allow it, then retry.', 403)
    }
    if (status === 429) {
      throw new LibraryError('LIBRARY_RATE_LIMIT', 'Zotero is rate limiting local writes; retry shortly.', 429)
    }
    if (!result.response.ok) {
      throw new LibraryError('LIBRARY_INVALID', failure('Zotero rejected the write', result.response, result.text), status)
    }
    return result
  }

  function readKeyFromResult(json) {
    const successful = json?.successful
    if (successful !== null && typeof successful === 'object') {
      const keys = Object.keys(successful)
      if (keys.length > 0) {
        const entry = successful[keys[0]]
        if (entry !== null && typeof entry === 'object' && typeof entry.key === 'string') return entry
      }
    }
    if (Array.isArray(json) && json.length > 0 && typeof json[0]?.key === 'string') return json[0]
    return null
  }

  function failedEntries(json) {
    const failed = json?.failed
    if (failed === null || typeof failed !== 'object') return []
    return Object.entries(failed).map(([index, entry]) => ({
      index,
      message: typeof entry?.message === 'string' ? entry.message : typeof entry === 'string' ? entry : JSON.stringify(entry)
    }))
  }

  async function resolveAttachmentPath(key) {
    const { response, text } = await send('GET', `${LIBRARY_PATH}/items/${key}/file`, { redirect: 'manual' })
    const status = statusOf(response)
    if (status === 404) throw new LibraryError('LIBRARY_NOT_FOUND', `Zotero has no attachment ${key}.`, 404)
    if (![200, 301, 302, 303, 307, 308].includes(status)) {
      throw new LibraryError('ZOTERO_UNREACHABLE', failure('Zotero could not resolve the attachment file', response, text), status)
    }
    const location = typeof response.headers?.get === 'function' ? (response.headers.get('location') ?? '') : ''
    if (location.startsWith('file:')) {
      const raw = decodeURIComponent(location.replace(/^file:\/\/\/?/u, ''))
      return process.platform === 'win32' || /^\/?[A-Za-z]:/.test(raw) ? raw : `/${raw}`
    }
    return location
  }

  async function discardAttachment(key) {
    try {
      const { response, json } = await send('GET', `${LIBRARY_PATH}/items/${key}`)
      const version = Number(typeof json?.version === 'number' ? json.version : (json?.data?.version ?? 0)) || 0
      if (!response.ok || version === 0) {
        return ` The incomplete attachment ${key} could not be read back for cleanup (${statusOf(response) || 'no version'}).`
      }
      await write('PATCH', `${LIBRARY_PATH}/items/${key}`, { deleted: true }, { 'If-Unmodified-Since-Version': String(version) })
      return ` The incomplete attachment ${key} was moved to the trash.`
    } catch (error) {
      return ` The incomplete attachment ${key} could not be moved to the trash (${error?.message ?? error}); remove it by hand.`
    }
  }

  return {
    baseUrl,

    async status() {
      const { response, json } = await send('GET', `${LIBRARY_PATH}/items?limit=1`)
      const status = statusOf(response)
      if (status === 403) {
        throw new LibraryError('LIBRARY_DISABLED', 'Zotero refused the local API. Enable Settings > Advanced > "Allow other applications on this computer to communicate with Zotero".', 403)
      }
      if (status === 0) throw new LibraryError('ZOTERO_UNREACHABLE', `Zotero's local API is not reachable at ${baseUrl}.`)
      const header = (name) => (typeof response.headers?.get === 'function' ? response.headers.get(name) : null)
      const serverIdValue = header('zotero-server-id') ?? ''
      const stored = serverIdValue.length > 0 ? await loadRemembered(serverIdValue) : null
      return {
        reachable: response.ok,
        baseUrl,
        keyCached: stored !== null,
        keyStore,
        keyFile: lastKeyStore.file || keyFiles[0] || '',
        keyFiles,
        keyStoreError,
        home: os.homedir(),
        serverId: serverIdValue,
        apiVersion: header('zotero-api-version') ?? '',
        schemaVersion: header('zotero-schema-version') ?? '',
        lastModifiedVersion: Number(header('last-modified-version') ?? 0) || 0,
        totalResults: Number(header('total-results') ?? 0) || (Array.isArray(json) ? json.length : 0)
      }
    },

    async search(query, opts = {}) {
      const limit = Number.isInteger(opts.limit) && opts.limit > 0 ? Math.min(opts.limit, 100) : 20
      const offset = Number.isInteger(opts.offset) && opts.offset > 0 ? opts.offset : 0
      const params = new URLSearchParams({ limit: String(limit) })
      if (offset > 0) params.set('start', String(offset))
      if (typeof query === 'string' && query.trim().length > 0) params.set('q', query.trim())
      if (typeof opts.itemType === 'string' && opts.itemType.length > 0) params.set('itemType', opts.itemType)
      if (typeof opts.tag === 'string' && opts.tag.trim().length > 0) params.set('tag', opts.tag.trim())
      if (typeof opts.collection === 'string' && opts.collection.trim().length > 0) params.set('collection', opts.collection.trim())
      params.set('qmode', opts.qmode === 'titleCreatorYear' ? 'titleCreatorYear' : 'everything')
      if (typeof opts.sort === 'string' && opts.sort.length > 0) params.set('sort', opts.sort)
      const { response, json, text } = await send('GET', `${LIBRARY_PATH}/items?${params.toString()}`)
      if (!response.ok) throw new LibraryError('ZOTERO_UNREACHABLE', failure('Zotero search failed', response, text), statusOf(response))
      const items = Array.isArray(json) ? json.map(compactItem) : []
      const header = typeof response.headers?.get === 'function' ? response.headers.get('total-results') : null
      const total = Number(header ?? 0) || items.length
      return { items, total, offset, limit }
    },

    async item(ref, opts = {}) {
      const key = itemKey(ref)
      if (key.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a Zotero item key or ref.`)
      const { response, json, text } = await send('GET', `${LIBRARY_PATH}/items/${key}`)
      if (statusOf(response) === 404) throw new LibraryError('LIBRARY_NOT_FOUND', `Zotero has no item ${key}.`, 404)
      if (!response.ok) throw new LibraryError('ZOTERO_UNREACHABLE', failure(`Zotero could not read item ${key}`, response, text), statusOf(response))
      const data = json?.data ?? json ?? {}
      const result = { key, version: typeof json?.version === 'number' ? json.version : typeof data.version === 'number' ? data.version : 0, data }
      if (opts.children === true) {
        const childrenResponse = await send('GET', `${LIBRARY_PATH}/items/${key}/children`)
        if (childrenResponse.response.ok && Array.isArray(childrenResponse.json)) {
          result.children = childrenResponse.json.map(compactItem)
        }
      }
      return result
    },

    async create(objects) {
      const list = Array.isArray(objects) ? objects : [objects]
      if (list.length === 0) throw new LibraryError('LIBRARY_INVALID', 'create needs at least one item.')
      const { response, json, text } = await write('POST', `${LIBRARY_PATH}/items`, list)
      const rejected = failedEntries(json)
      if (rejected.length > 0) {
        throw new LibraryError('LIBRARY_REJECTED', `Zotero rejected ${rejected.length} of ${list.length} item(s): ${rejected.map((entry) => `[${entry.index}] ${entry.message}`).join('; ')}`)
      }
      const created = readKeyFromResult(json)
      if (created === null) throw new LibraryError('LIBRARY_INVALID', failure('Zotero returned no created item', response, text), statusOf(response))
      return { key: created.key, version: typeof created.version === 'number' ? created.version : 0 }
    },

    async update(ref, fields) {
      const key = itemKey(ref)
      if (key.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a Zotero item key or ref.`)
      if (fields === null || typeof fields !== 'object' || Array.isArray(fields)) {
        throw new LibraryError('LIBRARY_INVALID', 'update needs a fields object.')
      }
      const current = await this.item(key)
      await write('PATCH', `${LIBRARY_PATH}/items/${key}`, fields, { 'If-Unmodified-Since-Version': String(current.version) })
      return { key, version: current.version }
    },

    async tags(ref, add = [], remove = []) {
      const key = itemKey(ref)
      if (key.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a Zotero item key or ref.`)
      const current = await this.item(key)
      const names = new Set((Array.isArray(current.data.tags) ? current.data.tags : []).map((tag) => tag?.tag).filter((tag) => typeof tag === 'string'))
      for (const name of add) if (typeof name === 'string' && name.trim().length > 0) names.add(name.trim())
      for (const name of remove) if (typeof name === 'string') names.delete(name.trim())
      const tags = [...names].sort().map((tag) => ({ tag }))
      if (JSON.stringify(tags) === JSON.stringify((current.data.tags ?? []).map((tag) => ({ tag: tag?.tag })).sort((a, b) => a.tag.localeCompare(b.tag)))) {
        return { key, changed: false, tags: tags.map((tag) => tag.tag) }
      }
      await write('PATCH', `${LIBRARY_PATH}/items/${key}`, { tags }, { 'If-Unmodified-Since-Version': String(current.version) })
      return { key, changed: true, tags: tags.map((tag) => tag.tag) }
    },

    async collections(ref, add = [], remove = []) {
      const key = itemKey(ref)
      if (key.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a Zotero item key or ref.`)
      const current = await this.item(key)
      const keys = new Set((Array.isArray(current.data.collections) ? current.data.collections : []).filter((entry) => typeof entry === 'string'))
      for (const entry of add) {
        const target = /.+/.test(String(entry ?? '')) ? (/^[A-Z0-9]{8}$/.test(String(entry).trim().toUpperCase()) ? String(entry).trim().toUpperCase() : (await this.ensureCollection(String(entry))).key) : ''
        if (target.length > 0) keys.add(target)
      }
      for (const entry of remove) {
        const value = String(entry ?? '').trim()
        if (/^[A-Z0-9]{8}$/.test(value.toUpperCase())) keys.delete(value.toUpperCase())
        else {
          const found = (await this.listCollections()).find((collection) => collection.name === value)
          if (found !== undefined) keys.delete(found.key)
        }
      }
      const next = [...keys].sort()
      const previous = (current.data.collections ?? []).slice().sort()
      if (JSON.stringify(next) === JSON.stringify(previous)) return { key, changed: false, collections: next }
      await write('PATCH', `${LIBRARY_PATH}/items/${key}`, { collections: next }, { 'If-Unmodified-Since-Version': String(current.version) })
      return { key, changed: true, collections: next }
    },

    async listCollections() {
      const { response, json, text } = await send('GET', `${LIBRARY_PATH}/collections`)
      if (!response.ok) throw new LibraryError('ZOTERO_UNREACHABLE', failure('Zotero could not list collections', response, text), statusOf(response))
      return Array.isArray(json) ? json.map((entry) => ({ key: entry?.key ?? entry?.data?.key ?? '', name: collectionName(entry), parentCollection: entry?.data?.parentCollection ?? false })) : []
    },

    async ensureCollection(name, parent) {
      const wanted = typeof name === 'string' ? name.trim() : ''
      if (wanted.length === 0) throw new LibraryError('LIBRARY_INVALID', 'collection needs a name.')
      const parentKey = parent === undefined || parent === null || String(parent).trim().length === 0 ? false : (/^[A-Z0-9]{8}$/.test(String(parent).trim().toUpperCase()) ? String(parent).trim().toUpperCase() : (await this.ensureCollection(String(parent))).key)
      const existing = (await this.listCollections()).find((collection) => collection.name === wanted && (parentKey === false ? collection.parentCollection !== undefined : collection.parentCollection === parentKey))
      if (existing !== undefined) return { key: existing.key, created: false, name: wanted }
      const { response, json, text } = await write('POST', `${LIBRARY_PATH}/collections`, [{ name: wanted, parentCollection: parentKey }])
      const created = readKeyFromResult(json)
      if (created === null) throw new LibraryError('LIBRARY_INVALID', failure('Zotero returned no created collection', response, text), statusOf(response))
      return { key: created.key, created: true, name: wanted }
    },

    async note(parentRef, markdown, tags = []) {
      const parent = itemKey(parentRef)
      if (parent.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${parentRef ?? ''}" is not a Zotero parent item key.`)
      const html = noteHtml(markdown)
      const item = { itemType: 'note', parentItem: parent, note: html }
      const clean = Array.isArray(tags) ? tags.filter((tag) => typeof tag === 'string' && tag.trim().length > 0).map((tag) => ({ tag: tag.trim() })) : []
      if (clean.length > 0) item.tags = clean
      const created = await this.create(item)
      return { key: created.key, parent, version: created.version }
    },

    async export(refs, format) {
      const allowed = ['bibtex', 'biblatex', 'ris', 'csljson']
      const wanted = typeof format === 'string' && format.trim().length > 0 ? format.trim().toLowerCase() : 'bibtex'
      if (!allowed.includes(wanted)) {
        throw new LibraryError('LIBRARY_INVALID', `format must be one of ${allowed.join(', ')}.`)
      }
      const keys = (Array.isArray(refs) ? refs : refs === undefined ? [] : [refs]).map(itemKey).filter((key) => key.length > 0)
      const params = new URLSearchParams({ format: wanted })
      if (keys.length > 0) params.set('itemkey', keys.join(','))
      const { response, text } = await send('GET', `${LIBRARY_PATH}/items?${params.toString()}`)
      if (!response.ok) throw new LibraryError('ZOTERO_UNREACHABLE', failure('Zotero export failed', response, text), statusOf(response))
      return { format: wanted, keys, text }
    },

    async attach(parentRef, filePath, opts = {}) {
      const parent = itemKey(parentRef)
      if (parent.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${parentRef ?? ''}" is not a parent item key.`)
      const absolute = path.resolve(String(filePath ?? ''))
      let stat = null
      try {
        stat = await fs.promises.stat(absolute)
      } catch {
        throw new LibraryError('LIBRARY_INVALID', `No file at ${absolute}.`)
      }
      if (!stat.isFile()) throw new LibraryError('LIBRARY_INVALID', `${absolute} is not a file.`)
      if (stat.size > 4 * 1024 * 1024 * 1024) throw new LibraryError('LIBRARY_INVALID', 'Zotero stores files under 4 GB.')
      if (opts.linkMode !== undefined && opts.linkMode !== 'imported_file') {
        throw new LibraryError('LIBRARY_INVALID', `attach stores a copy inside the library; "${opts.linkMode}" attachments are not supported.`)
      }
      const filename = path.basename(absolute)
      const contentType = typeof opts.contentType === 'string' && opts.contentType.length > 0 ? opts.contentType : contentTypeFor(absolute)
      const bytes = await fs.promises.readFile(absolute)
      const md5 = await md5File(absolute)
      const created = await this.create([
        {
          itemType: 'attachment',
          parentItem: parent,
          linkMode: 'imported_file',
          title: typeof opts.title === 'string' && opts.title.length > 0 ? opts.title : filename,
          filename,
          contentType
        }
      ])
      const key = created.key
      try {
        const first = await write(
          'POST',
          `${LIBRARY_PATH}/items/${key}/file`,
          {
            md5,
            filename,
            filesize: String(stat.size),
            mtime: String(Math.round(stat.mtimeMs)),
            contentType,
            params: '1'
          },
          { 'If-None-Match': '*' },
          { form: true }
        )
        if (first.json?.exists === 1) return { key, parent, uploaded: false, existed: true }
        const href = typeof first.json?.url === 'string' ? first.json.url : ''
        const uploadKey = typeof first.json?.uploadKey === 'string' ? first.json.uploadKey : ''
        if (href.length === 0 || uploadKey.length === 0) {
          throw new LibraryError('LIBRARY_UPLOAD', failure('Zotero did not return an upload URL and upload key', first.response, first.text), statusOf(first.response))
        }
        const multipart = multipartFileBody('file', filename, contentType, bytes)
        const upload = await sendAbsolute(absoluteUploadUrl(href), {
          method: 'POST',
          headers: { 'Content-Type': `multipart/form-data; boundary=${multipart.boundary}` },
          body: multipart.body
        })
        if (![200, 201].includes(statusOf(upload.response))) {
          throw new LibraryError('LIBRARY_UPLOAD', failure('Zotero rejected the file upload', upload.response, upload.text), statusOf(upload.response))
        }
        const done = await write(
          'POST',
          `${LIBRARY_PATH}/items/${key}/file`,
          { upload: uploadKey },
          { 'If-None-Match': '*' },
          { form: true }
        )
        const storedPath = await resolveAttachmentPath(key)
        let storedSize = -1
        try {
          storedSize = (await fs.promises.stat(storedPath)).size
        } catch {
          storedSize = -1
        }
        if (storedSize !== stat.size) {
          throw new LibraryError(
            'LIBRARY_UPLOAD',
            `Zotero accepted the upload but ${storedPath || 'the stored file'} holds ` +
              `${storedSize < 0 ? 'no file' : `${storedSize} bytes instead of ${stat.size}`}.`
          )
        }
        const versionHeader = typeof done.response.headers?.get === 'function' ? done.response.headers.get('last-modified-version') : null
        return { key, parent, uploaded: true, existed: false, bytes: stat.size, version: Number(versionHeader ?? 0) || 0 }
      } catch (error) {
        const rollback = await discardAttachment(key)
        const code = error instanceof LibraryError ? error.code : 'LIBRARY_UPLOAD'
        const status = error instanceof LibraryError ? error.status : undefined
        throw new LibraryError(code, `${error?.message ?? String(error)}${rollback}`, status)
      }
    },

    async file(ref) {
      const key = itemKey(ref)
      if (key.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a Zotero attachment key.`)
      return { key, path: await resolveAttachmentPath(key) }
    },

    async fulltext(ref) {
      const key = itemKey(ref)
      if (key.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a Zotero attachment key.`)
      const { response, json } = await send('GET', `${LIBRARY_PATH}/items/${key}/fulltext`)
      if (statusOf(response) === 404) return { key, content: '', indexedChars: 0 }
      if (!response.ok) throw new LibraryError('ZOTERO_UNREACHABLE', `Zotero could not read full text for ${key}.`, statusOf(response))
      return {
        key,
        content: typeof json?.content === 'string' ? json.content : '',
        indexedChars: typeof json?.indexedChars === 'number' ? json.indexedChars : 0
      }
    },

    async fulltextPut(ref, text) {
      const key = itemKey(ref)
      if (key.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a Zotero attachment key.`)
      const content = typeof text === 'string' ? text : ''
      if (content.trim().length === 0) throw new LibraryError('LIBRARY_INVALID', 'fulltextPut needs text.')
      await write('PUT', `${LIBRARY_PATH}/items/${key}/fulltext`, { content })
      return { key, indexedChars: content.length }
    },

    async annotations(ref) {
      const key = itemKey(ref)
      if (key.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a Zotero item key.`)
      const { response, json, text } = await send('GET', `${LIBRARY_PATH}/items/${key}/children`)
      if (!response.ok) throw new LibraryError('ZOTERO_UNREACHABLE', failure(`Zotero could not read children of ${key}`, response, text), statusOf(response))
      const list = Array.isArray(json) ? json : []
      return list
        .filter((entry) => entry?.data?.itemType === 'annotation')
        .map((entry) => ({
          key: entry.key,
          type: entry.data.annotationType ?? '',
          text: entry.data.annotationText ?? '',
          comment: entry.data.annotationComment ?? '',
          color: entry.data.annotationColor ?? '',
          pageLabel: entry.data.annotationPageLabel ?? '',
          sortIndex: entry.data.annotationSortIndex ?? ''
        }))
    },

    async noteUpdate(ref, markdown) {
      const key = itemKey(ref)
      if (key.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a Zotero note key.`)
      const current = await this.item(key)
      await write('PATCH', `${LIBRARY_PATH}/items/${key}`, { note: noteHtml(markdown) }, { 'If-Unmodified-Since-Version': String(current.version) })
      return { key }
    },

    async noteDelete(ref) {
      const key = itemKey(ref)
      if (key.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a Zotero note key.`)
      const current = await this.item(key)
      await write('DELETE', `${LIBRARY_PATH}/items/${key}`, undefined, { 'If-Unmodified-Since-Version': String(current.version) })
      return { key, deleted: true }
    },

    async trashItem(ref) {
      const key = itemKey(ref)
      if (key.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a Zotero item key.`)
      const current = await this.item(key)
      await write('PATCH', `${LIBRARY_PATH}/items/${key}`, { deleted: true }, { 'If-Unmodified-Since-Version': String(current.version) })
      return { key, deleted: true }
    },

    async restoreItem(ref) {
      const key = itemKey(ref)
      if (key.length === 0) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a Zotero item key.`)
      const current = await this.item(key)
      await write('PATCH', `${LIBRARY_PATH}/items/${key}`, { deleted: false }, { 'If-Unmodified-Since-Version': String(current.version) })
      return { key, deleted: false }
    },

    async trash(opts = {}) {
      const limit = Number.isInteger(opts.limit) && opts.limit > 0 ? Math.min(opts.limit, 100) : 50
      const { response, json } = await send('GET', `${LIBRARY_PATH}/items/trash?limit=${limit}`)
      if (!response.ok) return []
      return Array.isArray(json) ? json.map(compactItem) : []
    },

    async tagList(opts = {}) {
      const limit = Number.isInteger(opts.limit) && opts.limit > 0 ? Math.min(opts.limit, 5000) : 100
      const { response, json, text } = await send('GET', `${LIBRARY_PATH}/tags?limit=${limit}`)
      if (!response.ok) throw new LibraryError('ZOTERO_UNREACHABLE', failure('Zotero could not list tags', response, text), statusOf(response))
      return Array.isArray(json) ? json.map((entry) => entry?.tag ?? entry?.data?.tag ?? '').filter((name) => name.length > 0) : []
    },

    async tagDelete(name) {
      const wanted = typeof name === 'string' ? name.trim() : ''
      if (wanted.length === 0) throw new LibraryError('LIBRARY_INVALID', 'tagDelete needs a tag name.')
      await write('DELETE', `${LIBRARY_PATH}/tags?tag=${encodeURIComponent(wanted)}`)
      return { tag: wanted, deleted: true }
    },

    async collectionItems(ref, opts = {}) {
      const raw = String(ref ?? '').trim().toUpperCase()
      const key = /^[A-Z0-9]{8}$/.test(raw) ? raw : (await this.ensureCollection(String(ref ?? ''))).key
      const limit = Number.isInteger(opts.limit) && opts.limit > 0 ? Math.min(opts.limit, 100) : 50
      const start = Number.isInteger(opts.offset) && opts.offset > 0 ? opts.offset : 0
      const { response, json, text } = await send('GET', `${LIBRARY_PATH}/collections/${key}/items?limit=${limit}&start=${start}`)
      if (!response.ok) throw new LibraryError('ZOTERO_UNREACHABLE', failure(`Zotero could not list items of ${key}`, response, text), statusOf(response))
      const items = Array.isArray(json) ? json.map(compactItem) : []
      return { collection: key, items, total: Number(response.headers?.get?.('total-results') ?? 0) || items.length }
    },

    async collectionVersion(ref) {
      const key = String(ref ?? '').trim().toUpperCase()
      const { response, json } = await send('GET', `${LIBRARY_PATH}/collections/${key}`)
      if (!response.ok) throw new LibraryError('LIBRARY_NOT_FOUND', `Zotero has no collection ${key}.`, statusOf(response))
      return typeof json?.version === 'number' ? json.version : 0
    },

    async collectionUpdate(ref, fields) {
      const key = String(ref ?? '').trim().toUpperCase()
      if (!/^[A-Z0-9]{8}$/.test(key)) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a collection key.`)
      const patch = {}
      if (typeof fields?.name === 'string' && fields.name.trim().length > 0) patch.name = fields.name.trim()
      if (fields?.parent !== undefined) {
        const parent = String(fields.parent ?? '').trim()
        patch.parentCollection = parent.length === 0 ? false : (/^[A-Z0-9]{8}$/.test(parent.toUpperCase()) ? parent.toUpperCase() : (await this.ensureCollection(parent)).key)
      }
      if (Object.keys(patch).length === 0) throw new LibraryError('LIBRARY_INVALID', 'collectionUpdate needs fields.name or fields.parent.')
      const version = await this.collectionVersion(key)
      await write('PATCH', `${LIBRARY_PATH}/collections/${key}`, patch, { 'If-Unmodified-Since-Version': String(version) })
      return { key, ...patch }
    },

    async collectionDelete(ref) {
      const key = String(ref ?? '').trim().toUpperCase()
      if (!/^[A-Z0-9]{8}$/.test(key)) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a collection key.`)
      const version = await this.collectionVersion(key)
      await write('DELETE', `${LIBRARY_PATH}/collections/${key}`, undefined, { 'If-Unmodified-Since-Version': String(version) })
      return { key, deleted: true }
    },

    async searches() {
      const { response, json, text } = await send('GET', `${LIBRARY_PATH}/searches`)
      if (!response.ok) throw new LibraryError('ZOTERO_UNREACHABLE', failure('Zotero could not list saved searches', response, text), statusOf(response))
      return Array.isArray(json) ? json.map((entry) => ({ key: entry?.key ?? '', name: entry?.data?.name ?? entry?.name ?? '' })) : []
    },

    async saveSearch(name, conditions) {
      const wanted = typeof name === 'string' ? name.trim() : ''
      if (wanted.length === 0) throw new LibraryError('LIBRARY_INVALID', 'saveSearch needs a name.')
      const list = Array.isArray(conditions) ? conditions : []
      if (list.length === 0) throw new LibraryError('LIBRARY_INVALID', 'saveSearch needs conditions[].')
      const { response, json, text } = await write('POST', `${LIBRARY_PATH}/searches`, [{ name: wanted, conditions: list }])
      const created = readKeyFromResult(json)
      if (created === null) throw new LibraryError('LIBRARY_INVALID', failure('Zotero returned no created search', response, text), statusOf(response))
      return { key: created.key, name: wanted }
    },

    async savedSearchItems(ref, opts = {}) {
      const key = String(ref ?? '').trim().toUpperCase()
      const limit = Number.isInteger(opts.limit) && opts.limit > 0 ? Math.min(opts.limit, 100) : 50
      const start = Number.isInteger(opts.offset) && opts.offset > 0 ? opts.offset : 0
      const { response, json, text } = await send('GET', `${LIBRARY_PATH}/searches/${key}/items?limit=${limit}&start=${start}`)
      if (!response.ok) throw new LibraryError('ZOTERO_UNREACHABLE', failure(`Zotero could not run saved search ${key}`, response, text), statusOf(response))
      const items = Array.isArray(json) ? json.map(compactItem) : []
      return { search: key, items, total: Number(response.headers?.get?.('total-results') ?? 0) || items.length }
    },

    async deleteSavedSearch(ref) {
      const key = String(ref ?? '').trim().toUpperCase()
      if (!/^[A-Z0-9]{8}$/.test(key)) throw new LibraryError('LIBRARY_INVALID', `"${ref ?? ''}" is not a saved-search key.`)
      await write('DELETE', `${LIBRARY_PATH}/searches/${key}`)
      return { key, deleted: true }
    },

    async fields(itemType) {
      const wanted = typeof itemType === 'string' && itemType.length > 0 ? itemType : 'journalArticle'
      const { response, json, text } = await send('GET', `${LIBRARY_PATH}/itemTypeFields?itemType=${encodeURIComponent(wanted)}`)
      if (!response.ok) throw new LibraryError('ZOTERO_UNREACHABLE', failure('Zotero could not list item fields', response, text), statusOf(response))
      return Array.isArray(json) ? json.map((entry) => ({ field: entry?.field ?? '', localized: entry?.localized ?? '' })) : []
    }
  }
}

export function appendLibraryLog(root, entry) {
  if (typeof root !== 'string' || root.length === 0) return
  try {
    const dir = path.join(root, '.research')
    fs.mkdirSync(dir, { recursive: true })
    fs.appendFileSync(path.join(dir, 'library-log.jsonl'), `${JSON.stringify(entry)}\n`, 'utf8')
  } catch {
    /* best-effort logging */
  }
}

export function readLibraryLog(root, limit = 10) {
  const capped = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 100) : 10
  const file = path.join(root, '.research', 'library-log.jsonl')
  if (!fs.existsSync(file)) return []
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => line.trim().length > 0)
  return lines.slice(-capped).map((line) => {
    try {
      return JSON.parse(line)
    } catch {
      return { raw: line }
    }
  })
}
