import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  arrangeArchitectureCard,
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
