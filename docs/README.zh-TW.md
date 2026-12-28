# research-team-cli (`rsteam`)

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <strong>繁體中文</strong> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

通用的 **Agent 原生 CLI**，用於管理研究工作區。它與 `dsh-research-team-preset` 的團隊模式與科研模式工作區使用相同的 `.research/` 與 `runs/` 狀態格式，可運行於 **Codex**、**Claude Code**、**Antigravity（Standard 與 Orchestrator 模式）**、**Cursor**、**Gemini CLI** 以及外部 **ACP 多代理排程器**。

**版本 0.1.0** · **更新 2026-12-26**

## 主要功能

- **共享研究狀態**：`.research/` 與 `runs/` 相容於 `dsh-research-team-preset` 的工作日誌、`PROGRESS.md`、決策、證據、設計、架構卡（dagre 版面）、實驗清單、管線策略、閱讀清單與 Zotero 日誌協定。
- **Agent 原生 CLI 契約**：
  - 自動偵測 TTY：非 TTY 指令結果為 JSON 信封——成功為 `{ "ok": true, "data": ..., "meta": ... }`，失敗為 `{ "ok": false, "error": ..., "meta": ... }`；失敗通常不含 `data`。TTY 輸出為可讀文字；可用 `--format json|text` 覆寫。`--help`、`<resource> --help` 與無參數呼叫會輸出純文字。
  - 漸進式 `--help`（破壞性操作標為 `[destructive]`）與具版本的 `rsteam schema <resource.action>` 內省。
  - 結束碼：`0` 成功（指令已執行），`1` 執行階段錯誤，`2` `fix_input`，`3` `pause_and_review`，`4` `human_approval`，`5` `external_unavailable`。
  - **檢查結果透過 `data.ok` 回報 FAIL**：`verify`、`scope check` 與 `migrate verify` 在執行並發現問題時仍以 `0` 結束。務必檢查 `data.ok`、`data.blockingIssues` 或 `data.violations`；不要只依結束碼 0 決定流程。
  - 本機讀取指令（`resume`、`state`、`next`、本機 `list`/`get`/`check`、`schema`）不會寫入專案狀態。Zotero 讀取指令可能連線到網路，並重複使用或更新憑證快取檔案。
- **團隊與單一研究者（科研模式）工作流程**：
  - 團隊工作區使用八種角色負責人（`advisor`、`researcher`、`data`、`designer`、`builder`、`runner`、`reviewer`、`writer`）以及角色寫入範圍信封。
  - 科研模式在每個工作項目上使用 `owner=self`、`worklog claim --owner self`，以及明確的 `scope check --allow` / `verify --allow` 路徑前綴清單。其決策模式固定為 `human`；內建技能會指示 agent 不要切換為 `advisor`。
  - `rsteam` 本身與宿主無關，也不保存模式；模式行為由預設與已安裝的技能定義。`RSTEAM_ROLE` 僅限制 `worklog claim`，不是沙箱。
- **僅限人類的閘門**：接受/退回具閘門的工作項目、核准/拒絕實驗執行、變更審批/決策/架構自動設定及其他僅限人類的操作，對非互動式 agent 工作階段一律拒絕（`exit 4`），除非人類透過互動式終端或 `rsteam ui` 操作。
- **工作區鎖與重試**：`.research/.lock` 與 `--idempotency-key` 涵蓋受保護的工作日誌、實驗、架構、決策、證據、設計與文獻變更。它們**不**涵蓋 `init`、`setup`、`approve`、`exp reject`、`config`、`migrate` 或 Zotero 寫入（這些會寫入 Zotero 文獻庫及其金鑰快取）。冪等鍵不會綁定到特定指令；切勿將同一把鍵重複用於不同操作。
- **Dry run 範圍有限**：`--dry-run` 在已實作之處不寫入任何內容（包括 `migrate apply` 與 `migrate rollback`，以及受保護的工作區變更），但不會繞過人類閘門或審批提示；`ui --dry-run` 並非試運行；Zotero 讀取仍可能連線到網路。
- **Orchestrator 與 ACP 就緒**：`rsteam resume`、`rsteam next`、`rsteam verify`、`rsteam state`，以及 `RSTEAM_ROOT` / `RSTEAM_ACTOR` / `RSTEAM_ROLE` 環境注入。本機 `.research/.lock`、`.research/.idempotency.json` 與 `team/` 快取屬於內部檔案。
- **輕量宿主提醒**：`rsteam reminder` 回傳唯讀的專案狀態簡短提醒，附帶 SHA-256 狀態指紋，並支援以 `--since` 抑制未變化的輸出，供包裝器與提示詞 hook 使用；`rsteam hook claude`、`rsteam hook codex` 與 `rsteam hook agy` 分別接入 Claude Code（SessionStart/UserPromptSubmit）、Codex（SessionStart/UserPromptSubmit）和 Antigravity（SessionStart/PreInvocation）的 hooks。包裝器協定與各宿主設定見 [docs/adapters.md](adapters.md#7-reminder-injection-all-hosts)。
- **跨平台技能**：`rsteam setup` 安裝由標記包圍的 `AGENTS.md` 協定、六個標準 `.agents/skills/`（`research-core`、`research-design`、`research-experiment`、`research-literature`、`research-review`、`research-write`）以及可選的 `CLAUDE.md` 指標。這些技能包含團隊與科研模式的擁有權、委派、範圍、結束碼、安全與指令範例。
- **獨立本機儀表板（`rsteam ui`）**：零建置的 `127.0.0.1` Web UI，支援工作項目接受/退回、實驗核准/拒絕/取消、互動式 SVG 架構畫布（平移、縮放、多選、引用複製、持久備註、自動排版/封存/還原）、閱讀清單、活動時間線、交付物預覽、淺色/深色主題以及中英文切換。服務在執行期間接受啟動時印出的可重複使用引導連結，將本次工作階段保存在 HttpOnly Cookie 中，傳送防嵌入回應標頭，並拒絕跨來源 API 要求。

## 環境需求

- Node.js `>= 22`

## 安裝

從 npm 安裝 CLI（同時提供 `rsteam` 與 `research-team` 命令）：

```bash
npm install -g research-team-cli
```

若使用本機檢出目錄，請改為本機連結：

```bash
cd /path/to/research-team-cli
npm install
npm link
```

驗證：

```bash
rsteam --help
rsteam schema
```

同時會安裝別名 `research-team`。

### 全域安裝（每台機器一次）

不必在每個倉庫貼上長提示詞：一次把全域路由規則、六個技能與提醒 hook 安裝到主機的使用者層級設定。依照你使用的主機選擇：

```bash
rsteam setup --global --host all
# 或只安裝一個主機：codex、claude、agy
rsteam setup --global --host codex
```

安裝器會將自身項目合併到現有設定，不覆蓋其他設定或 hook，重複執行也安全。可用 `--dry-run` 預覽，或用 `--no-hooks` 略過 hook 設定。安裝後請重新載入或重新啟動主機，並依提示信任新的 hook。

在新專案中只需對 Agent 說：「用 rsteam 開始科研工作流：<你的目標>。」 對已有 `.research/` 的專案，正常開啟工作階段即可：hook 會注入簡短狀態提醒，全域技能會引導 Agent 讀取工作區。無關專案維持完全靜默。升級後重新執行相同指令並加上 `--force` 即可更新隨附技能。

### 更新已安裝的提示詞與技能

升級套件後，使用下列指令重新整理專案中已安裝的檔案：

```bash
rsteam setup --target all --force
```

`setup` 一律會將由標記包圍的 `AGENTS.md` 區塊更新到最新。除非傳入 `--force`，否則 `.agents/skills/` 下的現有檔案（或自訂的 `--skills-dir`）會保持不變；因此若要安裝目前內附的技能及其修正，請使用 `--force`。

## 快速開始

```bash
# 1. 初始化研究工作區（產生 .research/worklog/plan.json + git init）
rsteam init --objective "Evaluate sparse attention on long-context QA"

# 2. 安裝 AGENTS.md 規則與通用 .agents/skills/
rsteam setup --target all

# 3. 單次呼叫恢復脈絡（唯讀）
rsteam resume --compact

# 4. 供 Orchestrator / ACP 排程器使用的派發檢視（唯讀）
rsteam next

# 5. 團隊角色範圍檢查，或科研模式的明確允許清單檢查（皆為唯讀）
rsteam scope check --role reviewer --base origin/main --head HEAD
rsteam scope check --allow src,tests --paths "src/attention.js,tests/attention.test.js"

# 6. 驗證交付物、範圍、命名與關聯架構（唯讀）
rsteam verify --item t-01 --base main --head HEAD
rsteam verify --item t-02 --allow src,tests --paths "src/model.js,tests/model.test.js"

# 7. 開啟獨立本機 Web 儀表板（對工作項目/執行進行人工審批）
rsteam ui --port 3847
```

在第 6 步中，結束碼 `0` 只代表驗證已執行：請檢查 `data.ok`（false 表示 FAIL）。命名與架構版面發現會以警告形式回報，本身不會使 `data.ok` 變成 false。

## 指令總覽

| 指令 | 用途 |
| --- | --- |
| `init` | 建立 `.research/` 與 git 儲存庫的初始環境（冪等，從不提交） |
| `resume` | 精簡的唯讀脈絡摘要（`--compact`、`--since`、`--item`） |
| `state` | 與 DSH `research_state` 一致的完整工作區狀態 |
| `next` | 排程器派發檢視（`--role`、`--resource`） |
| `reminder` | 供宿主注入的唯讀專案簡短提醒（`--format text` 或 `json`、`--since <fingerprint>`、`--max-chars <n>`） |
| `hook` | 提醒注入的宿主生命週期轉接器（`claude`/`codex`/`agy`；Claude 與 Codex 使用 SessionStart/UserPromptSubmit，Antigravity 使用 SessionStart/PreInvocation；`--force`、`--heartbeat <0-100>`） |
| `verify` | 驗證封包（範圍、文件命名、交付物、架構檢查）；`--item <id> [--allow <prefixes>] [--paths <files>]` |
| `worklog` | `init`、`plan`、`list`、`get`、`update`、`claim`、`gate`、`note`、`progress`、`decision-mode`；`claim` 必須提供 `--owner` |
| `exp` | `policy`、`list`、`get`、`register`、`prepare`、`check-start`、`start`、`check-stop`、`finish`、`cancel`、`reject`；`cancel` 的別名為 `withdraw`/`revoke` |
| `arch` | `list`、`get`、`save --input\|--stdin`、`check`、`arrange`、`archive`、`restore`、`remove` |
| `design` | `list`、`get`、`save`（建立 `docs/design/<id>.md`） |
| `decision` | `append`、`list` |
| `evidence` | `append`、`list` |
| `scope` | `check --role <role>` 用於團隊信封，或 `check --allow <prefixes>` 用於科研模式明確前綴；兩者互斥 |
| `lit` | `list`、`get`、`category`、`remove-category`、`add`、`update`、`remove` |
| `zotero` | 本機 Zotero API 用戶端；讀取 `RSTEAM_ZOTERO_API_KEY`/`RSTEAM_ZOTERO_SERVER_ID`，或位於 `~/.config/research-team-cli/zotero-key.json` 的快取金鑰檔案（舊版 DSH 快取僅作為唯讀備援） |
| `migrate` | Pre-0.4 Markdown 工作日誌遷移（`scan`、`plan`、`apply`、`verify`、`rollback`；`apply`/`rollback` 支援 `--dry-run`） |
| `approve` | **僅限人類**：`approve item <id> --decision accept\|return`、`approve exp <run> --decision approved\|rejected` |
| `config` | `get`（唯讀）；**僅限人類**：`approval`、`decision-mode`、`arch-auto` |
| `setup` | 安裝 `AGENTS.md` 區塊、`.agents/skills/`，以及可選的 `CLAUDE.md` |
| `ui` | 啟動本機 `127.0.0.1` 儀表板 |
| `schema` | 具版本的 JSON Schema 內省 |

## 團隊模式與科研模式對比

| 面向 | 團隊工作區 | 科研模式（單一研究者） |
| --- | --- | --- |
| 工作項目負責人 | 八種角色負責人之一 | `self` |
| 認領 | `worklog claim --id <id> --owner <role>` | `worklog claim --id <id> --owner self` |
| 寫入範圍 | `scope check --role <role> --base <base> --head <head>`（角色信封） | `scope check --allow <prefixes> --base <base> --head <head>` 或 `--paths` |
| 驗證範圍 | 讀取工作項目的角色與差異（`--base/--head` 或 `--paths`） | 傳入相同的 `--allow <prefixes>` 與變更路徑；未提供 `--allow` 時，若存在路徑/差異，則略過範圍檢查並提出警告 |
| 決策模式 | 預設 `human`；團隊可在策略允許時使用 `advisor` | 固定為 `human`；不要啟用 `advisor` |
| 子代理 | 由團隊協定協調 | 主 agent 是 `.research/`/`runs/` 的唯一寫入者；臨時子代理讀取並回傳發現 |

CLI 不會嘗試推斷目前執行的是哪個宿主預設。請依循宿主提示與工作區工作項目負責人所標示的模式；不確定時，對單人專案使用 `owner=self` 與明確的 `--allow` 前綴。

## 環境變數

- `RSTEAM_ROOT`：覆寫專案根目錄（適合共享同一 `.research/` 帳本的 git worktree）
- `RSTEAM_ACTOR`：記錄誰在 `history` 與 `PROGRESS.md` 中執行了變更（例如 `codex`、`claude`、`antigravity`）
- `RSTEAM_ROLE`：限制 agent 工作階段可以認領的角色；僅影響 `worklog claim`
- `RSTEAM_REMINDER_STATE_DIR`：覆寫 `rsteam hook claude`、`rsteam hook codex` 與 `rsteam hook agy` 使用的每工作階段快取目錄（預設 `~/.config/research-team-cli/reminders`）；請保持於專案工作區之外。
- `RSTEAM_ZOTERO_API_KEY` / `RSTEAM_ZOTERO_SERVER_ID` / `RSTEAM_ZOTERO_KEY_FILE`：委派的 Zotero 驗證
- `RSTEAM_ZOTERO_URL`：覆寫 Zotero 本機 API URL（預設 `http://127.0.0.1:23119/api`）
- `RSTEAM_HUMAN_APPROVAL`：**僅供測試工具使用**（`1` 會在契約測試中繞過人類閘門檢查）。Agent 絕不能設定它；它不是使用者審批機制。

Codex、Claude Code、Antigravity Orchestrator、ACP、科研模式與 DSH 的整合指南請見 [docs/adapters.md](adapters.md)。

## 檢查與測試

```bash
npm run check
npm test
```

## 授權條款

MIT
