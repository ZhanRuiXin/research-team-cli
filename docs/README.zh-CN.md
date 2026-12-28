# research-team-cli (`rsteam`)

<p align="center"><a href="../README.md">English</a> · <strong>简体中文</strong> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

通用 **Agent 原生 CLI**，用于管理科研工作区。它使用与 `dsh-research-team-preset` 团队模式和科研模式工作区相同的 `.research/` 与 `runs/` 状态格式，可运行于 **Codex**、**Claude Code**、**Antigravity（Standard 与 Orchestrator 模式）**、**Cursor**、**Gemini CLI** 以及外部 **ACP 多智能体调度器**。

**版本 0.1.0** · **更新 2026-12-26**

## 主要特性

- **共享科研状态**：`.research/` 与 `runs/` 兼容 `dsh-research-team-preset` 的工作日志、`PROGRESS.md`、决策、证据、设计、架构卡（dagre 布局）、实验清单、流水线策略、阅读清单与 Zotero 日志协议。
- **Agent 原生 CLI 契约**：
  - 自动检测 TTY：非 TTY 命令结果为 JSON 信封——成功为 `{ "ok": true, "data": ..., "meta": ... }`，失败为 `{ "ok": false, "error": ..., "meta": ... }`；失败通常没有 `data`。TTY 输出为可读文本；可用 `--format json|text` 覆盖。`--help`、`<resource> --help` 和无参数调用输出纯文本。
  - 渐进式 `--help`（破坏性操作标为 `[destructive]`）与带版本的 `rsteam schema <resource.action>` 内省。
  - 退出码：`0` 成功（命令已执行），`1` 运行时错误，`2` `fix_input`，`3` `pause_and_review`，`4` `human_approval`，`5` `external_unavailable`。
  - **检查结果通过 `data.ok` 报告 FAIL**：`verify`、`scope check` 和 `migrate verify` 在运行并发现问题时仍以 `0` 退出。务必检查 `data.ok`、`data.blockingIssues` 或 `data.violations`；不要仅凭退出码 0 路由。
  - 本地读取命令（`resume`、`state`、`next`、本地 `list`/`get`/`check`、`schema`）不写入项目状态。Zotero 读取命令可能访问网络，并复用或更新凭证缓存文件。
- **团队与单研究者（科研模式）工作流**：
  - 团队工作区使用八种角色负责人（`advisor`、`researcher`、`data`、`designer`、`builder`、`runner`、`reviewer`、`writer`）以及角色写入范围信封。
  - 科研模式对每个工作项使用 `owner=self`、`worklog claim --owner self`，以及显式的 `scope check --allow` / `verify --allow` 路径前缀列表。其决策模式固定为 `human`；内置技能指示 agent 不要切换到 `advisor`。
  - `rsteam` 本身与宿主无关，也不持久化模式；模式行为由预设与安装的技能定义。`RSTEAM_ROLE` 仅限制 `worklog claim`，不是沙箱。
- **仅限人类的关卡**：接受/退回带关卡工作项、批准/拒绝实验运行、更改审批/决策/架构自动设置以及其他仅限人类的操作，对非交互式 agent 会话一律拒绝（`exit 4`），除非人类通过交互式终端或 `rsteam ui` 操作。
- **工作区锁与重试**：`.research/.lock` 与 `--idempotency-key` 覆盖受保护的工作日志、实验、架构、决策、证据、设计与文献变更。它们**不**覆盖 `init`、`setup`、`approve`、`exp reject`、`config`、`migrate` 或 Zotero 写入（这些会写入 Zotero 文献库及其密钥缓存）。幂等键不绑定到具体命令；切勿将同一个键复用于不同操作。
- **Dry run 范围有限**：`--dry-run` 在已实现之处不写入任何内容（包括 `migrate apply` 与 `migrate rollback` 以及受保护的工作区变更），但不会绕过人类关卡或审批提示；`ui --dry-run` 并非试运行；Zotero 读取仍可能访问网络。
- **Orchestrator 与 ACP 就绪**：`rsteam resume`、`rsteam next`、`rsteam verify`、`rsteam state`，以及 `RSTEAM_ROOT` / `RSTEAM_ACTOR` / `RSTEAM_ROLE` 环境注入。本地 `.research/.lock`、`.research/.idempotency.json` 与 `team/` 缓存属于内部文件。
- **轻量宿主提醒**：`rsteam reminder` 返回只读的项目状态短提醒，带有 SHA-256 状态指纹，并支持用 `--since` 抑制未变化输出，供包装器与提示词 hook 使用；`rsteam hook claude`、`rsteam hook codex` 与 `rsteam hook agy` 分别接入 Claude Code（SessionStart/UserPromptSubmit）、Codex（SessionStart/UserPromptSubmit）和 Antigravity（SessionStart/PreInvocation）的 hooks。包装器协议与各宿主配置见 [docs/adapters.md](adapters.md#7-reminder-injection-all-hosts)。
- **跨平台技能**：`rsteam setup` 安装由标记包围的 `AGENTS.md` 协议、六个标准 `.agents/skills/`（`research-core`、`research-design`、`research-experiment`、`research-literature`、`research-review`、`research-write`）以及可选的 `CLAUDE.md` 指针。这些技能包含团队与科研模式的所有权、委派、范围、退出码、安全和命令示例。
- **独立本地仪表盘（`rsteam ui`）**：零构建的 `127.0.0.1` Web UI，支持工作项接受/退回、实验批准/拒绝/取消、交互式 SVG 架构画布（平移、缩放、多选、引用复制、持久备注、自动排布/归档/恢复）、阅读清单、活动时间线、交付物预览、浅色/深色主题以及中英文切换。服务在运行期间接受启动时打印的可复用引导链接，将本次会话保存在 HttpOnly Cookie 中，发送防嵌入响应头，并拒绝跨源 API 请求。

## 环境要求

- Node.js `>= 22`

## 安装

从 npm 安装 CLI（同时提供 `rsteam` 与 `research-team` 命令）：

```bash
npm install -g research-team-cli
```

若使用本地检出目录，请改为本地链接：

```bash
cd /path/to/research-team-cli
npm install
npm link
```

验证：

```bash
rsteam --help
rsteam schema
```

同时安装别名 `research-team`。

### 全局安装（每台机器一次）

不必在每个仓库里粘贴长提示词：一次把全局路由规则、六个技能和提醒 hook 安装到宿主的用户级配置中。按你使用的宿主选择：

```bash
rsteam setup --global --host all
# 或只装一个宿主：codex、claude、agy
rsteam setup --global --host codex
```

安装器会把自身条目合并进现有配置，不覆盖其他设置或 hook，重复运行也安全。可用 `--dry-run` 预览，或用 `--no-hooks` 跳过 hook 配置。安装后请重新加载或重启宿主，并按提示信任新的 hook。

在新项目里只需对 Agent 说：“用 rsteam 开始科研工作流：<你的目标>。” 对已有 `.research/` 的项目，正常打开会话即可：hook 会注入简短状态提醒，全局技能会引导 Agent 读取工作区。无关项目保持完全静默。升级后重新运行同一命令并加 `--force` 即可刷新随附技能。

### 更新已安装的提示词与技能

升级软件包后，用以下命令刷新项目里已安装的文件：

```bash
rsteam setup --target all --force
```

`setup` 始终会将标记包围的 `AGENTS.md` 块更新到最新。除非传入 `--force`，否则 `.agents/skills/` 下的现有文件（或自定义 `--skills-dir`）保持不变；因此要安装当前随附的技能及其修正，请使用 `--force`。

## 快速开始

```bash
# 1. 初始化科研工作区（生成 .research/worklog/plan.json + git init）
rsteam init --objective "Evaluate sparse attention on long-context QA"

# 2. 安装 AGENTS.md 规则与通用 .agents/skills/
rsteam setup --target all

# 3. 单次调用恢复上下文（只读）
rsteam resume --compact

# 4. 供 Orchestrator / ACP 调度器使用的派发视图（只读）
rsteam next

# 5. 团队角色范围检查，或科研模式的显式允许列表检查（均为只读）
rsteam scope check --role reviewer --base origin/main --head HEAD
rsteam scope check --allow src,tests --paths "src/attention.js,tests/attention.test.js"

# 6. 核验交付物、范围、命名与关联架构（只读）
rsteam verify --item t-01 --base main --head HEAD
rsteam verify --item t-02 --allow src,tests --paths "src/model.js,tests/model.test.js"

# 7. 打开独立本地 Web 仪表盘（对工作项/运行进行人工审批）
rsteam ui --port 3847
```

在第 6 步中，退出码 `0` 只表示核验已运行：请检查 `data.ok`（false 表示 FAIL）。命名与架构布局发现以警告形式报告，本身不会使 `data.ok` 变为 false。

## 命令总览

| 命令 | 用途 |
| --- | --- |
| `init` | 引导 `.research/` 与 git 仓库（幂等，从不提交） |
| `resume` | 紧凑的只读上下文简报（`--compact`、`--since`、`--item`） |
| `state` | 与 DSH `research_state` 一致的完整工作区状态 |
| `next` | 调度器派发视图（`--role`、`--resource`） |
| `reminder` | 供宿主注入的只读项目短提醒（`--format text` 或 `json`、`--since <fingerprint>`、`--max-chars <n>`） |
| `hook` | 提醒注入的宿主生命周期适配器（`claude`/`codex`/`agy`；Claude 与 Codex 使用 SessionStart/UserPromptSubmit，Antigravity 使用 SessionStart/PreInvocation；`--force`、`--heartbeat <0-100>`） |
| `verify` | 核验包（范围、文档命名、交付物、架构检查）；`--item <id> [--allow <prefixes>] [--paths <files>]` |
| `worklog` | `init`、`plan`、`list`、`get`、`update`、`claim`、`gate`、`note`、`progress`、`decision-mode`；`claim` 时必须提供 `--owner` |
| `exp` | `policy`、`list`、`get`、`register`、`prepare`、`check-start`、`start`、`check-stop`、`finish`、`cancel`、`reject`；`cancel` 的别名为 `withdraw`/`revoke` |
| `arch` | `list`、`get`、`save --input\|--stdin`、`check`、`arrange`、`archive`、`restore`、`remove` |
| `design` | `list`、`get`、`save`（创建 `docs/design/<id>.md`） |
| `decision` | `append`、`list` |
| `evidence` | `append`、`list` |
| `scope` | `check --role <role>` 用于团队信封，或 `check --allow <prefixes>` 用于科研模式显式前缀；二者互斥 |
| `lit` | `list`、`get`、`category`、`remove-category`、`add`、`update`、`remove` |
| `zotero` | 本地 Zotero API 客户端；读取 `RSTEAM_ZOTERO_API_KEY`/`RSTEAM_ZOTERO_SERVER_ID`，或位于 `~/.config/research-team-cli/zotero-key.json` 的缓存密钥文件（旧版 DSH 缓存仅作为只读回退） |
| `migrate` | Pre-0.4 Markdown 工作日志迁移（`scan`、`plan`、`apply`、`verify`、`rollback`；`apply`/`rollback` 支持 `--dry-run`） |
| `approve` | **仅限人类**：`approve item <id> --decision accept\|return`、`approve exp <run> --decision approved\|rejected` |
| `config` | `get`（只读）；**仅限人类**：`approval`、`decision-mode`、`arch-auto` |
| `setup` | 安装 `AGENTS.md` 块、`.agents/skills/`，以及可选的 `CLAUDE.md` |
| `ui` | 启动本地 `127.0.0.1` 仪表盘 |
| `schema` | 带版本的 JSON Schema 内省 |

## 团队模式与科研模式对比

| 方面 | 团队工作区 | 科研模式（单研究者） |
| --- | --- | --- |
| 工作项负责人 | 八种角色负责人之一 | `self` |
| 认领 | `worklog claim --id <id> --owner <role>` | `worklog claim --id <id> --owner self` |
| 写入范围 | `scope check --role <role> --base <base> --head <head>`（角色信封） | `scope check --allow <prefixes> --base <base> --head <head>` 或 `--paths` |
| 核验范围 | 读取工作项的角色与差异（`--base/--head` 或 `--paths`） | 传入相同的 `--allow <prefixes>` 与变更路径；未提供 `--allow` 时，若存在路径/差异，则跳过范围检查并给出警告 |
| 决策模式 | 默认 `human`；团队可在策略允许时使用 `advisor` | 固定为 `human`；不要启用 `advisor` |
| 子代理 | 由团队协议协调 | 主 agent 是 `.research/`/`runs/` 的唯一写入者；临时子代理读取并返回发现 |

CLI 不会尝试推断正在运行哪个宿主预设。请遵循宿主提示与工作区工作项负责人所标识的模式；不确定时，对单人项目使用 `owner=self` 与显式的 `--allow` 前缀。

## 环境变量

- `RSTEAM_ROOT`：覆盖项目根目录（适合共享同一 `.research/` 账本的 git worktree）
- `RSTEAM_ACTOR`：记录谁在 `history` 与 `PROGRESS.md` 中执行了变更（例如 `codex`、`claude`、`antigravity`）
- `RSTEAM_ROLE`：限制 agent 会话可以认领的角色；仅影响 `worklog claim`
- `RSTEAM_REMINDER_STATE_DIR`：覆盖 `rsteam hook claude`、`rsteam hook codex` 与 `rsteam hook agy` 使用的每会话缓存目录（默认 `~/.config/research-team-cli/reminders`）；请保持在项目工作区之外。
- `RSTEAM_ZOTERO_API_KEY` / `RSTEAM_ZOTERO_SERVER_ID` / `RSTEAM_ZOTERO_KEY_FILE`：委托的 Zotero 认证
- `RSTEAM_ZOTERO_URL`：覆盖 Zotero 本地 API URL（默认 `http://127.0.0.1:23119/api`）
- `RSTEAM_HUMAN_APPROVAL`：**仅用于测试工具**（`1` 会在契约测试中绕过人类关卡检查）。Agent 绝不能设置它；它不是用户审批机制。

Codex、Claude Code、Antigravity Orchestrator、ACP、科研模式与 DSH 的集成指南见 [docs/adapters.md](adapters.md)。

## 检查与测试

```bash
npm run check
npm test
```

## 许可证

MIT
