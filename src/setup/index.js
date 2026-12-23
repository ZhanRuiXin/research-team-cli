import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SKILLS_SRC = path.join(HERE, '..', '..', 'skills')

const BEGIN_MARKER = '<!-- rsteam:begin -->'
const END_MARKER = '<!-- rsteam:end -->'

const AGENTS_BLOCK = `${BEGIN_MARKER}
## Research Workspace Protocol (\`rsteam\`)

This repository uses \`.research/\` and \`runs/\` as the single authoritative state for research work (100% compatible with \`dsh-research-team-preset\`).

- **Start / Resume**: Run \`rsteam resume --compact\` before substantive work (read-only, zero side effects). Inspect only the specific work item you need via \`rsteam worklog get --id <id>\`.
- **Scheduler / Orchestrator**: Use \`rsteam next\` to inspect ready items, runnable approved experiments, review queues, and pending human gates. Use \`rsteam verify --item <id>\` before closing or handing off a deliverable.
- **Discovery**: Run \`rsteam --help\` or \`rsteam schema <resource.action>\` for exact flags. Non-TTY stdout is always JSON \`{ ok, data, error, meta }\`.
- **Exit-code routing**:
  - \`0\`: success
  - \`2\` (\`fix_input\`): fix arguments and retry
  - \`3\` (\`pause_and_review\`): version drift, conflict, or stop-rule rejection — stop blind edits, run \`rsteam resume\`, review/replan
  - \`4\` (\`human_approval\`): gated item acceptance or experiment approval — pause this branch and ask the human user to approve in terminal or \`rsteam ui\`
  - \`5\` (\`external_unavailable\`): Zotero/git unavailable — record the gap and use fallback
- **Provenance**: Set \`RSTEAM_ACTOR=<agent>\` (or \`--actor\`) so history and \`PROGRESS.md\` trace which agent acted.
- **Research discipline**: Never fabricate data, DOIs, numbers, or logs. Pre-register experiment decision rules with \`rsteam exp register\`; never treat an ETA as a hard timeout; check \`rsteam exp check-stop\` before stopping a live run. Keep \`docs/\` strictly for user-facing deliverables with lowercase ASCII slugs.
- **Skills**: Load stage skills from \`.agents/skills/\` on demand (\`research-core\`, \`research-design\`, \`research-experiment\`, \`research-literature\`, \`research-review\`, \`research-write\`).
${END_MARKER}`

const CLAUDE_POINTER = `${BEGIN_MARKER}
See @AGENTS.md for the shared research workspace rules (\`rsteam\`).
${END_MARKER}`

function upsertMarkedBlock(file, block, dryRun, updated, skipped, label) {
  const exists = fs.existsSync(file)
  let next
  if (!exists) {
    next = `${block}\n`
  } else {
    const current = fs.readFileSync(file, 'utf8')
    const start = current.indexOf(BEGIN_MARKER)
    const end = current.indexOf(END_MARKER)
    if (start !== -1 && end !== -1 && end >= start) {
      const replaced = `${current.slice(0, start)}${block}${current.slice(end + END_MARKER.length)}`
      if (replaced === current) {
        skipped.push(label)
        return
      }
      next = replaced
    } else if (label === 'CLAUDE.md' && current.includes('@AGENTS.md')) {
      skipped.push(label)
      return
    } else {
      const sep = current.endsWith('\n\n') ? '' : current.endsWith('\n') ? '\n' : '\n\n'
      next = `${current}${sep}${block}\n`
    }
  }
  if (!dryRun) {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, next, 'utf8')
  }
  updated.push(label)
}

function copySkillDir(srcDir, dstDir, { force, dryRun, updated, skipped, label }) {
  const srcFile = path.join(srcDir, 'SKILL.md')
  const dstFile = path.join(dstDir, 'SKILL.md')
  if (!fs.existsSync(srcFile)) return
  const srcContent = fs.readFileSync(srcFile, 'utf8')
  if (fs.existsSync(dstFile)) {
    const dstContent = fs.readFileSync(dstFile, 'utf8')
    if (dstContent === srcContent || !force) {
      skipped.push(label)
      return
    }
  }
  if (!dryRun) {
    fs.mkdirSync(dstDir, { recursive: true })
    fs.writeFileSync(dstFile, srcContent, 'utf8')
  }
  updated.push(label)
}

const GLOBAL_SKILL_DIRS = {
  shared: () => ({ dir: path.join(os.homedir(), '.agents', 'skills'), label: '~/.agents/skills' }),
  agy: () => ({ dir: path.join(os.homedir(), '.gemini', 'config', 'skills'), label: '~/.gemini/config/skills' }),
  codex: () => ({ dir: path.join(os.homedir(), '.codex', 'skills'), label: '~/.codex/skills' }),
  claude: () => ({ dir: path.join(os.homedir(), '.claude', 'skills'), label: '~/.claude/skills' })
}

export function setupWorkspace(root, { target = 'all', globalSkills = false, globalTarget = 'shared', skillsDir = '', force = false, dryRun = false } = {}) {
  if (!['all', 'agents', 'claude', 'skills'].includes(target)) {
    return { error: `Invalid target "${target}"; expected all, agents, claude, or skills.` }
  }
  const hasCustomDir = typeof skillsDir === 'string' && skillsDir.trim() !== ''
  if (!hasCustomDir && globalSkills && !Object.prototype.hasOwnProperty.call(GLOBAL_SKILL_DIRS, globalTarget)) {
    return { error: `Invalid globalTarget "${globalTarget}"; expected agy, codex, claude, or shared.` }
  }
  const updated = []
  const skipped = []

  if (target === 'all' || target === 'agents') {
    upsertMarkedBlock(path.join(root, 'AGENTS.md'), AGENTS_BLOCK, dryRun, updated, skipped, 'AGENTS.md')
  }
  if (target === 'all' || target === 'claude') {
    upsertMarkedBlock(path.join(root, 'CLAUDE.md'), CLAUDE_POINTER, dryRun, updated, skipped, 'CLAUDE.md')
  }

  let skillsBase
  let relPrefix
  if (hasCustomDir) {
    skillsBase = path.resolve(skillsDir.trim())
    relPrefix = skillsBase
  } else if (globalSkills) {
    const resolved = GLOBAL_SKILL_DIRS[globalTarget]()
    skillsBase = resolved.dir
    relPrefix = resolved.label
  } else {
    skillsBase = path.join(root, '.agents', 'skills')
    relPrefix = '.agents/skills'
  }

  if (fs.existsSync(SKILLS_SRC)) {
    const names = fs.readdirSync(SKILLS_SRC, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
    for (const name of names) {
      copySkillDir(
        path.join(SKILLS_SRC, name),
        path.join(skillsBase, name),
        { force, dryRun, updated, skipped, label: `${relPrefix}/${name}/SKILL.md` }
      )
    }
  }

  return { root, target, globalSkills, globalTarget, skillsDir: skillsBase, dryRun, updated, skipped }
}
