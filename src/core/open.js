import { spawn as spawnProcess } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

export function zoteroItemUrl(key) {
  return `zotero://select/library/items/${String(key ?? '').toUpperCase()}`
}

export function isZoteroItemKey(key) {
  return /^[A-Z0-9]{8}$/.test(String(key ?? '').toUpperCase())
}

function findOnPath(name) {
  const raw = String(process.env.PATH ?? '')
  for (const dir of raw.split(path.delimiter)) {
    if (dir.length === 0) continue
    const candidate = path.join(dir, name)
    try {
      if (fs.statSync(candidate).isFile()) return candidate
    } catch {
      // not in this directory
    }
  }
  return ''
}

export function systemOpenCommand(target) {
  const value = String(target ?? '')
  if (value.length === 0) return undefined
  if (process.platform === 'win32') {
    const rundll = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'rundll32.exe')
    return [fs.existsSync(rundll) ? rundll : 'rundll32.exe', ['url.dll,FileProtocolHandler', value]]
  }
  if (process.platform === 'darwin') return ['open', [value]]
  const xdg = findOnPath('xdg-open')
  if (xdg !== '') return [xdg, [value]]
  const gio = findOnPath('gio')
  if (gio !== '') return [gio, ['open', value]]
  return undefined
}

function launchSystem(target, spawn) {
  const command = systemOpenCommand(target)
  if (command === undefined) return { ok: false, error: 'no system opener is available (needs xdg-open or gio)' }
  try {
    const child = spawn(command[0], command[1], { detached: true, stdio: 'ignore', windowsHide: true })
    if (child !== null && typeof child.unref === 'function') child.unref()
    return { ok: true }
  } catch (error) {
    return { ok: false, error: error.message }
  }
}

export function openZoteroItem(key, spawn = spawnProcess) {
  const url = zoteroItemUrl(key)
  const launched = launchSystem(url, spawn)
  if (launched.ok === false) return { ok: false, url, error: `cannot hand the Zotero link to the system: ${launched.error}` }
  return { ok: true, url }
}

const NATIVE_OPEN_EXTENSIONS = new Set([
  '.mp4', '.mov', '.avi', '.mkv', '.webm', '.flv', '.wmv', '.m4v',
  '.mp3', '.wav', '.flac', '.ogg', '.m4a', '.aac', '.wma', '.opus',
  '.zip', '.gz', '.tgz', '.bz2', '.xz', '.zst', '.7z', '.rar', '.tar', '.jar', '.epub',
  '.odt', '.ods', '.odp', '.pages', '.numbers',
  '.exe', '.dll', '.so', '.dylib', '.bin', '.o', '.class', '.pyc', '.wasm',
  '.ttf', '.otf', '.woff', '.woff2', '.eot',
  '.dmg', '.iso', '.img', '.sqlite', '.db',
  '.psd', '.ai', '.sketch', '.tiff', '.tif', '.heic', '.heif', '.avif',
  '.pt', '.pth', '.ckpt', '.safetensors', '.onnx', '.h5', '.hdf5', '.mat',
  '.npy', '.npz', '.pkl', '.pickle', '.joblib', '.sav', '.parquet', '.feather',
  '.arrow', '.avro'
])

export function deliveryNeedsNativeOpen(filePath) {
  return NATIVE_OPEN_EXTENSIONS.has(path.extname(String(filePath ?? '')).toLowerCase())
}

export function openProjectFile(root, target, spawn = spawnProcess) {
  const abs = path.resolve(root, String(target ?? ''))
  const rel = path.relative(root, abs)
  const inside = rel.length > 0 && !rel.startsWith('..') && !path.isAbsolute(rel)
  if (inside === false) return { ok: false, error: 'the file must be inside the project' }
  if (fs.existsSync(abs) === false) return { ok: false, error: 'file not found' }
  try {
    if (fs.statSync(abs).isFile() === false) return { ok: false, error: 'not a file' }
  } catch (error) {
    return { ok: false, error: `cannot read the file: ${error.message}` }
  }
  const launched = launchSystem(abs, spawn)
  if (launched.ok === false) return { ok: false, error: `cannot start the default application: ${launched.error}` }
  return { ok: true, path: rel.split(path.sep).join('/') }
}
