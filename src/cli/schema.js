import { SCHEMA_VERSION } from './io.js'

/**
 * Single source of truth for CLI command metadata, progressive help, and
 * `rsteam schema` JSON introspection.
 */
export const COMMAND_REGISTRY = {
  init: {
    tier: 'write',
    summary: 'Bootstrap .research/worklog/plan.json and git repository (idempotent, never commits)',
    flags: {
      objective: { type: 'string', description: 'One-line project objective' }
    },
    example: 'rsteam init --objective "Evaluate sparse attention on long-context QA"'
  },
  resume: {
    tier: 'read',
    summary: 'Single-call read-only context brief (plan, open items, run queue, recent logs, pending human gates)',
    flags: {
      compact: { type: 'boolean', description: 'Omit verbose fields for tight context budgets' },
      since: { type: 'string', description: 'ISO 8601 timestamp filter for progress/decisions/evidence' },
      item: { type: 'string', description: 'Include full detail of one work item' }
    },
    example: 'rsteam resume --compact'
  },
  state: {
    tier: 'read',
    summary: 'Full workspace state matching DSH research_state (worklog, runs, designs, architectures, progress)',
    flags: {},
    example: 'rsteam state'
  },
  next: {
    tier: 'read',
    summary: 'ACP/Orchestrator dispatch view (ready items, ready runs, resource gaps, review/human queues)',
    flags: {
      role: { type: 'string', description: 'Filter items by owner role' },
      resource: { type: 'string', description: 'Filter runs/shortfalls by resource key' }
    },
    example: 'rsteam next --resource gpu:0'
  },
  reminder: {
    tier: 'read',
    summary: 'Short read-only project reminder for host injection (objective, open work, human gates, next actions, state fingerprint)',
    flags: {
      since: { type: 'string', description: 'Previous fingerprint; when it matches, data.text is empty and unchanged=true' },
      'max-chars': { type: 'integer', description: 'Maximum reminder text length (200-8000, default 1600)' }
    },
    example: 'rsteam reminder --format text'
  },
  hook: {
    summary: 'Host lifecycle adapter for reminder injection (reads one hook event JSON on stdin; only a per-session cache outside the workspace is written)',
    actions: {
      claude: {
        tier: 'read',
        summary: 'Claude Code SessionStart/UserPromptSubmit hook: emit additionalContext on state change or heartbeat',
        flags: {
          force: { type: 'boolean', description: 'Inject even when the cached fingerprint is unchanged' },
          heartbeat: { type: 'integer', description: 'Inject at least every N UserPromptSubmit events when state is unchanged (0 disables; default 6)' },
          'max-chars': { type: 'integer', description: 'Maximum reminder text length (200-8000, default 1600)' }
        }
      },
      codex: {
        tier: 'read',
        summary: 'Codex SessionStart/UserPromptSubmit hook: emit additionalContext on state change or heartbeat',
        flags: {
          force: { type: 'boolean', description: 'Inject even when the cached fingerprint is unchanged' },
          heartbeat: { type: 'integer', description: 'Inject at least every N UserPromptSubmit events when state is unchanged (0 disables; default 6)' },
          'max-chars': { type: 'integer', description: 'Maximum reminder text length (200-8000, default 1600)' }
        }
      },
      agy: {
        tier: 'read',
        summary: 'Antigravity SessionStart/PreInvocation hook: emit injectSteps on state change or heartbeat',
        flags: {
          force: { type: 'boolean', description: 'Inject even when the cached fingerprint is unchanged' },
          heartbeat: { type: 'integer', description: 'Inject at least every N PreInvocation events when state is unchanged (0 disables; default 0)' },
          'max-chars': { type: 'integer', description: 'Maximum reminder text length (200-8000, default 1600)' }
        }
      }
    }
  },
  verify: {
    tier: 'read',
    summary: 'Verification packet (scope check, docs naming, deliverable existence, linked arch audits)',
    flags: {
      item: { type: 'string', description: 'Work item id to verify' },
      role: { type: 'string', description: 'Override role for write-envelope check' },
      base: { type: 'string', description: 'Git base ref for diff scope check' },
      head: { type: 'string', description: 'Git head ref (default HEAD)' },
      paths: { type: 'array', items: { type: 'string' }, description: 'Explicit repo-relative changed paths' },
      allow: { type: 'array', items: { type: 'string' }, description: 'Single-researcher explicit allowed path prefixes (Research Mode)' }
    },
    example: 'rsteam verify --item exp-01 --base main --head HEAD'
  },
  setup: {
    tier: 'write',
    summary: 'Install project rules/skills, or with --global --host <host> install user-level skills, a global router rule, and reminder hooks for a host',
    flags: {
      target: { type: 'string', enum: ['all', 'agents', 'claude', 'skills'], description: 'Target rule files or skills only (default all)' },
      global: { type: 'boolean', description: 'Install skills into a global directory instead of the project' },
      'global-target': { type: 'string', enum: ['agy', 'codex', 'claude', 'shared'], description: 'Global skills target when --global is set (default shared ~/.agents/skills)' },
      'skills-dir': { type: 'string', description: 'Explicit directory to install skills into (overrides --global and project default)' },
      host: { type: 'string', enum: ['claude', 'codex', 'agy', 'all'], description: 'With --global: configure this host at user scope (skills, global rule, merged reminder hook)' },
      hooks: { type: 'boolean', description: 'With --global --host: false (--no-hooks) skips host hook configuration' },
      force: { type: 'boolean', description: 'Overwrite existing skill files' }
    },
    example: 'rsteam setup --global --host codex'
  },
  ui: {
    tier: 'read',
    summary: 'Start standalone local web dashboard (127.0.0.1) for worklog, runs, architecture canvas & human gates',
    flags: {
      port: { type: 'integer', description: 'Port to bind (default 3847)' },
      host: { type: 'string', description: 'Loopback host (default 127.0.0.1)' },
      'no-browser': { type: 'boolean', description: 'Do not auto-open the system browser' }
    },
    example: 'rsteam ui --port 3847'
  },
  schema: {
    tier: 'read',
    summary: 'Emit versioned JSON schema for any resource or resource.action',
    flags: {},
    example: 'rsteam schema exp.register'
  },
  worklog: {
    summary: 'Manage plan, gated/internal work items, claims, gates, progress log, and decision mode',
    actions: {
      init: { tier: 'write', summary: 'Initialize .research/worklog/plan.json', flags: { objective: { type: 'string' } } },
      plan: { tier: 'write', summary: 'Read or patch plan objective/milestone/milestones/next', flags: { objective: { type: 'string' }, milestone: { type: 'string' }, milestones: { type: 'array' }, next: { type: 'string' } } },
      list: { tier: 'read', summary: 'List plan, items, status counts, designs, recent decisions', flags: {} },
      get: { tier: 'read', summary: 'Get full record for one work item', flags: { id: { type: 'string', required: true } } },
      update: { tier: 'write', summary: 'Create or update a work item (cannot self-close gated items as done or enter in_progress)', flags: { id: { type: 'string', required: true }, title: { type: 'string' }, owner: { type: 'string' }, status: { type: 'string', enum: ['todo', 'in_progress', 'in_review', 'blocked', 'done', 'canceled'] }, kind: { type: 'string', enum: ['gated', 'internal'] }, parent: { type: 'string' }, next: { type: 'string' }, blocked: { type: 'string' }, reason: { type: 'string' }, summary: { type: 'string' }, base: { type: 'string' }, head: { type: 'string' }, evidence: { type: 'array' }, checklist: { type: 'array' }, deliverables: { type: 'array' }, architectures: { type: 'array' } } },
      claim: { tier: 'write', summary: 'Claim a work item as owner and move to in_progress', flags: { id: { type: 'string', required: true }, owner: { type: 'string', required: true }, takeover: { type: 'boolean' } } },
      gate: { tier: 'write', summary: 'Submit a gated item to in_review with evidence or noted checklist', flags: { id: { type: 'string', required: true }, summary: { type: 'string' }, base: { type: 'string' }, head: { type: 'string' }, evidence: { type: 'array' }, checklist: { type: 'array' }, next: { type: 'string' } } },
      note: { tier: 'write', summary: 'Append one English line to .research/worklog/PROGRESS.md', flags: { note: { type: 'string', required: true }, id: { type: 'string' }, by: { type: 'string' } } },
      progress: { tier: 'read', summary: 'Read trailing PROGRESS.md lines', flags: { limit: { type: 'integer' } } },
      'decision-mode': { tier: 'read', summary: 'Read current blocked decision mode (human|advisor); change via human-only `rsteam config decision-mode`', flags: {} }
    }
  },
  exp: {
    summary: 'Manage experiment manifests, pipeline policy, queue readiness, and pre-registered stop checks',
    actions: {
      policy: { tier: 'write', summary: 'Read or patch pipeline policy (requires current revision)', flags: { revision: { type: 'integer' }, objective: { type: 'string' }, constraints: { type: 'string' }, resource: { type: 'string' }, queueDepth: { type: 'integer' } } },
      list: { tier: 'read', summary: 'List all open runs first, then finished history, plus pipeline summary', flags: {} },
      get: { tier: 'read', summary: 'Read raw manifest.json for one run', flags: { run: { type: 'string', required: true } } },
      register: { tier: 'write', summary: 'Register a pre-registered experiment run manifest', flags: { run: { type: 'string', required: true }, question: { type: 'string' }, hypothesis: { type: 'string' }, decisionRule: { type: 'string' }, seeds: { type: 'string' }, budget: { type: 'string' }, resource: { type: 'string' }, priority: { type: 'integer' }, dependsOn: { type: 'array' }, candidate: { type: 'string' }, stage: { type: 'string' }, modelKind: { type: 'string' }, budgetSource: { type: 'string' }, budgetEvidence: { type: 'string' }, hardLimitSeconds: { type: 'integer' }, owner: { type: 'string' }, blocker: { type: 'string' }, eta: { type: 'string' }, architectures: { type: 'array' } } },
      prepare: { tier: 'write', summary: 'Update readiness checks (codeReady/configReady/launcherReady/reviewReady), ETA, blocker, or architecture pins', flags: { run: { type: 'string', required: true }, codeReady: { type: 'boolean' }, configReady: { type: 'boolean' }, launcherReady: { type: 'boolean' }, reviewReady: { type: 'boolean' }, owner: { type: 'string' }, eta: { type: 'string' }, blocker: { type: 'string' }, architectures: { type: 'array' } } },
      'check-start': { tier: 'read', summary: 'Check whether an approved run is eligible to start (no side effects)', flags: { run: { type: 'string', required: true } } },
      'check-stop': { tier: 'read', summary: 'Check whether a running job may be deliberately stopped (never kills processes)', flags: { run: { type: 'string', required: true }, stopKind: { type: 'string', enum: ['budget', 'scientific', 'fault', 'user'], required: true }, reason: { type: 'string', required: true }, evidence: { type: 'string', required: true } } },
      start: { tier: 'write', summary: 'Record a real launch (running + startedAt)', flags: { run: { type: 'string', required: true }, startedAt: { type: 'string' }, reconcile: { type: 'boolean' }, evidence: { type: 'string' } } },
      finish: { tier: 'write', summary: 'Close a run as completed, stopped, or failed with evidence', flags: { run: { type: 'string', required: true }, state: { type: 'string', enum: ['completed', 'stopped', 'failed'], required: true }, reason: { type: 'string' }, evidence: { type: 'string' }, stopKind: { type: 'string' }, startedAt: { type: 'string' }, finishedAt: { type: 'string' } } },
      cancel: { tier: 'write', summary: 'Withdraw an unstarted run into terminal canceled state', flags: { run: { type: 'string', required: true }, reason: { type: 'string' } } },
      reject: { tier: 'human', summary: 'Reject a pending run approval (human-only)', flags: { run: { type: 'string', required: true } } }
    }
  },
  arch: {
    summary: 'Manage dagre-laid-out architecture cards under .research/architecture/ (show only the model-design overview; give every node a concise description)',
    actions: {
      list: { tier: 'read', summary: 'List architecture cards', flags: {} },
      get: { tier: 'read', summary: 'Read one architecture card', flags: { id: { type: 'string', required: true } } },
      save: { tier: 'write', summary: 'Create or update an architecture card (give every node a concise description up to 120 characters; pass --input/--input-file/--stdin and expectedVersion)', flags: { id: { type: 'string' }, expectedVersion: { type: 'integer' } } },
      check: { tier: 'read', summary: 'Audit layout numerically (overlaps, tight gaps, outside canvas, crossings, edge-node hits)', flags: { id: { type: 'string', required: true } } },
      arrange: { tier: 'write', summary: 'Re-layout card automatically and audit', flags: { id: { type: 'string', required: true } } },
      archive: { tier: 'write', summary: 'Archive card without deleting', flags: { id: { type: 'string', required: true } } },
      restore: { tier: 'write', summary: 'Restore an archived card', flags: { id: { type: 'string', required: true } } },
      remove: { tier: 'destructive', summary: 'Remove unreferenced architecture card', flags: { id: { type: 'string', required: true }, confirm: { type: 'boolean' } } }
    }
  },
  decision: {
    summary: 'Append or list dated decisions in .research/decisions.jsonl',
    actions: {
      append: { tier: 'write', summary: 'Append one decision entry', flags: { decision: { type: 'string', required: true }, reason: { type: 'string' }, commit: { type: 'string' }, by: { type: 'string' } } },
      list: { tier: 'read', summary: 'List recent decisions', flags: { limit: { type: 'integer' } } }
    }
  },
  evidence: {
    summary: 'Append or list claim-source-locator evidence entries in .research/evidence.jsonl',
    actions: {
      append: { tier: 'write', summary: 'Append one evidence entry', flags: { claim: { type: 'string', required: true }, source: { type: 'string' }, locator: { type: 'string' }, strength: { type: 'string', enum: ['strong', 'moderate', 'weak'] }, by: { type: 'string' } } },
      list: { tier: 'read', summary: 'List recent evidence entries', flags: { limit: { type: 'integer' } } }
    }
  },
  design: {
    summary: 'Manage machine design records under .research/designs/ and docs/design/<id>.md',
    actions: {
      list: { tier: 'read', summary: 'List all designs', flags: {} },
      get: { tier: 'read', summary: 'Get one design record', flags: { id: { type: 'string', required: true } } },
      save: { tier: 'write', summary: 'Create or update design record (creates docs/design/<id>.md if missing)', flags: { id: { type: 'string', required: true }, title: { type: 'string' }, question: { type: 'string' }, hypotheses: { type: 'array' }, metrics: { type: 'array' }, budget: { type: 'string' }, status: { type: 'string' }, architectures: { type: 'array' }, doc: { type: 'string' } } }
    }
  },
  scope: {
    summary: 'Check role write envelopes or explicit --allow prefixes, plus docs/ naming warnings',
    actions: {
      check: {
        tier: 'read',
        summary: 'Validate changed files or git diff against a role envelope, or against explicit --allow prefixes',
        flags: {
          role: { type: 'string', description: 'Team-mode role (required unless --allow is given)' },
          allow: { type: 'array', description: 'Explicit project-relative path prefixes for single-researcher Research Mode' },
          paths: { type: 'array' },
          base: { type: 'string' },
          head: { type: 'string' }
        }
      }
    }
  },
  lit: {
    summary: 'Manage project reading list (.research/literature.json & <KEY>.md)',
    actions: {
      list: { tier: 'read', summary: 'List categories, entries, and notes', flags: {} },
      get: { tier: 'read', summary: 'Get one entry by 8-char Zotero key', flags: { key: { type: 'string', required: true } } },
      category: { tier: 'write', summary: 'Create or rename a reading-list category', flags: { id: { type: 'string' }, label: { type: 'string', required: true } } },
      'remove-category': { tier: 'destructive', summary: 'Remove a category', flags: { id: { type: 'string', required: true } } },
      add: { tier: 'write', summary: 'Add or update a paper entry', flags: { key: { type: 'string', required: true }, category: { type: 'string' }, title: { type: 'string', required: true }, authors: { type: 'array' }, year: { type: 'integer' }, note: { type: 'string' } } },
      remove: { tier: 'destructive', summary: 'Remove a paper entry', flags: { key: { type: 'string', required: true } } }
    }
  },
  zotero: {
    summary: 'Access Zotero local API (reads unauthenticated; writes cached or via RSTEAM_ZOTERO_API_KEY)',
    actions: {
      status: { tier: 'read', summary: 'Check Zotero reachability and server id', flags: {} },
      search: { tier: 'read', summary: 'Search items', flags: { query: { type: 'string' }, limit: { type: 'integer' }, offset: { type: 'integer' }, itemType: { type: 'string' }, tag: { type: 'string' }, collection: { type: 'string' }, qmode: { type: 'string' }, sort: { type: 'string' } } },
      item: { tier: 'read', summary: 'Read one item by key/ref', flags: { ref: { type: 'string', required: true }, children: { type: 'boolean' } } },
      annotations: { tier: 'read', summary: 'Read PDF annotations for an item', flags: { ref: { type: 'string', required: true } } },
      fulltext: { tier: 'read', summary: 'Read indexed full text for an attachment', flags: { ref: { type: 'string', required: true } } },
      file: { tier: 'read', summary: 'Resolve local file path for an attachment', flags: { ref: { type: 'string', required: true } } },
      export: { tier: 'read', summary: 'Export BibTeX/BibLaTeX/RIS/CSL-JSON', flags: { ref: { type: 'string' }, add: { type: 'array' }, format: { type: 'string', enum: ['bibtex', 'biblatex', 'ris', 'csljson'] } } },
      fields: { tier: 'read', summary: 'List valid fields for an item type', flags: { itemType: { type: 'string' } } },
      'tag-list': { tier: 'read', summary: 'List library tags', flags: { limit: { type: 'integer' } } },
      'collection-list': { tier: 'read', summary: 'List collections', flags: {} },
      'collection-items': { tier: 'read', summary: 'List items in a collection', flags: { collection: { type: 'string' }, limit: { type: 'integer' }, offset: { type: 'integer' } } },
      searches: { tier: 'read', summary: 'List saved searches', flags: {} },
      'saved-search-items': { tier: 'read', summary: 'List items of a saved search', flags: { searchKey: { type: 'string' }, limit: { type: 'integer' }, offset: { type: 'integer' } } },
      trash: { tier: 'read', summary: 'List trashed items', flags: { limit: { type: 'integer' } } },
      log: { tier: 'read', summary: 'Read recent .research/library-log.jsonl writes', flags: { limit: { type: 'integer' } } },
      create: { tier: 'write', summary: 'Create Zotero item(s) via --input/--stdin', flags: { data: { type: 'object' } } },
      update: { tier: 'write', summary: 'Patch item fields under version check', flags: { ref: { type: 'string', required: true }, fields: { type: 'object' } } },
      attach: { tier: 'write', summary: 'Three-phase upload local file attachment', flags: { ref: { type: 'string', required: true }, filePath: { type: 'string', required: true }, name: { type: 'string' } } },
      note: { tier: 'write', summary: 'Create child note from markdown', flags: { ref: { type: 'string', required: true }, markdown: { type: 'string', required: true }, add: { type: 'array' } } },
      'note-update': { tier: 'write', summary: 'Update child note markdown', flags: { ref: { type: 'string', required: true }, markdown: { type: 'string', required: true } } },
      'note-delete': { tier: 'destructive', summary: 'Delete child note (requires --confirm)', flags: { ref: { type: 'string', required: true }, confirm: { type: 'boolean' } } },
      tags: { tier: 'write', summary: 'Add/remove item tags under version check', flags: { ref: { type: 'string', required: true }, add: { type: 'array' }, remove: { type: 'array' } } },
      'tag-delete': { tier: 'destructive', summary: 'Delete tag (requires --confirm)', flags: { name: { type: 'string', required: true }, confirm: { type: 'boolean' } } },
      collections: { tier: 'write', summary: 'Add/remove item collection memberships', flags: { ref: { type: 'string', required: true }, add: { type: 'array' }, remove: { type: 'array' } } },
      collection: { tier: 'write', summary: 'Ensure a collection exists', flags: { name: { type: 'string', required: true }, parent: { type: 'string' } } },
      'collection-update': { tier: 'write', summary: 'Rename or move a collection', flags: { collection: { type: 'string', required: true }, fields: { type: 'object' } } },
      'collection-delete': { tier: 'destructive', summary: 'Delete collection (requires --confirm)', flags: { collection: { type: 'string', required: true }, confirm: { type: 'boolean' } } },
      delete: { tier: 'destructive', summary: 'Move item to trash (requires --confirm)', flags: { ref: { type: 'string', required: true }, confirm: { type: 'boolean' } } },
      restore: { tier: 'write', summary: 'Restore item from trash', flags: { ref: { type: 'string', required: true } } },
      'save-search': { tier: 'write', summary: 'Create saved search', flags: { name: { type: 'string', required: true }, conditions: { type: 'array' } } },
      'delete-saved-search': { tier: 'destructive', summary: 'Delete saved search (requires --confirm)', flags: { searchKey: { type: 'string', required: true }, confirm: { type: 'boolean' } } },
      'fulltext-put': { tier: 'write', summary: 'Put indexed full text for attachment', flags: { ref: { type: 'string', required: true }, text: { type: 'string', required: true } } }
    }
  },
  migrate: {
    summary: 'Migrate pre-0.4 markdown worklog/ into .research/ JSON store',
    actions: {
      scan: { tier: 'read', summary: 'Inspect legacy worklog/ and schema version', flags: {} },
      plan: { tier: 'read', summary: 'Dry-run migration plan (no writes)', flags: {} },
      apply: { tier: 'write', summary: 'Backup and import legacy files (requires --confirm)', flags: { confirm: { type: 'boolean', required: true } } },
      verify: { tier: 'read', summary: 'Verify migrated store against report', flags: {} },
      rollback: { tier: 'destructive', summary: 'Restore pre-migration JSON snapshot (requires --confirm)', flags: { confirm: { type: 'boolean', required: true }, backup: { type: 'string' } } }
    }
  },
  approve: {
    summary: '[human-only] Accept/return gated items or approve/reject experiments',
    actions: {
      item: { tier: 'human', summary: 'Accept or return a gated in_review item', flags: { decision: { type: 'string', enum: ['accept', 'return'], required: true }, reason: { type: 'string' } } },
      exp: { tier: 'human', summary: 'Approve or reject a pending experiment run', flags: { decision: { type: 'string', enum: ['approved', 'rejected'], required: true } } }
    }
  },
  config: {
    summary: 'Read workspace settings; mutating settings is [human-only]',
    actions: {
      get: { tier: 'read', summary: 'Read approval mode, decision mode, and architecture auto-archive setting', flags: {} },
      approval: { tier: 'human', summary: 'Set experiment approval mode (required|auto)', flags: {} },
      'decision-mode': { tier: 'human', summary: 'Set blocked decision mode (human|advisor)', flags: {} },
      'arch-auto': { tier: 'human', summary: 'Set architecture auto-archive (on|off)', flags: {} }
    }
  }
}

export function renderTopHelp() {
  const lines = [
    'rsteam (research-team-cli) — Universal Agent-Native research workspace CLI',
    '',
    'Usage: rsteam <command> [action] [options]',
    '',
    'Core workflow:',
    '  init        Bootstrap .research/ and git repository',
    '  resume      Single-call read-only context brief',
    '  reminder    Short read-only reminder for host injection',
  '  hook        Host lifecycle adapters for reminder injection (claude, codex, agy)',
    '  state       Full workspace state (DSH compatible)',
    '  next        ACP / Orchestrator dispatch view',
    '  verify      Verification packet (scope, naming, deliverables, arch)',
  '  setup       Install project rules/skills or global host setup',
    '  ui          Launch local web dashboard (127.0.0.1)',
    '  schema      Versioned JSON schema introspection',
    '',
    'Resources:',
    '  worklog     Plan, gated/internal items, claims, gates, progress log',
    '  exp         Experiment policy, registration, queue, start/stop/finish',
    '  arch        Architecture cards (dagre layout, audit, archive)',
    '  design      Design records & docs/design/<id>.md',
    '  decision    Append-only decision log',
    '  evidence    Claim -> source -> locator evidence log',
    '  scope       Role write-envelope or --allow prefixes & docs/ naming checks',
    '  lit         Project reading list (.research/literature.json)',
    '  zotero      Zotero local API (reads & authorized writes)',
    '  migrate     Pre-0.4 markdown worklog migration',
    '',
    'Human gates (interactive terminal or `rsteam ui` only):',
    '  approve     Accept/return gated items or approve/reject runs',
    '  config      Read settings; change approval/decision/arch-auto modes',
    '',
    'Global flags:',
    '  --root <dir>  --format json|text  --dry-run  --actor <name>',
    '  --input <json>  --input-file <path>  --stdin  --idempotency-key <key>',
    '',
    'Exit codes: 0 ok | 1 runtime | 2 fix_input | 3 pause_and_review | 4 human_approval | 5 external_unavailable',
    'Use `rsteam <command> --help` or `rsteam schema <resource.action>` for details.'
  ]
  return lines.join('\n')
}

export function renderResourceHelp(resource) {
  const entry = COMMAND_REGISTRY[resource]
  if (!entry) return `Unknown command "${resource}". Run \`rsteam --help\`.`
  if (!entry.actions) {
    const lines = [`rsteam ${resource} — ${entry.summary}`, `Tier: ${entry.tier}`]
    const flagEntries = Object.entries(entry.flags ?? {})
    if (flagEntries.length > 0) {
      lines.push('', 'Options:')
      for (const [name, meta] of flagEntries) {
        const req = meta.required ? ' (required)' : ''
        lines.push(`  --${name}  ${meta.description ?? meta.type}${req}`)
      }
    }
    if (entry.example) lines.push('', `Example: ${entry.example}`)
    return lines.join('\n')
  }
  const lines = [`rsteam ${resource} — ${entry.summary}`, '', 'Actions:']
  for (const [name, meta] of Object.entries(entry.actions)) {
    const tag = meta.tier === 'human'
      ? ' [human-only]'
      : meta.tier === 'destructive'
        ? ' [destructive]'
        : meta.tier === 'read'
          ? ' [read]'
          : ''
    lines.push(`  ${name.padEnd(18)} ${meta.summary}${tag}`)
  }
  lines.push('', `Use \`rsteam ${resource} <action> --help\` or \`rsteam schema ${resource}.<action>\` for flags.`)
  return lines.join('\n')
}

export function renderActionHelp(resource, action) {
  const entry = COMMAND_REGISTRY[resource]
  const meta = entry?.actions?.[action]
  if (!meta) return `Unknown action "${resource} ${action}". Run \`rsteam ${resource} --help\`.`
  const lines = [`rsteam ${resource} ${action} — ${meta.summary}`, `Tier: ${meta.tier}`]
  const flagEntries = Object.entries(meta.flags ?? {})
  if (flagEntries.length > 0) {
    lines.push('', 'Options:')
    for (const [name, info] of flagEntries) {
      const req = info.required ? ' (required)' : ''
      const choices = info.enum ? ` [${info.enum.join('|')}]` : ''
      lines.push(`  --${name}  ${info.type}${choices}${req}${info.description ? ` — ${info.description}` : ''}`)
    }
  }
  return lines.join('\n')
}

export function querySchema(target) {
  if (!target) {
    return {
      schema_version: SCHEMA_VERSION,
      commands: Object.fromEntries(
        Object.entries(COMMAND_REGISTRY).map(([name, entry]) => [
          name,
          entry.actions
            ? { summary: entry.summary, actions: Object.keys(entry.actions) }
            : { summary: entry.summary, tier: entry.tier }
        ])
      )
    }
  }
  const [resource, action] = String(target).split('.')
  const entry = COMMAND_REGISTRY[resource]
  if (!entry) return null
  if (!action) {
    return { schema_version: SCHEMA_VERSION, resource, ...entry }
  }
  const meta = entry.actions?.[action]
  if (!meta) return null
  return { schema_version: SCHEMA_VERSION, method: `${resource}.${action}`, ...meta }
}
