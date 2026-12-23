import fs from 'node:fs'
import path from 'node:path'

const INDEX_DIR = '.research'
const INDEX_NAME = 'literature.json'
const NOTE_DIR = 'literature'
const KEY_PATTERN = /^[A-Z0-9]{8}$/
const LIMIT_NOTE = 8000

function indexFile(root) {
  return path.join(root, INDEX_DIR, INDEX_NAME)
}
function noteFile(root, key) {
  return path.join(root, INDEX_DIR, NOTE_DIR, `${key}.md`)
}

function text(value, limit) {
  const raw = typeof value === 'string' ? value : value === undefined || value === null ? '' : String(value)
  const trimmed = raw.trim()
  return trimmed.length > limit ? `${trimmed.slice(0, limit)}…` : trimmed
}

export class LiteratureError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'LiteratureError'
    this.code = code
  }
}

export function isLiteratureKey(value) {
  return typeof value === 'string' && KEY_PATTERN.test(value.trim().toUpperCase())
}

function normaliseEntry(raw) {
  if (raw === null || typeof raw !== 'object') return null
  const key = typeof raw.key === 'string' ? raw.key.trim().toUpperCase() : ''
  if (KEY_PATTERN.test(key) === false) return null
  const title = text(raw.title, 300)
  const authors = Array.isArray(raw.authors)
    ? raw.authors.map((name) => text(name, 80)).filter((name) => name.length > 0).slice(0, 12)
    : []
  const year = Number.isInteger(raw.year) && raw.year > 1000 && raw.year < 3000 ? raw.year : 0
  const at = typeof raw.at === 'string' ? raw.at : ''
  return { key, title, authors, year, at }
}

export function readLiteratureIndex(root) {
  const empty = { version: 1, categories: [] }
  if (typeof root !== 'string' || root.length === 0) return empty
  let parsed = null
  try {
    parsed = JSON.parse(fs.readFileSync(indexFile(root), 'utf8'))
  } catch {
    return empty
  }
  const categories = []
  const seen = new Set()
  for (const raw of Array.isArray(parsed?.categories) ? parsed.categories : []) {
    const id = text(raw?.id, 60)
    const label = text(raw?.label, 40)
    if (id.length === 0 || label.length === 0 || seen.has(id)) continue
    seen.add(id)
    const entries = []
    const keys = new Set()
    for (const rawEntry of Array.isArray(raw?.entries) ? raw.entries : []) {
      const entry = normaliseEntry(rawEntry)
      if (entry === null || keys.has(entry.key)) continue
      keys.add(entry.key)
      entries.push(entry)
    }
    categories.push({ id, label, entries })
  }
  return { version: 1, categories }
}

function writeIndex(root, index) {
  const file = indexFile(root)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, `${JSON.stringify(index, null, 2)}\n`, 'utf8')
  fs.renameSync(tmp, file)
}

export function readLiteratureNote(root, key) {
  if (isLiteratureKey(key) === false) return ''
  try {
    return fs.readFileSync(noteFile(root, key.trim().toUpperCase()), 'utf8').slice(0, LIMIT_NOTE)
  } catch {
    return ''
  }
}

function writeLiteratureNote(root, key, note) {
  const file = noteFile(root, key)
  if (typeof note === 'string' && note.trim().length > 0) {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, note.trim().length > LIMIT_NOTE ? note.slice(0, LIMIT_NOTE) : note, 'utf8')
    return
  }
  try {
    fs.unlinkSync(file)
  } catch {
    /* missing is fine */
  }
}

function findEntry(index, key) {
  for (const category of index.categories) {
    const entry = category.entries.find((item) => item.key === key)
    if (entry !== undefined) return { category, entry }
  }
  return null
}

function categoryId(label, index) {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'category'
  let id = base
  let n = 2
  while (index.categories.some((category) => category.id === id)) {
    id = `${base}-${n}`
    n += 1
  }
  return id
}

export function upsertCategory(root, payload = {}) {
  const label = text(payload.label, 40)
  if (label.length === 0) throw new LiteratureError('LITERATURE_INVALID', 'a category needs a label')
  const index = readLiteratureIndex(root)
  const wanted = text(payload.id, 60)
  const existing = wanted.length > 0 ? index.categories.find((category) => category.id === wanted) : undefined
  if (existing !== undefined) {
    existing.label = label
    writeIndex(root, index)
    return existing
  }
  const category = { id: categoryId(label, index), label, entries: [] }
  index.categories.push(category)
  writeIndex(root, index)
  return category
}

export function removeCategory(root, id) {
  const index = readLiteratureIndex(root)
  const kept = index.categories.filter((category) => category.id !== text(id, 60))
  if (kept.length === index.categories.length) throw new LiteratureError('LITERATURE_NOT_FOUND', `no category "${id}"`)
  index.categories = kept
  writeIndex(root, index)
  return index
}

function resolveCategory(index, raw) {
  const wanted = text(raw, 60)
  const wantedLower = wanted.toLowerCase()
  const id = wantedLower.replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
  const match = index.categories.find((category) => category.id === id || category.label.toLowerCase() === wantedLower)
  if (match !== undefined) return match
  const label = wanted.length > 0 ? wanted : 'Reading list'
  const created = { id: id.length > 0 ? id : categoryId(label, index), label, entries: [] }
  index.categories.push(created)
  return created
}

export function upsertLiteratureEntry(root, payload = {}) {
  const key = text(payload.key, 16).toUpperCase()
  if (KEY_PATTERN.test(key) === false) {
    throw new LiteratureError('LITERATURE_INVALID', 'key must be the 8-character Zotero item key')
  }
  const index = readLiteratureIndex(root)
  const category = resolveCategory(index, payload.category)
  const title = text(payload.title, 300)
  if (title.length === 0) throw new LiteratureError('LITERATURE_INVALID', 'an entry needs the paper title')
  const authors = Array.isArray(payload.authors)
    ? payload.authors.map((name) => text(name, 80)).filter((name) => name.length > 0).slice(0, 12)
    : []
  const year = Number.isInteger(payload.year) ? payload.year : 0
  const find = findEntry(index, key)
  let entry
  if (find === null) {
    entry = { key, title, authors, year, at: new Date().toISOString() }
    category.entries.push(entry)
  } else {
    entry = find.entry
    entry.title = title
    if (authors.length > 0) entry.authors = authors
    if (year > 0) entry.year = year
    if (find.category !== category) {
      find.category.entries = find.category.entries.filter((item) => item.key !== key)
      category.entries.push(entry)
    }
  }
  writeIndex(root, index)
  if (payload.note !== undefined) writeLiteratureNote(root, key, payload.note)
  return entry
}

export function removeLiteratureEntry(root, key) {
  const wanted = text(key, 16).toUpperCase()
  const index = readLiteratureIndex(root)
  for (const category of index.categories) {
    const before = category.entries.length
    category.entries = category.entries.filter((entry) => entry.key !== wanted)
    if (category.entries.length !== before) {
      writeIndex(root, index)
      writeLiteratureNote(root, wanted, '')
      return { key: wanted, removed: true }
    }
  }
  throw new LiteratureError('LITERATURE_NOT_FOUND', `no entry ${wanted}`)
}

export function getLiteratureEntry(root, key) {
  const wanted = text(key, 16).toUpperCase()
  if (KEY_PATTERN.test(wanted) === false) {
    throw new LiteratureError('LITERATURE_INVALID', 'key must be the 8-character Zotero item key')
  }
  const found = findEntry(readLiteratureIndex(root), wanted)
  if (found === null) throw new LiteratureError('LITERATURE_NOT_FOUND', `no entry ${wanted}`)
  return { category: found.category.id, ...found.entry, note: readLiteratureNote(root, wanted) }
}

export function literaturePayload(root) {
  const index = readLiteratureIndex(root)
  const categories = index.categories.map((category) => ({
    id: category.id,
    label: category.label,
    entries: category.entries.map((entry) => ({ ...entry, note: readLiteratureNote(root, entry.key) }))
  }))
  const count = categories.reduce((total, category) => total + category.entries.length, 0)
  return { categories, count }
}
