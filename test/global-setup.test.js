import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(HERE, '..')
const BIN = path.join(ROOT, 'bin', 'rsteam.js')
const GLOBAL_BEGIN = '<!-- rsteam:global:begin -->'
const GLOBAL_END = '<!-- rsteam:global:end -->'

function makeTmp(prefix = 'rsteam-global-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

function isolatedEnv(fakeHome, overrides = {}) {
  const env = { ...process.env }
  delete env.CLAUDE_CONFIG_DIR
  delete env.CODEX_HOME
  delete env.HOME
  delete env.USERPROFILE
  return { ...env, HOME: fakeHome, USERPROFILE: fakeHome, CODEX_HOME: path.join(fakeHome, '.codex'), ...overrides }
}

function run(args, { cwd, env, input } = {}) {
  const res = spawnSync(process.execPath, [BIN, ...args], { cwd, env, input, encoding: 'utf8' })
  let json = null
  if (res.stdout && res.stdout.trim().startsWith('{')) {
    try {
      json = JSON.parse(res.stdout)
    } catch {}
  }
  return { status: res.status, stdout: res.stdout, stderr: res.stderr, json }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}

function snapshot(dir) {
  const out = {}
  const walk = (current) => {
    if (!fs.existsSync(current)) return
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) walk(full)
      else out[path.relative(dir, full)] = fs.readFileSync(full, 'utf8')
    }
  }
  walk(dir)
  return out
}

function commandsIn(value, found = []) {
  if (Array.isArray(value)) {
    for (const entry of value) commandsIn(entry, found)
  } else if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (key === 'command' && typeof child === 'string') found.push(child)
      else commandsIn(child, found)
    }
  }
  return found
}

function assertInstalledSkills(fakeHome, hostDir) {
  const names = fs.readdirSync(path.join(ROOT, 'skills'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
  assert.ok(names.includes('research-core'))
  for (const name of names) {
    const expected = fs.readFileSync(path.join(ROOT, 'skills', name, 'SKILL.md'), 'utf8')
    const installed = fs.readFileSync(path.join(fakeHome, hostDir, 'skills', name, 'SKILL.md'), 'utf8')
    assert.equal(installed, expected)
  }
  return names.length
}

test('global setup: dry-run and --no-hooks do not write unexpected files', () => {
  const fakeHome = makeTmp('rsteam-home-')
  const cwd = makeTmp('rsteam-cwd-')
  const env = isolatedEnv(fakeHome)
  try {
    const dry = run(['setup', '--global', '--host', 'all', '--dry-run'], { cwd, env })
    assert.equal(dry.status, 0, dry.stderr)
    assert.equal(dry.json.ok, true)
    assert.equal(dry.json.data.root, fakeHome)
    assert.deepEqual(dry.json.data.hosts, ['claude', 'codex', 'agy'])
    assert.equal(dry.json.data.dryRun, true)
    assert.equal(dry.json.data.updated.length, 6 * 3 + 3 + 3)
    assert.equal(fs.readdirSync(fakeHome).length, 0)
    assert.equal(fs.readdirSync(cwd).length, 0)

    const noHooks = run(['setup', '--global', '--host', 'codex', '--no-hooks'], { cwd, env })
    assert.equal(noHooks.status, 0, noHooks.stderr)
    assert.equal(noHooks.json.data.hooksConfigured, false)
    assert.equal(noHooks.json.data.updated.length, 6 + 1)
    assert.equal(fs.existsSync(path.join(fakeHome, '.codex', 'hooks.json')), false)
    assert.equal(fs.existsSync(path.join(fakeHome, '.codex', 'AGENTS.md')), true)
    assert.equal(fs.readdirSync(cwd).length, 0)
  } finally {
    fs.rmSync(fakeHome, { recursive: true, force: true })
    fs.rmSync(cwd, { recursive: true, force: true })
  }
})

test('global setup: keeps an existing skill unless --force, then refreshes it', () => {
  const fakeHome = makeTmp('rsteam-home-')
  const cwd = makeTmp('rsteam-cwd-')
  const env = isolatedEnv(fakeHome)
  const skillLabel = '~/.claude/skills/research-core/SKILL.md'
  const skillFile = path.join(fakeHome, '.claude', 'skills', 'research-core', 'SKILL.md')
  try {
    fs.mkdirSync(path.dirname(skillFile), { recursive: true })
    fs.writeFileSync(skillFile, 'custom local skill\n', 'utf8')
    const first = run(['setup', '--global', '--host', 'claude', '--no-hooks'], { cwd, env })
    assert.equal(first.status, 0, first.stderr)
    assert.ok(first.json.data.skipped.includes(skillLabel))
    assert.equal(fs.readFileSync(skillFile, 'utf8'), 'custom local skill\n')
    assert.equal(first.json.data.updated.length, 5 + 1)

    const second = run(['setup', '--global', '--host', 'claude', '--no-hooks', '--force'], { cwd, env })
    assert.equal(second.status, 0, second.stderr)
    assert.deepEqual(second.json.data.updated, [skillLabel])
    assert.equal(fs.readFileSync(skillFile, 'utf8'), fs.readFileSync(path.join(ROOT, 'skills', 'research-core', 'SKILL.md'), 'utf8'))
  } finally {
    fs.rmSync(fakeHome, { recursive: true, force: true })
    fs.rmSync(cwd, { recursive: true, force: true })
  }
})

test('global setup: installs all hosts, preserves existing config, and is idempotent', () => {
  const fakeHome = makeTmp('rsteam-home-')
  const cwd = makeTmp('rsteam-cwd-')
  const env = isolatedEnv(fakeHome)
  try {
    fs.mkdirSync(path.join(fakeHome, '.claude'), { recursive: true })
    fs.writeFileSync(path.join(fakeHome, '.claude', 'CLAUDE.md'), '# My Claude rules\n\nKeep this line.\n', 'utf8')
    writeJson(path.join(fakeHome, '.claude', 'settings.json'), {
      theme: 'dark',
      hooks: {
        SessionStart: [{ matcher: 'existing', hooks: [{ type: 'command', command: 'echo existing-claude' }] }],
        Stop: [{ hooks: [{ type: 'command', command: 'echo stop' }] }]
      }
    })
    fs.mkdirSync(path.join(fakeHome, '.codex'), { recursive: true })
    fs.writeFileSync(path.join(fakeHome, '.codex', 'AGENTS.md'), '# My Codex rules\n\nKeep this line.\n', 'utf8')
    writeJson(path.join(fakeHome, '.codex', 'hooks.json'), {
      description: 'my existing hooks',
      hooks: {
        SessionStart: [{ hooks: [{ type: 'command', command: 'echo existing-codex' }] }]
      }
    })
    fs.mkdirSync(path.join(fakeHome, '.gemini', 'config'), { recursive: true })
    fs.writeFileSync(path.join(fakeHome, '.gemini', 'config', 'AGENTS.md'), '# My Antigravity rules\n\nKeep this line.\n', 'utf8')
    writeJson(path.join(fakeHome, '.gemini', 'config', 'hooks.json'), {
      'my-hook': {
        SessionStart: [{ type: 'command', command: 'echo existing-agy' }]
      }
    })

    const first = run(['setup', '--global', '--host', 'all'], { cwd, env })
    assert.equal(first.status, 0, first.stderr)
    assert.equal(first.json.ok, true)
    assert.equal(first.json.data.hooksConfigured, true)
    const skillCount = fs.readdirSync(path.join(ROOT, 'skills'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).length
    assert.equal(first.json.data.updated.length, skillCount * 3 + 3 + 3)
    assertInstalledSkills(fakeHome, '.claude')
    assertInstalledSkills(fakeHome, '.codex')
    assertInstalledSkills(fakeHome, path.join('.gemini', 'config'))

    const ruleFiles = [
      ['.claude', 'CLAUDE.md', 'My Claude rules'],
      ['.codex', 'AGENTS.md', 'My Codex rules'],
      ['.gemini/config', 'AGENTS.md', 'My Antigravity rules']
    ]
    for (const [dir, name, oldText] of ruleFiles) {
      const text = fs.readFileSync(path.join(fakeHome, dir, name), 'utf8')
      assert.ok(text.includes(oldText), `${dir}/${name} lost existing content`)
      assert.ok(text.includes(GLOBAL_BEGIN) && text.includes(GLOBAL_END), `${dir}/${name} lacks the global marker block`)
      assert.equal(text.split(GLOBAL_BEGIN).length - 1, 1)
      assert.match(text, /rsteam resume --compact/)
      assert.match(text, /rsteam init --objective/)
      assert.match(text, /RSTEAM_HUMAN_APPROVAL/)
    }

    const claude = JSON.parse(fs.readFileSync(path.join(fakeHome, '.claude', 'settings.json'), 'utf8'))
    assert.equal(claude.theme, 'dark')
    assert.equal(claude.hooks.SessionStart.length, 2)
    assert.equal(claude.hooks.SessionStart[0].matcher, 'existing')
    assert.ok(commandsIn(claude.hooks.SessionStart).includes('echo existing-claude'))
    assert.deepEqual(commandsIn(claude.hooks.Stop), ['echo stop'])
    assert.ok(commandsIn(claude.hooks.SessionStart).includes('rsteam hook claude'))
    assert.deepEqual(commandsIn(claude.hooks.UserPromptSubmit), ['rsteam hook claude'])

    const codex = JSON.parse(fs.readFileSync(path.join(fakeHome, '.codex', 'hooks.json'), 'utf8'))
    assert.equal(codex.description, 'my existing hooks')
    assert.equal(codex.hooks.SessionStart.length, 2)
    assert.ok(commandsIn(codex.hooks.SessionStart).includes('echo existing-codex'))
    assert.ok(commandsIn(codex.hooks.SessionStart).includes('rsteam hook codex'))
    assert.deepEqual(commandsIn(codex.hooks.UserPromptSubmit), ['rsteam hook codex'])

    const agy = JSON.parse(fs.readFileSync(path.join(fakeHome, '.gemini', 'config', 'hooks.json'), 'utf8'))
    assert.ok(agy['my-hook'])
    assert.deepEqual(commandsIn(agy['my-hook']), ['echo existing-agy'])
    assert.ok(commandsIn(agy['rsteam-reminder'].SessionStart).includes('rsteam hook agy'))
    assert.ok(commandsIn(agy['rsteam-reminder'].PreInvocation).includes('rsteam hook agy'))

    const beforeSecond = snapshot(fakeHome)
    const second = run(['setup', '--global', '--host', 'all'], { cwd, env })
    assert.equal(second.status, 0, second.stderr)
    assert.equal(second.json.data.updated.length, 0)
    assert.equal(second.json.data.skipped.length, skillCount * 3 + 3 + 3)
    assert.deepEqual(snapshot(fakeHome), beforeSecond)
    assert.equal(fs.readdirSync(cwd).length, 0)
  } finally {
    fs.rmSync(fakeHome, { recursive: true, force: true })
    fs.rmSync(cwd, { recursive: true, force: true })
  }
})

test('global setup: CODEX_HOME relocation and active AGENTS.override.md are respected', () => {
  const fakeHome = makeTmp('rsteam-home-')
  const codexHome = path.join(fakeHome, 'custom-codex')
  const cwd = makeTmp('rsteam-cwd-')
  try {
    fs.mkdirSync(codexHome, { recursive: true })
    fs.writeFileSync(path.join(codexHome, 'AGENTS.override.md'), '# Existing override\n\nKeep this.\n', 'utf8')
    const env = isolatedEnv(fakeHome, { CODEX_HOME: codexHome })
    const res = run(['setup', '--global', '--host', 'codex'], { cwd, env })
    assert.equal(res.status, 0, res.stderr)
    assert.equal(res.json.data.targets[0].ruleFile, path.join(codexHome, 'AGENTS.override.md'))
    const text = fs.readFileSync(path.join(codexHome, 'AGENTS.override.md'), 'utf8')
    assert.ok(text.includes('Existing override') && text.includes(GLOBAL_BEGIN))
    assert.equal(fs.existsSync(path.join(codexHome, 'AGENTS.md')), false)
    assert.equal(fs.existsSync(path.join(codexHome, 'skills', 'research-core', 'SKILL.md')), true)
    assert.equal(fs.existsSync(path.join(codexHome, 'hooks.json')), true)
    assert.equal(fs.existsSync(path.join(fakeHome, '.codex')), false)
  } finally {
    fs.rmSync(fakeHome, { recursive: true, force: true })
    fs.rmSync(cwd, { recursive: true, force: true })
  }
})

test('global setup: conflicts and invalid JSON abort before any host files are written', () => {
  const fakeHome = makeTmp('rsteam-home-')
  const cwd = makeTmp('rsteam-cwd-')
  try {
    const agyConfig = path.join(fakeHome, '.gemini', 'config', 'hooks.json')
    writeJson(agyConfig, { 'rsteam-reminder': { SessionStart: [{ type: 'command', command: 'echo custom' }] } })
    const beforeAgy = snapshot(fakeHome)
    const conflict = run(['setup', '--global', '--host', 'all'], { cwd, env: isolatedEnv(fakeHome) })
    assert.notEqual(conflict.status, 0)
    assert.equal(conflict.json.ok, false)
    assert.match(conflict.json.error.message, /rsteam-reminder.*differs/)
    assert.deepEqual(snapshot(fakeHome), beforeAgy)
    assert.equal(fs.existsSync(path.join(fakeHome, '.claude')), false)
    assert.equal(fs.existsSync(path.join(fakeHome, '.codex')), false)
    assert.equal(fs.existsSync(path.join(fakeHome, '.gemini', 'config', 'skills')), false)
  } finally {
    fs.rmSync(fakeHome, { recursive: true, force: true })
  }

  const badHome = makeTmp('rsteam-home-')
  try {
    const settings = path.join(badHome, '.claude', 'settings.json')
    fs.mkdirSync(path.dirname(settings), { recursive: true })
    fs.writeFileSync(settings, '{ not valid json\n', 'utf8')
    const beforeBad = snapshot(badHome)
    const badJson = run(['setup', '--global', '--host', 'claude'], { cwd, env: isolatedEnv(badHome) })
    assert.notEqual(badJson.status, 0)
    assert.match(badJson.json.error.message, /not valid JSON/)
    assert.deepEqual(snapshot(badHome), beforeBad)
    assert.equal(fs.existsSync(path.join(badHome, '.claude', 'CLAUDE.md')), false)
    assert.equal(fs.existsSync(path.join(badHome, '.claude', 'skills')), false)
  } finally {
    fs.rmSync(badHome, { recursive: true, force: true })
  }

  const emptyHome = makeTmp('rsteam-home-')
  try {
    const env = isolatedEnv(emptyHome)
    const missingGlobal = run(['setup', '--host', 'codex'], { cwd, env })
    assert.equal(missingGlobal.status, 2)
    assert.match(missingGlobal.json.error.message, /must be combined with `--global`/)
    const mixed = run(['setup', '--global', '--host', 'codex', '--target', 'all'], { cwd, env })
    assert.equal(mixed.status, 2)
    assert.match(mixed.json.error.message, /must be combined only with --global/)
    assert.equal(fs.readdirSync(emptyHome).length, 0)
  } finally {
    fs.rmSync(emptyHome, { recursive: true, force: true })
    fs.rmSync(cwd, { recursive: true, force: true })
  }
})

test('global reminder hooks stay silent and cache-free outside an initialized workspace', () => {
  const workspace = makeTmp('rsteam-empty-')
  const stateDir = makeTmp('rsteam-state-')
  const fakeHome = makeTmp('rsteam-home-')
  try {
    const env = { ...isolatedEnv(fakeHome), RSTEAM_REMINDER_STATE_DIR: stateDir }
    for (const host of ['claude', 'codex']) {
      for (const event of ['SessionStart', 'UserPromptSubmit']) {
        const res = run(['hook', host], {
          cwd: workspace,
          env,
          input: JSON.stringify({
            session_id: `${host}-silent-${event}`,
            cwd: workspace,
            hook_event_name: event,
            source: 'startup',
            prompt: 'continue'
          })
        })
        assert.equal(res.status, 0, res.stderr)
        assert.equal(res.stdout, '')
        assert.equal(res.stderr, '')
      }
    }
    for (const event of ['SessionStart', 'PreInvocation']) {
      const res = run(['hook', 'agy'], {
        cwd: workspace,
        env,
        input: JSON.stringify({
          conversationId: `agy-silent-${event}`,
          workspacePaths: [workspace],
          hookEventName: event
        })
      })
      assert.equal(res.status, 0, res.stderr)
      assert.equal(res.stdout, '{}\n')
      assert.equal(res.stderr, '')
    }
    assert.equal(fs.readdirSync(stateDir).length, 0)
    assert.equal(fs.existsSync(path.join(workspace, '.research')), false)
    assert.equal(fs.readdirSync(workspace).length, 0)
    assert.equal(fs.readdirSync(fakeHome).length, 0)
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true })
    fs.rmSync(stateDir, { recursive: true, force: true })
    fs.rmSync(fakeHome, { recursive: true, force: true })
  }
})

test('global skill trigger covers starting from a new repository', () => {
  const text = fs.readFileSync(path.join(ROOT, 'skills', 'research-core', 'SKILL.md'), 'utf8')
  assert.match(text, /Use when the user asks to start, resume, or continue a research workflow with rsteam/)
  assert.match(text, /including a new repository without \.research\//)
  assert.match(text, /does not exist and the user explicitly asks to start/)
  assert.match(text, /run `rsteam init --objective/)
  assert.match(text, /Do not initialize for ordinary coding/)
})
