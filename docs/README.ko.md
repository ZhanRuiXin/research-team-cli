# research-team-cli (`rsteam`)

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <strong>한국어</strong> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

연구 워크스페이스 관리를 위한 범용 **Agent 네이티브 CLI**입니다. `dsh-research-team-preset`의 팀 모드 및 리서치 모드 워크스페이스와 동일한 `.research/` 및 `runs/` 상태 형식을 사용하며 **Codex**, **Claude Code**, **Antigravity(Standard 및 Orchestrator 모드)**, **Cursor**, **Gemini CLI**, 외부 **ACP 다중 에이전트 스케줄러**에서 동작합니다.

**버전 0.1.1** · **업데이트 2026-12-29**

## 주요 기능

- **공유 연구 상태**: `.research/`와 `runs/`는 `dsh-research-team-preset`의 워크로그, `PROGRESS.md`, 결정, 증거, 설계, 아키텍처 카드(dagre 레이아웃), 실험 매니페스트, 파이프라인 정책, 읽기 목록, Zotero 로그 프로토콜과 호환됩니다.
- **Agent 네이티브 CLI 계약**:
  - TTY 자동 감지: 비-TTY 명령 결과는 JSON 엔벨로프입니다. 성공은 `{ "ok": true, "data": ..., "meta": ... }`, 실패는 `{ "ok": false, "error": ..., "meta": ... }`이며 실패에는 일반적으로 `data`가 없습니다. TTY 출력은 사람이 읽을 수 있는 텍스트이며 `--format json|text`로 재정의할 수 있습니다. `--help`, `<resource> --help`, 인수 없는 호출은 일반 텍스트를 출력합니다.
  - 점진적 `--help`(파괴적 작업은 `[destructive]`로 표시)와 버전이 지정된 `rsteam schema <resource.action>` 인트로스펙션.
  - 종료 코드: `0` 성공(명령 실행됨), `1` 런타임 오류, `2` `fix_input`, `3` `pause_and_review`, `4` `human_approval`, `5` `external_unavailable`.
  - **검사는 `data.ok` 안에서 FAIL을 보고**: `verify`, `scope check`, `migrate verify`는 문제를 찾아도 `0`으로 종료합니다. 항상 `data.ok`, `data.blockingIssues`, `data.violations`를 확인하고 종료 코드 0만으로 라우팅하지 마세요.
  - 로컬 읽기 명령(`resume`, `state`, `next`, 로컬 `list`/`get`/`check`, `schema`)은 프로젝트 상태를 쓰지 않습니다. Zotero 읽기 명령은 네트워크에 접속하고 자격 증명 캐시 파일을 재사용하거나 갱신할 수 있습니다.
- **팀 및 단일 연구자(리서치 모드) 워크플로**:
  - 팀 워크스페이스는 8개 역할 소유자(`advisor`, `researcher`, `data`, `designer`, `builder`, `runner`, `reviewer`, `writer`)와 역할별 쓰기 범위 엔벨로프를 사용합니다.
  - 리서치 모드는 모든 항목에 `owner=self`, `worklog claim --owner self`, 명시적 `scope check --allow` / `verify --allow` 경로 접두사 목록을 사용합니다. 의사 결정 모드는 `human`으로 고정되며, 번들 스킬은 에이전트가 `advisor`로 전환하지 말라고 지시합니다.
  - `rsteam` 자체는 호스트에 독립적이며 모드를 저장하지 않습니다. 모드 동작은 프리셋과 설치된 스킬이 정의합니다. `RSTEAM_ROLE`은 `worklog claim`만 제한하며 샌드박스가 아닙니다.
- **인간 전용 게이트**: 게이트 항목 수락/반환, 실험 실행 승인/거부, 승인/결정/아키텍처 자동 설정 변경 및 기타 인간 전용 작업은 인간이 대화형 터미널 또는 `rsteam ui`를 통해 행동하지 않는 한 비대화형 에이전트 세션에서 거부됩니다(`exit 4`).
- **워크스페이스 잠금 및 재시도**: `.research/.lock`과 `--idempotency-key`는 보호된 워크로그, 실험, 아키텍처, 결정, 증거, 설계, 문헌 변경을 다룹니다. `init`, `setup`, `approve`, `exp reject`, `config`, `migrate` 또는 Zotero 쓰기(Zotero 라이브러리 및 키 캐시에 씀)는 **다루지 않습니다**. 멱등 키는 명령에 바인딩되지 않으므로 다른 작업에 같은 키를 재사용하지 마세요.
- **드라이런 범위 제한**: `--dry-run`은 구현된 곳(`migrate apply`, `migrate rollback` 및 보호된 워크스페이스 변경 포함)에서 아무것도 쓰지 않지만 인간 전용 게이트나 승인 프롬프트를 우회하지 않으며 `ui --dry-run`은 드라이런이 아니고 Zotero 읽기는 네트워크에 접속할 수 있습니다.
- **Orchestrator 및 ACP 지원**: `rsteam resume`, `rsteam next`, `rsteam verify`, `rsteam state`, 그리고 `RSTEAM_ROOT` / `RSTEAM_ACTOR` / `RSTEAM_ROLE` 환경 변수 주입. 로컬 `.research/.lock`, `.research/.idempotency.json`, `team/` 캐시는 내부 파일입니다.
- **가벼운 호스트 리마인더**: `rsteam reminder`는 SHA-256 상태 지문이 포함된 짧은 읽기 전용 프로젝트 리마인더를 반환하며 `--since`로 바뀌지 않은 출력을 생략할 수 있어 래퍼나 프롬프트 훅에서 사용할 수 있습니다. `rsteam hook claude`, `rsteam hook codex`, `rsteam hook agy`는 각각 Claude Code(SessionStart/UserPromptSubmit), Codex(SessionStart/UserPromptSubmit), Antigravity(SessionStart/PreInvocation) 훅에 연결합니다. 래퍼 프로토콜과 호스트별 훅 설정은 [docs/adapters.md](adapters.md#7-reminder-injection-all-hosts)를 참조하세요.
- **크로스 플랫폼 스킬**: `rsteam setup`은 마커로 경계가 지정된 `AGENTS.md` 프로토콜, 6개의 표준 `.agents/skills/`(`research-core`, `research-design`, `research-experiment`, `research-literature`, `research-review`, `research-write`), 선택적 `CLAUDE.md` 포인터를 설치합니다. 스킬에는 팀 및 리서치 모드의 소유권, 위임, 범위, 종료 코드, 안전, 명령 예시가 포함됩니다.
- **독립 로컬 대시보드(`rsteam ui`)**: 제로 빌드 `127.0.0.1` 웹 UI로 워크로그 수락/반환, 실험 승인/거부/취소, 대화형 SVG 아키텍처 캔버스(패닝, 확대/축소, 다중 선택, 인용 복사, 지속 메모, 자동 정렬/아카이브/복원), 읽기 목록, 활동 타임라인, 산출물 미리보기, 라이트/다크 테마, 중국어/영어 전환을 제공합니다. 서버는 실행 중인 동안 시작 시 출력된 재사용 가능한 부트스트랩 링크를 수락하고 세션을 HttpOnly 쿠키에 보관하며, 프레임 삽입 방지 헤더를 보내고 교차 출처 API 요청을 거부합니다.

## 요구 사항

- Node.js `>= 22`

## 설치

npm에서 CLI를 설치합니다(`rsteam`과 `research-team` 명령이 모두 제공됩니다):

```bash
npm install -g research-team-cli
```

로컬 체크아웃을 사용하는 경우 대신 로컬로 연결합니다:

```bash
cd /path/to/research-team-cli
npm install
npm link
```

확인:

```bash
rsteam --help
rsteam schema
```

`research-team` 별칭도 함께 설치됩니다.

### 전역 설정(머신당 한 번)

저장소마다 긴 프롬프트를 붙여 넣지 말고, 전역 라우터 규칙, 여섯 개의 스킬, 리마인더 hook을 한 번만 호스트 사용자 설정에 설치하세요. 사용하는 호스트를 선택합니다:

```bash
rsteam setup --global --host all
# 또는 단일 호스트: codex, claude, agy
rsteam setup --global --host codex
```

설치 프로그램은 기존 설정이나 다른 hook을 덮어쓰지 않고 자기 항목만 병합하며, 다시 실행해도 안전합니다. `--dry-run`으로 미리 보고 `--no-hooks`로 hook 설정을 건너뛸 수 있습니다. 설치 후에는 호스트를 다시 불러오거나 재시작하고 표시되는 hook 신뢰 확인을 수락하세요.

새 프로젝트에서는 Agent에게 “rsteam으로 연구 워크플로를 시작해 줘: <목표>”라고 말하기만 하면 됩니다. 이미 `.research/`가 있는 프로젝트는 평소처럼 세션을 열면 hook이 짧은 상태 알림을 주입하고 전역 스킬이 Agent를 작업 공간으로 안내합니다. 무관한 프로젝트에서는 완전히 조용히 동작합니다. 업그레이드 후 같은 명령에 `--force`를 붙여 다시 실행하면 번들 스킬을 갱신합니다.

### 설치된 프롬프트와 스킬 업데이트

패키지를 업그레이드한 뒤 다음 명령으로 프로젝트의 설치 파일을 갱신하세요:

```bash
rsteam setup --target all --force
```

`setup`은 항상 마커로 경계가 지정된 `AGENTS.md` 블록을 최신으로 유지합니다. `--force`를 전달하지 않으면 `.agents/skills/` 아래 기존 파일(또는 사용자 지정 `--skills-dir`)은 그대로 유지되므로, 현재 번들 스킬과 수정 사항을 설치하려면 `--force`를 사용하세요.

## 빠른 시작

```bash
# 1. 연구 워크스페이스 초기화(.research/worklog/plan.json 생성 + git init)
rsteam init --objective "Evaluate sparse attention on long-context QA"

# 2. AGENTS.md 규칙 및 공용 .agents/skills/ 설치
rsteam setup --target all

# 3. 한 번의 호출로 컨텍스트 재개(읽기 전용)
rsteam resume --compact

# 4. Orchestrator / ACP 스케줄러용 디스패치 뷰(읽기 전용)
rsteam next

# 5. 팀 역할 범위 검사 또는 리서치 모드의 명시적 허용 목록 검사(둘 다 읽기 전용)
rsteam scope check --role reviewer --base origin/main --head HEAD
rsteam scope check --allow src,tests --paths "src/attention.js,tests/attention.test.js"

# 6. 산출물, 범위, 명명, 연결된 아키텍처 검증(읽기 전용)
rsteam verify --item t-01 --base main --head HEAD
rsteam verify --item t-02 --allow src,tests --paths "src/model.js,tests/model.test.js"

# 7. 독립 로컬 웹 대시보드 열기(항목/실행에 대한 인간 승인)
rsteam ui --port 3847
```

6단계에서 종료 코드 `0`은 검증이 실행되었다는 뜻일 뿐입니다. `data.ok`를 확인하세요(false는 FAIL). 명명 및 아키텍처 레이아웃 발견 사항은 경고로 보고되며 그 자체로 `data.ok`를 false로 만들지 않습니다.

## 명령 개요

| 명령 | 용도 |
| --- | --- |
| `init` | `.research/`와 git 저장소 초기화(멱등, 절대 커밋하지 않음) |
| `resume` | 간결한 읽기 전용 컨텍스트 브리프(`--compact`, `--since`, `--item`) |
| `state` | DSH `research_state`와 일치하는 전체 워크스페이스 상태 |
| `next` | 스케줄러 디스패치 뷰(`--role`, `--resource`) |
| `reminder` | 호스트 주입용 짧은 읽기 전용 프로젝트 리마인더(`--format text` 또는 `json`, `--since <fingerprint>`, `--max-chars <n>`) |
| `hook` | 리마인더 주입을 위한 호스트 수명 주기 어댑터(`claude`/`codex`/`agy`; Claude와 Codex는 SessionStart/UserPromptSubmit, Antigravity는 SessionStart/PreInvocation, `--force`, `--heartbeat <0-100>`) |
| `verify` | 검증 패킷(범위, 문서 명명, 산출물, 아키텍처 검사); `--item <id> [--allow <prefixes>] [--paths <files>]` |
| `worklog` | `init`, `plan`, `list`, `get`, `update`, `claim`, `gate`, `note`, `progress`, `decision-mode`; `claim`에는 `--owner`가 필수 |
| `exp` | `policy`, `list`, `get`, `register`, `prepare`, `check-start`, `start`, `check-stop`, `finish`, `cancel`, `reject`; `cancel`의 별칭은 `withdraw`/`revoke` |
| `arch` | `list`, `get`, `save --input\|--stdin`, `check`, `arrange`, `archive`, `restore`, `remove` |
| `design` | `list`, `get`, `save`(`docs/design/<id>.md` 생성) |
| `decision` | `append`, `list` |
| `evidence` | `append`, `list` |
| `scope` | 팀 엔벨로프용 `check --role <role>` 또는 리서치 모드 명시적 접두사용 `check --allow <prefixes>`; 상호 배타적 |
| `lit` | `list`, `get`, `category`, `remove-category`, `add`, `update`, `remove` |
| `zotero` | 로컬 Zotero API 클라이언트; `RSTEAM_ZOTERO_API_KEY`/`RSTEAM_ZOTERO_SERVER_ID` 또는 `~/.config/research-team-cli/zotero-key.json`의 캐시 키 파일을 읽음(레거시 DSH 캐시는 읽기 전용 폴백) |
| `migrate` | Pre-0.4 Markdown 워크로그 마이그레이션(`scan`, `plan`, `apply`, `verify`, `rollback`; `apply`/`rollback`은 `--dry-run` 지원) |
| `approve` | **인간 전용**: `approve item <id> --decision accept\|return`, `approve exp <run> --decision approved\|rejected` |
| `config` | `get`(읽기 전용); **인간 전용**: `approval`, `decision-mode`, `arch-auto` |
| `setup` | `AGENTS.md` 블록, `.agents/skills/`, 선택적 `CLAUDE.md` 설치 |
| `ui` | 로컬 `127.0.0.1` 대시보드 시작 |
| `schema` | 버전이 지정된 JSON Schema 인트로스펙션 |

## 팀 모드와 리서치 모드 비교

| 항목 | 팀 워크스페이스 | 리서치 모드(단일 연구자) |
| --- | --- | --- |
| 항목 소유자 | 8개 역할 소유자 중 하나 | `self` |
| 클레임 | `worklog claim --id <id> --owner <role>` | `worklog claim --id <id> --owner self` |
| 쓰기 범위 | `scope check --role <role> --base <base> --head <head>`(역할 엔벨로프) | `scope check --allow <prefixes> --base <base> --head <head>` 또는 `--paths` |
| 검증 범위 | 항목의 역할과 diff를 읽음(`--base/--head` 또는 `--paths`) | 동일한 `--allow <prefixes>`와 변경 경로를 전달. `--allow`가 없으면 경로/diff가 있을 때 경고와 함께 범위를 건너뜀 |
| 의사 결정 모드 | 기본 `human`; 팀은 정책이 허용하는 경우 `advisor` 사용 가능 | `human` 고정; `advisor`를 활성화하지 마세요 |
| 서브에이전트 | 팀 프로토콜이 조정 | 주 에이전트가 `.research/`/`runs/`의 유일한 작성자이며 임시 서브에이전트는 읽고 발견 사항을 반환 |

CLI는 실행 중인 호스트 프리셋을 추론하지 않습니다. 호스트 프롬프트와 워크스페이스 항목 소유자가 식별하는 모드를 따르고, 불확실한 경우 단독 프로젝트에는 `owner=self`와 명시적 `--allow` 접두사를 사용하세요.

## 환경 변수

- `RSTEAM_ROOT`: 프로젝트 루트 재정의(하나의 `.research/` 원장을 공유하는 git worktree에 적합)
- `RSTEAM_ACTOR`: 누가 `history` 및 `PROGRESS.md`에서 변경을 수행했는지 기록(예: `codex`, `claude`, `antigravity`)
- `RSTEAM_ROLE`: 에이전트 세션이 클레임할 수 있는 역할 제한; `worklog claim`에만 영향
- `RSTEAM_REMINDER_STATE_DIR`: `rsteam hook claude`, `rsteam hook codex`, `rsteam hook agy`가 사용하는 세션별 캐시 디렉터리 재정의(기본값 `~/.config/research-team-cli/reminders`); 프로젝트 워크스페이스 밖에 두세요.
- `RSTEAM_ZOTERO_API_KEY` / `RSTEAM_ZOTERO_SERVER_ID` / `RSTEAM_ZOTERO_KEY_FILE`: 위임된 Zotero 인증
- `RSTEAM_ZOTERO_URL`: Zotero 로컬 API URL 재정의(기본값 `http://127.0.0.1:23119/api`)
- `RSTEAM_HUMAN_APPROVAL`: **테스트 하네스 전용**(`1`은 계약 테스트에서 인간 게이트 검사를 우회). 에이전트는 절대 설정해서는 안 되며 사용자 승인 메커니즘이 아닙니다.

Codex, Claude Code, Antigravity Orchestrator, ACP, 리서치 모드 및 DSH 통합 안내는 [docs/adapters.md](adapters.md)를 참조하세요.

## 검사 및 테스트

```bash
npm run check
npm test
```

## 라이선스

MIT
