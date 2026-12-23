import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const DIRS = ['bin', 'src', 'scripts', 'test']
const BANNED_WORDS = ['venue', 'submission', 'publishable', 'CCF', 'camera-ready', 'prestigious']

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (/\.(m?js)$/.test(entry.name)) out.push(full)
  }
  return out
}

const files = DIRS.flatMap((d) => walk(path.join(ROOT, d))).sort()
for (const file of files) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' })
}

const textFiles = [path.join(ROOT, 'README.md'), ...walkMd(path.join(ROOT, 'skills')), ...walkMd(path.join(ROOT, 'docs'))]
function walkMd(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walkMd(full, out)
    else if (entry.name.endsWith('.md')) out.push(full)
  }
  return out
}

const hits = []
for (const file of textFiles) {
  const content = fs.readFileSync(file, 'utf8')
  for (const word of BANNED_WORDS) {
    const re = new RegExp(`\\b${word}\\b`, 'i')
    if (re.test(content)) hits.push(`${path.relative(ROOT, file)}: banned word "${word}"`)
  }
}

if (hits.length > 0) {
  console.error('Check failed:\n' + hits.map((h) => `  - ${h}`).join('\n'))
  process.exit(1)
}

console.log(`Checked ${files.length} JS/MJS file(s) and ${textFiles.length} Markdown file(s): OK`)
