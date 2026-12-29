import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  ARCH_ACTIVE_MAX,
  ARCH_ACTIVE_SOFT,
  ARCH_MAX_NODES,
  activeArchitectureCount,
  arrangeArchitectureCard,
  architectureArchiveHint,
  checkArchitectureCard,
  listArchitectureCards,
  readArchitectureCard,
  removeArchitectureCard,
  saveArchitectureCard,
  saveDesign,
  setArchitectureArchived,
  setAutoArchive
} from '../src/core/index.js'

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rsteam-arch-'))
}

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.join(HERE, '..')
const BIN = path.join(REPO, 'bin', 'rsteam.js')

function cardNodes(count) {
  return Array.from({ length: count }, (_, index) => ({ id: `n${index + 1}`, label: `Node ${index + 1}` }))
}

function cardInput(id, count = 3, extra = {}) {
  return { id, title: id, description: `${id} model overview`, nodes: cardNodes(count), edges: [], ...extra }
}

function runCli(args, { input } = {}) {
  const res = spawnSync(process.execPath, [BIN, ...args], { input, encoding: 'utf8' })
  let json = null
  if (res.stdout && res.stdout.trim().startsWith('{')) {
    try {
      json = JSON.parse(res.stdout)
    } catch {}
  }
  return { status: res.status, stdout: res.stdout, stderr: res.stderr, json }
}

test('architecture save, layout check, arrange, version conflict, and description limit', () => {
  const root = makeTmp()
  try {
    const saved = saveArchitectureCard(root, {
      id: 'pipe-main',
      title: 'Main Pipeline',
      description: 'End-to-end training flow',
      group: 'method',
      kind: 'pipeline',
      nodes: [
        { id: 'raw', label: 'Raw Corpus', kind: 'input' },
        { id: 'tok', label: 'Tokenizer', kind: 'data' },
        { id: 'enc', label: 'Encoder', kind: 'module' },
        { id: 'loss', label: 'CE Loss', kind: 'loss' },
        { id: 'out', label: 'Metrics', kind: 'output' }
      ],
      edges: [
        { from: 'raw', to: 'tok', label: 'docs' },
        { from: 'tok', to: 'enc', label: 'ids' },
        { from: 'enc', to: 'loss' },
        { from: 'enc', to: 'out' }
      ]
    })
    assert.equal(saved.version, 1)
    assert.equal(saved.nodes.length, 5)
    assert.equal(checkArchitectureCard(saved).ok, true)

    // Optimistic version conflict
    const conflict = saveArchitectureCard(root, { ...saved, title: 'Bad' }, 99)
    assert.match(conflict.error, /version conflict/)

    // Overlong description refused
    const tooLong = saveArchitectureCard(root, { ...saved, description: 'x'.repeat(130) }, 1)
    assert.match(tooLong.error, /limit 120/)

    // Arrange + archive/restore
    const arranged = arrangeArchitectureCard(saved)
    assert.equal(arranged.nodes.length, 5)
    assert.equal(setArchitectureArchived(root, 'pipe-main', true).archived, true)
    assert.equal(readArchitectureCard(root, 'pipe-main').archived, true)
    assert.equal(setArchitectureArchived(root, 'pipe-main', false).archived, false)
    assert.equal(listArchitectureCards(root).length, 1)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('auto-archive and active reference removal protection', () => {
  const root = makeTmp()
  try {
    setAutoArchive(root, true)
    saveArchitectureCard(root, {
      id: 'c1',
      title: 'Card 1',
      nodes: [{ id: 'a', label: 'A' }],
      edges: []
    })
    saveDesign(root, { id: 'd1', title: 'Design 1', status: 'active', architectures: ['c1'] })

    // Cannot delete while linked to active design
    assert.match(removeArchitectureCard(root, 'c1').error, /still referenced/)

    // Closing design auto-archives unshared card
    const closed = saveDesign(root, { id: 'd1', status: 'closed' })
    assert.deepEqual(closed.architectureOutcome.archived, ['c1'])
    assert.equal(readArchitectureCard(root, 'c1').archived, true)

    // Unreferenced card can be removed
    assert.equal(removeArchitectureCard(root, 'c1').removed, true)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('architecture prompts show only model design overview, 3–16 nodes, and 5-active archive guidance', () => {
  const design = fs.readFileSync(path.join(REPO, 'skills', 'research-design', 'SKILL.md'), 'utf8')
  const core = fs.readFileSync(path.join(REPO, 'skills', 'research-core', 'SKILL.md'), 'utf8')
  const setup = fs.readFileSync(path.join(REPO, 'src', 'setup', 'index.js'), 'utf8')
  for (const text of [design, core, setup]) {
    assert.match(text, /model design's structure\/overview/i)
    assert.match(text, /not implementation module inventories, file layout, or data-flow pipeline details/i)
    assert.match(text, /3–16 nodes/)
    assert.match(text, /At most 5 active/i)
    assert.match(text, /more than 3 are active, archive/i)
    assert.match(text, /rsteam arch archive --id <id>/)
  }
  assert.doesNotMatch(design, /Keep 3–8 nodes/)
  assert.match(design, /hard cap 200/)
  assert.match(core, /hard cap 200/)
  assert.match(setup, /architectureArchiveHint/)
  const reminder = fs.readFileSync(path.join(REPO, 'skills', 'research-core', 'SKILL.md'), 'utf8')
  assert.match(reminder, /rsteam reminder/)
})

test('architecture nodes accept 3–16 guidance and keep the 200-node hard cap', () => {
  assert.equal(ARCH_MAX_NODES, 200)
  assert.equal(ARCH_ACTIVE_MAX, 5)
  assert.equal(ARCH_ACTIVE_SOFT, 3)
  const root = makeTmp()
  try {
    const small = saveArchitectureCard(root, cardInput('small', 3))
    assert.equal(small.nodes.length, 3)
    assert.equal(small.error, undefined)
    const sixteen = saveArchitectureCard(root, cardInput('sixteen', 16))
    assert.equal(sixteen.nodes.length, 16)
    assert.equal(sixteen.error, undefined)
    const huge = saveArchitectureCard(root, cardInput('huge', 201))
    assert.equal(huge.nodes.length, 200)
    assert.equal(huge.error, undefined)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('architecture active limit: sixth card refused, updates allowed, restore refused at five, archive allowed', () => {
  const root = makeTmp()
  try {
    for (let i = 1; i <= 3; i += 1) {
      assert.equal(saveArchitectureCard(root, cardInput(`c${i}`)).error, undefined)
    }
    assert.equal(activeArchitectureCount(root), 3)
    assert.equal(architectureArchiveHint(root), '')

    assert.equal(saveArchitectureCard(root, cardInput('c4')).error, undefined)
    const hintAtFour = architectureArchiveHint(root)
    assert.match(hintAtFour, /4 active \(unarchived\) architecture cards/)
    assert.match(hintAtFour, /hard limit 5/)
    assert.match(hintAtFour, /rsteam arch archive --id <id>/)
    assert.doesNotMatch(hintAtFour, /blocked/)

    assert.equal(saveArchitectureCard(root, cardInput('c5')).error, undefined)
    assert.equal(activeArchitectureCount(root), 5)
    assert.match(architectureArchiveHint(root), /blocked until one is archived/)

    const sixth = saveArchitectureCard(root, cardInput('c6'))
    assert.match(sixth.error, /Cannot create architecture card "c6"/)
    assert.match(sixth.error, /limit of 5/)
    assert.match(sixth.error, /rsteam arch archive --id <id>/)
    assert.equal(readArchitectureCard(root, 'c6'), undefined)

    const updated = saveArchitectureCard(root, { ...cardInput('c5'), title: 'Updated fifth' }, 1)
    assert.equal(updated.error, undefined)
    assert.equal(updated.version, 2)
    assert.equal(updated.title, 'Updated fifth')

    assert.equal(setArchitectureArchived(root, 'c5', true).archived, true)
    assert.equal(activeArchitectureCount(root), 4)
    assert.equal(saveArchitectureCard(root, cardInput('c6')).error, undefined)
    assert.equal(activeArchitectureCount(root), 5)

    const archivedUpdate = saveArchitectureCard(root, { ...cardInput('c5'), title: 'Archived card updated' }, 2)
    assert.equal(archivedUpdate.error, undefined)
    assert.equal(archivedUpdate.archived, true)
    assert.equal(readArchitectureCard(root, 'c5').archived, true)

    const refusedRestore = setArchitectureArchived(root, 'c5', false)
    assert.match(refusedRestore.error, /Cannot restore architecture card "c5"/)
    assert.match(refusedRestore.error, /limit of 5/)
    assert.match(refusedRestore.error, /rsteam arch archive --id <id>/)
    assert.equal(readArchitectureCard(root, 'c5').archived, true)
    assert.equal(activeArchitectureCount(root), 5)

    assert.equal(setArchitectureArchived(root, 'c6', true).archived, true)
    assert.equal(activeArchitectureCount(root), 4)
    const restored = setArchitectureArchived(root, 'c5', false)
    assert.equal(restored.error, undefined)
    assert.equal(restored.archived, false)
    assert.equal(activeArchitectureCount(root), 5)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('architecture legacy workspaces with more than five active cards allow updates but refuse new or restored cards', () => {
  const root = makeTmp()
  try {
    const dir = path.join(root, '.research', 'architecture')
    fs.mkdirSync(dir, { recursive: true })
    const legacyCard = (id, archived) => ({
      id,
      title: id,
      description: `${id} legacy`,
      group: '架构',
      kind: 'method',
      archived,
      archivedAt: archived ? new Date().toISOString() : '',
      version: 1,
      updatedAt: new Date().toISOString(),
      canvas: { width: 520, height: 300 },
      nodes: [{ id: 'a', label: 'A', description: '', kind: 'module', x: 24, y: 24, w: 96, h: 42 }],
      edges: [],
      notes: []
    })
    for (let i = 1; i <= 6; i += 1) {
      fs.writeFileSync(path.join(dir, `legacy${i}.json`), `${JSON.stringify(legacyCard(`legacy${i}`, false), null, 2)}\n`, 'utf8')
    }
    fs.writeFileSync(path.join(dir, 'legacy-archived.json'), `${JSON.stringify(legacyCard('legacy-archived', true), null, 2)}\n`, 'utf8')

    assert.equal(activeArchitectureCount(root), 6)
    const hint = architectureArchiveHint(root)
    assert.match(hint, /6 active \(unarchived\) architecture cards/)
    assert.match(hint, /blocked until one is archived/)

    const updated = saveArchitectureCard(root, { ...cardInput('legacy1'), title: 'Legacy updated' }, 1)
    assert.equal(updated.error, undefined)
    assert.equal(updated.version, 2)
    assert.equal(updated.title, 'Legacy updated')

    const added = saveArchitectureCard(root, cardInput('new7'))
    assert.match(added.error, /limit of 5/)
    assert.match(added.error, /rsteam arch archive --id <id>/)
    assert.equal(activeArchitectureCount(root), 6)

    const archivedUpdate = saveArchitectureCard(root, { ...cardInput('legacy-archived') }, 1)
    assert.equal(archivedUpdate.error, undefined)
    assert.equal(archivedUpdate.archived, true)

    const restore = setArchitectureArchived(root, 'legacy-archived', false)
    assert.match(restore.error, /limit of 5/)
    assert.equal(setArchitectureArchived(root, 'legacy1', true).archived, true)
    assert.equal(activeArchitectureCount(root), 5)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('architecture CLI output reports archive hints in meta/text without changing data or counting dry-run cards', () => {
  const root = makeTmp()
  try {
    for (let i = 1; i <= 3; i += 1) {
      saveArchitectureCard(root, cardInput(`c${i}`))
    }
    const quiet = runCli(['arch', 'list', '--root', root, '--format', 'json'])
    assert.equal(quiet.status, 0)
    assert.equal(quiet.json.ok, true)
    assert.equal(quiet.json.data.length, 3)
    assert.equal(quiet.json.meta.architectureArchiveHint, undefined)

    saveArchitectureCard(root, cardInput('c4'))
    saveArchitectureCard(root, cardInput('c5'))
    const listed = runCli(['arch', 'list', '--root', root, '--format', 'json'])
    assert.equal(listed.status, 0)
    assert.ok(Array.isArray(listed.json.data))
    assert.equal(listed.json.data.length, 5)
    assert.equal(typeof listed.json.meta.architectureArchiveHint, 'string')
    assert.match(listed.json.meta.architectureArchiveHint, /5 active \(unarchived\)/)
    assert.match(listed.json.meta.architectureArchiveHint, /hard limit 5/)
    assert.match(listed.json.meta.architectureArchiveHint, /rsteam arch archive --id <id>/)

    const saveBlocked = runCli(['arch', 'save', '--root', root, '--format', 'json', '--stdin'], { input: JSON.stringify(cardInput('c6')) })
    assert.equal(saveBlocked.status, 3)
    assert.equal(saveBlocked.json.ok, false)
    assert.match(saveBlocked.json.error.message, /limit of 5/)
    assert.match(saveBlocked.json.error.message, /archive/i)
    assert.equal(readArchitectureCard(root, 'c6'), undefined)

    const drySave = runCli(['arch', 'save', '--root', root, '--format', 'json', '--dry-run', '--stdin'], { input: JSON.stringify(cardInput('c6')) })
    assert.equal(drySave.status, 0)
    assert.equal(drySave.json.ok, true)
    assert.equal(drySave.json.data.dryRun, true)
    assert.equal(readArchitectureCard(root, 'c6'), undefined)
    assert.equal(activeArchitectureCount(root), 5)
    assert.match(drySave.json.meta.architectureArchiveHint, /5 active \(unarchived\)/)

    const saveUpdate = runCli(['arch', 'save', '--root', root, '--format', 'json', '--stdin', '--expectedVersion', '1'], { input: JSON.stringify({ ...cardInput('c5'), title: 'CLI updated' }) })
    assert.equal(saveUpdate.status, 0)
    assert.match(saveUpdate.json.meta.architectureArchiveHint, /5 active \(unarchived\)/)

    const archived = runCli(['arch', 'archive', '--root', root, '--id', 'c5', '--format', 'json'])
    assert.equal(archived.status, 0)
    assert.equal(archived.json.data.archived, true)
    assert.match(archived.json.meta.architectureArchiveHint, /4 active \(unarchived\)/)

    const restored = runCli(['arch', 'restore', '--root', root, '--id', 'c5', '--format', 'json'])
    assert.equal(restored.status, 0)
    assert.equal(restored.json.data.archived, false)
    assert.match(restored.json.meta.architectureArchiveHint, /5 active \(unarchived\)/)

    const text = runCli(['arch', 'list', '--root', root, '--format', 'text'])
    assert.equal(text.status, 0)
    assert.match(text.stdout, /Archive hint: 5 active \(unarchived\) architecture cards/)
    assert.match(text.stdout, /rsteam arch archive --id <id>/)

    const archivedAgain = runCli(['arch', 'archive', '--root', root, '--id', 'c5', '--format', 'json'])
    assert.equal(archivedAgain.status, 0)
    assert.equal(activeArchitectureCount(root), 4)
    const c6 = runCli(['arch', 'save', '--root', root, '--format', 'json', '--stdin'], { input: JSON.stringify(cardInput('c6')) })
    assert.equal(c6.status, 0)
    assert.equal(activeArchitectureCount(root), 5)
    const refusedRestore = runCli(['arch', 'restore', '--root', root, '--id', 'c5', '--format', 'json'])
    assert.equal(refusedRestore.status, 3)
    assert.equal(refusedRestore.json.ok, false)
    assert.match(refusedRestore.json.error.message, /limit of 5/)
    assert.match(refusedRestore.json.error.message, /rsteam arch archive --id <id>/)
    assert.equal(readArchitectureCard(root, 'c5').archived, true)
    assert.equal(activeArchitectureCount(root), 5)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('CLI architecture guidance requires node descriptions and warns when they are missing', () => {
  const root = makeTmp()
  try {
    const design = fs.readFileSync(path.join(REPO, 'skills', 'research-design', 'SKILL.md'), 'utf8')
    const core = fs.readFileSync(path.join(REPO, 'skills', 'research-core', 'SKILL.md'), 'utf8')
    const setup = fs.readFileSync(path.join(REPO, 'src', 'setup', 'index.js'), 'utf8')
    assert.match(design, /every node.*concise `description`/i)
    assert.match(design, /required `description`/)
    for (const needle of ['Tokenized batch fed to the encoder', 'Maps input features to a latent representation', 'Cross-entropy objective used for training']) {
      assert.ok(design.includes(needle), `research-design example missing description: ${needle}`)
    }
    assert.match(core, /every node a concise `description`/i)
    assert.match(setup, /Give every node a concise/)
    assert.match(setup, /not only a label/)

    const noDesc = runCli(['arch', 'save', '--root', root, '--format', 'json', '--stdin'], { input: JSON.stringify(cardInput('needs-desc', 2)) })
    assert.equal(noDesc.status, 0, noDesc.stderr)
    assert.match(noDesc.json.meta.architectureDescriptionWarning, /n1, n2/)
    assert.match(noDesc.json.meta.architectureDescriptionWarning, /concise description/)

    const textSave = runCli(['arch', 'save', '--root', root, '--format', 'text', '--stdin'], { input: JSON.stringify(cardInput('needs-desc-2', 1)) })
    assert.equal(textSave.status, 0, textSave.stderr)
    assert.match(textSave.stdout, /Description warning: Missing node description for: n1/)

    const checked = runCli(['arch', 'check', '--root', root, '--id', 'needs-desc', '--format', 'json'])
    assert.equal(checked.status, 0, checked.stderr)
    assert.match(checked.json.meta.architectureDescriptionWarning, /n1, n2/)

    const described = {
      id: 'described', title: 'Described',
      nodes: [{ id: 'input', label: 'Input', kind: 'input', description: 'Tokens in' }], edges: []
    }
    const ok = runCli(['arch', 'save', '--root', root, '--format', 'json', '--stdin'], { input: JSON.stringify(described) })
    assert.equal(ok.status, 0, ok.stderr)
    assert.equal(ok.json.meta.architectureDescriptionWarning, undefined)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
