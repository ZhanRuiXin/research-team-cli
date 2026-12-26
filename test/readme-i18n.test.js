import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

/*
 * The translated READMEs are hand-maintained, so they drift silently: a
 * release adds a paragraph in English and leaves a translation behind, or a
 * language link stops pointing at an existing file. These checks pin the
 * parts every translation must share with the English source.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LANGS = [
  { lang: 'zh-CN', label: '简体中文' },
  { lang: 'zh-TW', label: '繁體中文' },
  { lang: 'ja', label: '日本語' },
  { lang: 'ko', label: '한국어' },
  { lang: 'de', label: 'Deutsch' },
  { lang: 'fr', label: 'Français' },
  { lang: 'es', label: 'Español' },
  { lang: 'pt-BR', label: 'Português (Brasil)' },
  { lang: 'ru', label: 'Русский' },
  { lang: 'ar', label: 'العربية' },
  { lang: 'hi', label: 'हिन्दी' }
]
const DOCS = LANGS.map(({ lang, label }) => ({
  lang,
  label,
  file: path.join(root, 'docs', `README.${lang}.md`),
  href: (target) => `README.${target}.md`
}))
const ALL = [{
  lang: 'en',
  label: 'English',
  file: path.join(root, 'README.md'),
  href: (target) => `docs/README.${target}.md`
}].concat(DOCS)

/* Distinctive English sentences that must not survive inside a translation. */
const ENGLISH_PROBES = [
  'Universal **Agent-Native CLI** for managing research workspaces.',
  'Automatic TTY detection: non-TTY command results are JSON envelopes',
  'Human-only gates: accepting/returning gated items',
  'Workspace locks and retries',
  'The CLI does not try to infer which host preset is running.'
]

function expectedSelector(entry) {
  const parts = ALL.map((item) => (
    item.lang === entry.lang
      ? `<strong>${item.label}</strong>`
      : `<a href="${item.lang === 'en' && entry.lang !== 'en' ? '../README.md' : entry.href(item.lang)}">${item.label}</a>`
  ))
  return `<p align="center">${parts.join(' · ')}</p>`
}

for (const entry of ALL) {
  const { lang, file } = entry
  const text = fs.readFileSync(file, 'utf8')
  const withoutFences = text.replace(/```[\s\S]*?```/g, '')

  test(`${lang}: keeps the README section structure`, () => {
    const h2 = (withoutFences.match(/^## /gm) ?? []).length
    const h3 = (withoutFences.match(/^### /gm) ?? []).length
    assert.equal(h2, 9, `${path.basename(file)} has ${h2} level-2 headings`)
    assert.equal(h3, 2, `${path.basename(file)} has ${h3} level-3 headings`)
  })

  test(`${lang}: carries its language selector and valid language links`, () => {
    assert.ok(text.includes(expectedSelector(entry)), `${path.basename(file)} has no complete language selector`)
    const selector = text.split('\n').find((line) => line.startsWith('<p align="center">'))
    for (const [, target] of selector.matchAll(/href="([^"]+)"/g)) {
      const resolved = path.resolve(path.dirname(file), target)
      assert.ok(fs.existsSync(resolved), `${path.basename(file)} links to missing ${target}`)
    }
  })

  test(`${lang}: uses the current public mode name`, () => {
    assert.doesNotMatch(text, /Research Lite/, `${path.basename(file)} still uses the retired mode name`)
  })
}

for (const entry of DOCS) {
  const { lang, file } = entry
  const text = fs.readFileSync(file, 'utf8')

  test(`${lang}: no English paragraph is left untranslated`, () => {
    const body = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')
    const left = ENGLISH_PROBES.filter((probe) => body.includes(probe))
    assert.deepEqual(left, [], `${path.basename(file)} still carries: ${left.join('; ')}`)
  })
}

/* One block per paragraph, list or table, so a section's block count says how
   many parts the English source has. A translation that drops or merges a part
   while the heading count still matches lands here. */
function blockCounts(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const counts = []
  let fenced = false
  let open = false
  for (const line of lines) {
    if (/^```/.test(line)) {
      fenced = !fenced
      if (!open) counts[counts.length - 1] += 1
      open = true
      continue
    }
    if (fenced) continue
    if (/^## /.test(line)) {
      counts.push(0)
      open = false
      continue
    }
    if (line.trim() === '') {
      open = false
      continue
    }
    if (!open) {
      if (counts.length === 0) counts.push(0)
      counts[counts.length - 1] += 1
      open = true
    }
  }
  return counts
}

const englishBlocks = blockCounts(fs.readFileSync(path.join(root, 'README.md'), 'utf8'))

for (const { lang, file } of DOCS) {
  test(`${lang}: carries the same parts as the English README`, () => {
    const mine = blockCounts(fs.readFileSync(file, 'utf8'))
    assert.equal(mine.length, englishBlocks.length, `${path.basename(file)} has ${mine.length} sections`)
    const off = mine
      .map((count, index) => ({ index, count, expected: englishBlocks[index] }))
      .filter((row) => row.count !== row.expected)
      .map((row) => `section ${row.index}: ${row.count} of ${row.expected}`)
    assert.deepEqual(off, [], `${path.basename(file)} is out of step: ${off.join(', ')}`)
  })
}

function walkFiles(dir, accept, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walkFiles(full, accept, out)
    else if (entry.isFile() && accept(entry.name)) out.push(full)
  }
  return out
}

const PUBLIC_SURFACE = [
  path.join(root, 'README.md'),
  path.join(root, 'package.json'),
  ...walkFiles(path.join(root, 'docs'), (name) => name.endsWith('.md')),
  ...walkFiles(path.join(root, 'skills'), (name) => name.endsWith('.md')),
  ...walkFiles(path.join(root, 'src'), (name) => /\.(m?js)$/.test(name)),
  ...walkFiles(path.join(root, 'bin'), (name) => /\.(m?js)$/.test(name))
]

test('public docs, metadata, prompts, and CLI source use the current public mode name', () => {
  const offenders = []
  for (const file of PUBLIC_SURFACE) {
    const text = fs.readFileSync(file, 'utf8')
    if (/\bResearch\s+Lite\b/i.test(text) || /\bLite\b/.test(text)) {
      offenders.push(path.relative(root, file).replace(/\\/g, '/'))
    }
  }
  assert.deepEqual(offenders, [], `retired public mode name remains in: ${offenders.join(', ')}`)
})
