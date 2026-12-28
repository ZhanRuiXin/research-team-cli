# research-team-cli (`rsteam`)

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <strong>日本語</strong> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

研究ワークスペースを管理する汎用の **Agent ネイティブ CLI**。`dsh-research-team-preset` のチームモードおよびリサーチモードのワークスペースと同じ `.research/`・`runs/` 状態形式を使用し、**Codex**、**Claude Code**、**Antigravity（Standard および Orchestrator モード）**、**Cursor**、**Gemini CLI**、外部の **ACP マルチエージェントスケジューラ** で動作します。

**バージョン 0.1.0** · **更新 2026-12-26**

## 主な機能

- **共有研究状態**：`.research/` と `runs/` は `dsh-research-team-preset` のワークログ、`PROGRESS.md`、意思決定、エビデンス、設計、アーキテクチャカード（dagre レイアウト）、実験マニフェスト、パイプライン戦略、読書リスト、Zotero ログの各プロトコルと互換です。
- **Agent ネイティブ CLI 契約**：
  - TTY の自動検出：非 TTY のコマンド結果は JSON エンベロープです。成功は `{ "ok": true, "data": ..., "meta": ... }`、失敗は `{ "ok": false, "error": ..., "meta": ... }` で、失敗時は通常 `data` を含みません。TTY 出力は可読テキストで、`--format json|text` により上書きできます。`--help`、`<resource> --help`、引数なしの実行はプレーンテキストを出力します。
  - 段階的な `--help`（破壊的な操作は `[destructive]` と表示）と、バージョン付きの `rsteam schema <resource.action>` によるイントロスペクション。
  - 終了コード：`0` 成功（コマンド実行済み）、`1` ランタイムエラー、`2` `fix_input`、`3` `pause_and_review`、`4` `human_approval`、`5` `external_unavailable`。
  - **チェックは `data.ok` 内で FAIL を返す**：`verify`、`scope check`、`migrate verify` は問題を検出しても終了コード `0` のままです。必ず `data.ok`、`data.blockingIssues`、`data.violations` を確認し、終了コード 0 だけで判定しないでください。
  - ローカル読み取りコマンド（`resume`、`state`、`next`、ローカルの `list`/`get`/`check`、`schema`）はプロジェクト状態を書き込みません。Zotero 読み取りコマンドはネットワークにアクセスし、資格情報キャッシュファイルを再利用または更新する場合があります。
- **チームおよび単独研究者（リサーチモード）向けワークフロー**：
  - チームワークスペースは 8 種のロール所有者（`advisor`、`researcher`、`data`、`designer`、`builder`、`runner`、`reviewer`、`writer`）とロール別の書き込み範囲エンベロープを使用します。
  - リサーチモードでは、全項目に `owner=self`、`worklog claim --owner self`、明示的な `scope check --allow` / `verify --allow` のパス接頭辞リストを使います。意思決定モードは `human` に固定され、同梱スキルはエージェントに `advisor` への切替を禁じます。
  - `rsteam` 自体はホスト非依存で、モードを永続化しません。モードの振る舞いはプリセットとインストール済みスキルで定義されます。`RSTEAM_ROLE` は `worklog claim` のみを制限し、サンドボックスではありません。
- **人間専用ゲート**：ゲート付き項目の承認/差し戻し、実験実行の承認/却下、承認・意思決定・アーキテクチャ自動設定の変更、その他の人間専用操作は、人間が対話型端末または `rsteam ui` から操作する場合を除き、非対話型エージェントセッションからは拒否されます（`exit 4`）。
- **ワークスペースロックと再試行**：`.research/.lock` と `--idempotency-key` は、保護されたワークログ、実験、アーキテクチャ、意思決定、エビデンス、設計、文献の変更を対象にします。`init`、`setup`、`approve`、`exp reject`、`config`、`migrate`、Zotero への書き込み（Zotero ライブラリと鍵キャッシュに書き込む）は**対象外**です。冪等キーはコマンドに紐付きません。異なる操作で同じキーを再利用しないでください。
- **ドライランの範囲**：`--dry-run` は実装されている箇所（`migrate apply`、`migrate rollback`、保護されたワークスペース変更を含む）では何も書き込みません。ただし人間専用ゲートや承認プロンプトは回避せず、`ui --dry-run` はドライランではなく、Zotero の読み取りはネットワークにアクセスする場合があります。
- **Orchestrator および ACP 対応**：`rsteam resume`、`rsteam next`、`rsteam verify`、`rsteam state`、および `RSTEAM_ROOT` / `RSTEAM_ACTOR` / `RSTEAM_ROLE` による環境変数注入。ローカルの `.research/.lock`、`.research/.idempotency.json`、`team/` キャッシュは内部ファイルです。
- **軽量なホスト向けリマインダー**：`rsteam reminder` は SHA-256 状態フィンガープリント付きの短い読み取り専用プロジェクトリマインダーを返し、`--since` で変化のない出力を抑制できるため、ラッパーやプロンプトフックから利用できます。`rsteam hook claude`、`rsteam hook codex`、`rsteam hook agy` は、それぞれ Claude Code（SessionStart/UserPromptSubmit）、Codex（SessionStart/UserPromptSubmit）、Antigravity（SessionStart/PreInvocation）のフックに接続します。ラッパー契約と各ホストのフック設定は [docs/adapters.md](adapters.md#7-reminder-injection-all-hosts) を参照してください。
- **クロスプラットフォームスキル**：`rsteam setup` は、マーカーで囲まれた `AGENTS.md` プロトコル、標準の 6 つの `.agents/skills/`（`research-core`、`research-design`、`research-experiment`、`research-literature`、`research-review`、`research-write`）、任意の `CLAUDE.md` へのポインタをインストールします。スキルにはチームおよびリサーチモードの所有権、委任、スコープ、終了コード、安全性、コマンド例が含まれます。
- **スタンドアロンのローカルダッシュボード（`rsteam ui`）**：ゼロビルドの `127.0.0.1` Web UI。ワークログの承認/差し戻し、実験の承認/却下/キャンセル、対話型 SVG アーキテクチャキャンバス（パン、ズーム、複数選択、引用コピー、永続ノート、自動整列/アーカイブ/復元）、読書リスト、アクティビティタイムライン、成果物プレビュー、ライト/ダークテーマ、中国語/英語の切替を備えます。サーバーは稼働中、起動時に表示される再利用可能なブートストラップリンクを受け付け、セッションを HttpOnly Cookie に保持し、フレーム埋め込み防止ヘッダーを送信して、クロスオリジンの API リクエストを拒否します。

## 要件

- Node.js `>= 22`

## インストール

npm から CLI をインストールします（`rsteam` と `research-team` の両方のコマンドが使えるようになります）：

```bash
npm install -g research-team-cli
```

ローカルのチェックアウトを使う場合は、代わりにローカルでリンクします：

```bash
cd /path/to/research-team-cli
npm install
npm link
```

確認：

```bash
rsteam --help
rsteam schema
```

別名 `research-team` もインストールされます。

### グローバルセットアップ（1 台につき 1 回）

長いプロンプトをリポジトリごとに貼り付ける代わりに、グローバルなルータールール、6 つのスキル、リマインダー hook をホストのユーザー設定に一度だけインストールします。使うホストを選びます：

```bash
rsteam setup --global --host all
# または単一ホスト：codex、claude、agy
rsteam setup --global --host codex
```

インストーラーは既存の設定や他の hook を置き換えずに自分の項目だけをマージし、再実行しても安全です。`--dry-run` でプレビュー、`--no-hooks` で hook 設定を省略できます。インストール後はホストを再読み込みまたは再起動し、表示される hook の信頼確認を承認してください。

新規プロジェクトでは、Agent に「rsteam で研究ワークフローを開始して：<目的>」と伝えるだけです。すでに `.research/` があるプロジェクトは通常どおりセッションを開くだけで、hook が短い状態リマインダーを注入し、グローバルスキルが Agent をワークスペースへ案内します。無関係なプロジェクトでは完全に沈黙します。アップグレード後は同じコマンドに `--force` を付けて再実行すると、同梱スキルを更新できます。

### インストール済みのプロンプトとスキルを更新する

パッケージをアップグレードした後、次のコマンドでプロジェクトのインストール済みファイルを更新します：

```bash
rsteam setup --target all --force
```

`setup` は常にマーカーで囲まれた `AGENTS.md` ブロックを最新にします。`--force` を渡さない限り、`.agents/skills/` 配下の既存ファイル（またはカスタムの `--skills-dir`）は変更されません。したがって、現在同梱されているスキルとその修正をインストールするには `--force` を使ってください。

## クイックスタート

```bash
# 1. 研究ワークスペースを初期化（.research/worklog/plan.json を生成 + git init）
rsteam init --objective "Evaluate sparse attention on long-context QA"

# 2. AGENTS.md ルールと共通の .agents/skills/ をインストール
rsteam setup --target all

# 3. 1 回の呼び出しでコンテキストを再開（読み取り専用）
rsteam resume --compact

# 4. Orchestrator / ACP スケジューラ向けのディスパッチビュー（読み取り専用）
rsteam next

# 5. チームロールのスコープチェック、またはリサーチモードの明示的な許可リストチェック（どちらも読み取り専用）
rsteam scope check --role reviewer --base origin/main --head HEAD
rsteam scope check --allow src,tests --paths "src/attention.js,tests/attention.test.js"

# 6. 成果物、スコープ、命名、関連アーキテクチャを検証（読み取り専用）
rsteam verify --item t-01 --base main --head HEAD
rsteam verify --item t-02 --allow src,tests --paths "src/model.js,tests/model.test.js"

# 7. スタンドアロンのローカル Web ダッシュボードを開く（項目/実行の人間による承認）
rsteam ui --port 3847
```

手順 6 では、終了コード `0` は検証が実行されたことだけを示します。`data.ok` を確認してください（false は FAIL）。命名とアーキテクチャレイアウトの指摘は警告として報告され、それ自体で `data.ok` が false になることはありません。

## コマンド概要

| コマンド | 目的 |
| --- | --- |
| `init` | `.research/` と git リポジトリを初期化（冪等、コミットはしない） |
| `resume` | コンパクトな読み取り専用コンテキスト概要（`--compact`、`--since`、`--item`） |
| `state` | DSH の `research_state` と一致する完全なワークスペース状態 |
| `next` | スケジューラ向けディスパッチビュー（`--role`、`--resource`） |
| `reminder` | ホスト注入向けの短い読み取り専用プロジェクトリマインダー（`--format text` または `json`、`--since <fingerprint>`、`--max-chars <n>`） |
| `hook` | リマインダー注入用のホストライフサイクルアダプター（`claude`/`codex`/`agy`、Claude と Codex は SessionStart/UserPromptSubmit、Antigravity は SessionStart/PreInvocation、`--force`、`--heartbeat <0-100>`） |
| `verify` | 検証パケット（スコープ、ドキュメント命名、成果物、アーキテクチャチェック）。`--item <id> [--allow <prefixes>] [--paths <files>]` |
| `worklog` | `init`、`plan`、`list`、`get`、`update`、`claim`、`gate`、`note`、`progress`、`decision-mode`。`claim` では `--owner` が必須 |
| `exp` | `policy`、`list`、`get`、`register`、`prepare`、`check-start`、`start`、`check-stop`、`finish`、`cancel`、`reject`。`cancel` の別名は `withdraw`/`revoke` |
| `arch` | `list`、`get`、`save --input\|--stdin`、`check`、`arrange`、`archive`、`restore`、`remove` |
| `design` | `list`、`get`、`save`（`docs/design/<id>.md` を作成） |
| `decision` | `append`、`list` |
| `evidence` | `append`、`list` |
| `scope` | チームエンベロープ用の `check --role <role>`、またはリサーチモードの明示的な接頭辞用の `check --allow <prefixes>`。両者は排他的 |
| `lit` | `list`、`get`、`category`、`remove-category`、`add`、`update`、`remove` |
| `zotero` | ローカル Zotero API クライアント。`RSTEAM_ZOTERO_API_KEY`/`RSTEAM_ZOTERO_SERVER_ID`、または `~/.config/research-team-cli/zotero-key.json` のキャッシュ鍵ファイルを読み取る（旧 DSH キャッシュは読み取り専用のフォールバック） |
| `migrate` | Pre-0.4 Markdown ワークログの移行（`scan`、`plan`、`apply`、`verify`、`rollback`。`apply`/`rollback` は `--dry-run` に対応） |
| `approve` | **人間専用**：`approve item <id> --decision accept\|return`、`approve exp <run> --decision approved\|rejected` |
| `config` | `get`（読み取り専用）。**人間専用**：`approval`、`decision-mode`、`arch-auto` |
| `setup` | `AGENTS.md` ブロック、`.agents/skills/`、任意の `CLAUDE.md` をインストール |
| `ui` | ローカル `127.0.0.1` ダッシュボードを起動 |
| `schema` | バージョン付き JSON Schema イントロスペクション |

## チームモードとリサーチモードの比較

| 観点 | チームワークスペース | リサーチモード（単独研究者） |
| --- | --- | --- |
| 項目の所有者 | 8 種のロール所有者のいずれか | `self` |
| クレーム | `worklog claim --id <id> --owner <role>` | `worklog claim --id <id> --owner self` |
| 書き込みスコープ | `scope check --role <role> --base <base> --head <head>`（ロールエンベロープ） | `scope check --allow <prefixes> --base <base> --head <head>` または `--paths` |
| スコープ検証 | 項目のロールと差分（`--base/--head` または `--paths`）を読む | 同じ `--allow <prefixes>` と変更パスを渡す。`--allow` がなければ、パス/差分がある場合に警告付きでスコープを省略する |
| 意思決定モード | 既定は `human`。ポリシーが許す場合、チームは `advisor` を使用できる | `human` に固定。`advisor` を有効にしない |
| サブエージェント | チームプロトコルにより調整される | 主エージェントが `.research/`/`runs/` の唯一の書き手。一時的なサブエージェントは読んで所見を返す |

CLI は実行中のホストプリセットを推測しようとしません。ホストのプロンプトとワークスペースの項目所有者が示すモードに従い、不明な場合は単独プロジェクトで `owner=self` と明示的な `--allow` 接頭辞を使用してください。

## 環境変数

- `RSTEAM_ROOT`：プロジェクトルートを上書き（同じ `.research/` 台帳を共有する git worktree に最適）
- `RSTEAM_ACTOR`：`history` と `PROGRESS.md` に変更実行者を記録（例：`codex`、`claude`、`antigravity`）
- `RSTEAM_ROLE`：エージェントセッションがクレームできるロールを制限。影響するのは `worklog claim` のみ
- `RSTEAM_REMINDER_STATE_DIR`：`rsteam hook claude`、`rsteam hook codex`、`rsteam hook agy` が使うセッション別キャッシュディレクトリを上書き（既定 `~/.config/research-team-cli/reminders`）。プロジェクトワークスペースの外に保ってください。
- `RSTEAM_ZOTERO_API_KEY` / `RSTEAM_ZOTERO_SERVER_ID` / `RSTEAM_ZOTERO_KEY_FILE`：委任された Zotero 認証
- `RSTEAM_ZOTERO_URL`：Zotero ローカル API URL を上書き（既定 `http://127.0.0.1:23119/api`）
- `RSTEAM_HUMAN_APPROVAL`：**テストハーネス専用**（`1` で契約テスト時に人間専用ゲートを迂回）。エージェントは決して設定してはならず、ユーザー承認の仕組みではありません。

Codex、Claude Code、Antigravity Orchestrator、ACP、リサーチモード、DSH との統合ガイダンスは [docs/adapters.md](adapters.md) を参照してください。

## チェックとテスト

```bash
npm run check
npm test
```

## ライセンス

MIT
