# research-team-cli (`rsteam`)

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <strong>Deutsch</strong> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

Universelle **Agent-native CLI** zur Verwaltung von Forschungsarbeitsbereichen. Sie verwendet dasselbe `.research/`- und `runs/`-Statusformat wie die Team- und Forschungsmodus-Arbeitsbereiche von `dsh-research-team-preset` und läuft mit **Codex**, **Claude Code**, **Antigravity (Standard- und Orchestrator-Modus)**, **Cursor**, **Gemini CLI** sowie externen **ACP-Multi-Agent-Schedulern**.

**Version 0.1.0** · **Aktualisiert 2026-12-26**

## Hauptfunktionen

- **Gemeinsamer Forschungszustand**: `.research/` und `runs/` sind mit den Protokollen von `dsh-research-team-preset` für Worklogs, `PROGRESS.md`, Entscheidungen, Evidenz, Designs, Architekturkarten (dagre-Layout), Experimentmanifeste, Pipeline-Richtlinien, Leselisten und Zotero-Logs kompatibel.
- **Agent-native CLI-Vereinbarung**:
  - Automatische TTY-Erkennung: Nicht-TTY-Befehlsergebnisse sind JSON-Hüllen — Erfolg `{ "ok": true, "data": ..., "meta": ... }`, Fehler `{ "ok": false, "error": ..., "meta": ... }`; Fehler enthalten normalerweise kein `data`. Die TTY-Ausgabe ist lesbarer Text; mit `--format json|text` lässt sie sich überschreiben. `--help`, `<resource> --help` und Aufrufe ohne Argumente geben Klartext aus.
  - Progressives `--help` (destruktive Aktionen sind mit `[destructive]` markiert) und versionierte `rsteam schema <resource.action>`-Introspektion.
  - Exit-Codes: `0` Erfolg (der Befehl wurde ausgeführt), `1` Laufzeitfehler, `2` `fix_input`, `3` `pause_and_review`, `4` `human_approval`, `5` `external_unavailable`.
  - **Prüfungen melden FAIL über `data.ok`**: `verify`, `scope check` und `migrate verify` beenden sich weiterhin mit `0`, wenn sie laufen und Probleme finden. Prüfen Sie immer `data.ok`, `data.blockingIssues` oder `data.violations`; routen Sie nicht allein anhand von Exit-Code 0.
  - Lokale Lesebefehle (`resume`, `state`, `next`, lokales `list`/`get`/`check`, `schema`) schreiben keinen Projektzustand. Zotero-Lesebefehle können auf das Netzwerk zugreifen und Dateien im Anmeldedaten-Cache wiederverwenden oder aktualisieren.
- **Team- und Einzelforscher-Workflows (Forschungsmodus)**:
  - Team-Arbeitsbereiche verwenden acht Rolleneigentümer (`advisor`, `researcher`, `data`, `designer`, `builder`, `runner`, `reviewer`, `writer`) und rollenspezifische Schreibbereichs-Hüllen.
  - Der Forschungsmodus verwendet `owner=self` für jedes Element, `worklog claim --owner self` und eine explizite Präfixliste mit `scope check --allow` / `verify --allow`. Sein Entscheidungsmodus ist fest auf `human` gesetzt; die mitgelieferten Skills weisen Agenten an, nicht auf `advisor` umzuschalten.
  - `rsteam` selbst ist host-unabhängig und speichert keinen Modus; die Presets und installierten Skills definieren das Modusverhalten. `RSTEAM_ROLE` beschränkt nur `worklog claim` und ist keine Sandbox.
- **Nur für Menschen vorgesehene Gates**: Annehmen/Zurückgeben von gated Elementen, Genehmigen/Ablehnen von Experimentläufen, Ändern von Genehmigungs-, Entscheidungs- und Architektur-Auto-Einstellungen sowie andere ausschließlich menschliche Aktionen werden in nicht-interaktiven Agentensitzungen abgelehnt (`exit 4`), sofern ein Mensch nicht über ein interaktives Terminal oder `rsteam ui` handelt.
- **Arbeitsbereichssperren und Wiederholungen**: `.research/.lock` und `--idempotency-key` decken geschützte Worklog-, Experiment-, Architektur-, Entscheidungs-, Evidenz-, Design- und Literaturänderungen ab. Sie decken `init`, `setup`, `approve`, `exp reject`, `config`, `migrate` oder Zotero-Schreibvorgänge (die in die Zotero-Bibliothek und ihren Schlüsselcache schreiben) **nicht** ab. Idempotenzschlüssel sind nicht an einen Befehl gebunden; verwenden Sie einen Schlüssel niemals für eine andere Operation wieder.
- **Gültigkeitsbereich von Dry Runs**: `--dry-run` schreibt überall dort nichts, wo es implementiert ist (einschließlich `migrate apply` und `migrate rollback` sowie geschützter Arbeitsbereichsänderungen), umgeht aber keine menschlichen Gates oder Genehmigungsabfragen; `ui --dry-run` ist kein Dry Run, und Zotero-Lesevorgänge können weiterhin auf das Netzwerk zugreifen.
- **Orchestrator- und ACP-bereit**: `rsteam resume`, `rsteam next`, `rsteam verify`, `rsteam state` sowie Umgebungsinjektion über `RSTEAM_ROOT` / `RSTEAM_ACTOR` / `RSTEAM_ROLE`. Die lokalen Dateien `.research/.lock`, `.research/.idempotency.json` und der `team/`-Cache sind interne Dateien.
- **Leichte Host-Erinnerungen**: `rsteam reminder` liefert eine kurze, schreibgeschützte Projektstatus-Erinnerung mit SHA-256-Zustandsfingerabdruck; `--since` unterdrückt unveränderte Ausgaben für Wrapper und Prompt-Hooks. `rsteam hook claude`, `rsteam hook codex` und `rsteam hook agy` verbinden sie mit den SessionStart-/UserPromptSubmit-Hooks von Claude Code und Codex sowie den SessionStart-/PreInvocation-Hooks von Antigravity; Wrapper-Protokoll und Hook-Konfiguration stehen in [docs/adapters.md](adapters.md#7-reminder-injection-all-hosts).
- **Plattformübergreifende Skills**: `rsteam setup` installiert ein markerbegrenztes `AGENTS.md`-Protokoll, sechs Standard-Skills unter `.agents/skills/` (`research-core`, `research-design`, `research-experiment`, `research-literature`, `research-review`, `research-write`) und einen optionalen `CLAUDE.md`-Verweis. Die Skills enthalten Beispiele zu Eigentümerschaft, Delegation, Bereich, Exit-Codes, Sicherheit und Befehlen für Team und Forschungsmodus.
- **Eigenständiges lokales Dashboard (`rsteam ui`)**: Zero-Build-Web-UI auf `127.0.0.1` mit Worklog-Annahme/-Rückgabe, Experiment-Genehmigung/-Ablehnung/-Abbruch, interaktiver SVG-Architekturleinwand (Verschieben, Zoomen, Mehrfachauswahl, Zitatkopie, dauerhafte Notizen, Anordnen/Archivieren/Wiederherstellen), Leseliste, Aktivitätszeitachse, Vorschau von Ergebnissen, hellem/dunklem Design und ZH/EN-Umschaltung. Der Server akzeptiert den beim Start ausgegebenen wiederverwendbaren Bootstrap-Link, solange er läuft, hält die Sitzung in einem HttpOnly-Cookie, sendet Header gegen das Einbetten in Frames und lehnt API-Anfragen von anderen Ursprüngen ab.

## Voraussetzungen

- Node.js `>= 22`

## Installation

Installieren Sie die CLI aus npm (sowohl `rsteam` als auch `research-team` werden verfügbar):

```bash
npm install -g research-team-cli
```

Für einen lokalen Checkout verlinken Sie sie stattdessen lokal:

```bash
cd /path/to/research-team-cli
npm install
npm link
```

Prüfen:

```bash
rsteam --help
rsteam schema
```

Der Alias `research-team` wird ebenfalls installiert.

### Globale Einrichtung (einmal pro Rechner)

Statt in jedem Repository einen langen Prompt einzufügen, installieren Sie die globale Router-Regel, die sechs Skills und den Erinnerungs-Hook einmalig in der Benutzerkonfiguration des Hosts. Wählen Sie die verwendeten Hosts:

```bash
rsteam setup --global --host all
# oder einen einzelnen Host: codex, claude, agy
rsteam setup --global --host codex
```

Der Installer führt seine Einträge mit der vorhandenen Konfiguration zusammen, ohne andere Einstellungen oder Hooks zu ersetzen; ein erneuter Lauf ist sicher. Mit `--dry-run` sehen Sie eine Vorschau, mit `--no-hooks` überspringen Sie die Hook-Konfiguration. Laden oder starten Sie den Host danach neu und bestätigen Sie eine eventuelle Vertrauensabfrage für den Hook.

In einem neuen Projekt sagen Sie dem Agenten einfach: „Starte mit rsteam einen Forschungs-Workflow: <dein Ziel>.“ In einem vorhandenen `.research/`-Arbeitsbereich öffnen Sie die Sitzung wie gewohnt: Der Hook spielt die kurze Statuserinnerung ein, und der globale Skill leitet den Agenten zum Arbeitsbereich. Unbeteiligte Projekte bleiben völlig still. Nach einem Upgrade aktualisieren Sie die mitgelieferten Skills mit demselben Befehl plus `--force`.

### Installierte Prompts und Skills aktualisieren

Nach einem Paket-Upgrade aktualisieren Sie die installierten Dateien eines Projekts mit:

```bash
rsteam setup --target all --force
```

`setup` hält den markerbegrenzten `AGENTS.md`-Block immer aktuell. Bestehende Dateien unter `.agents/skills/` (oder einem benutzerdefinierten `--skills-dir`) bleiben unverändert, sofern nicht `--force` übergeben wird; verwenden Sie also `--force`, um die aktuelle mitgelieferte Skills samt Korrekturen zu installieren.

## Schnellstart

```bash
# 1. Forschungsarbeitsbereich initialisieren (.research/worklog/plan.json erzeugen + git init)
rsteam init --objective "Evaluate sparse attention on long-context QA"

# 2. AGENTS.md-Regeln und universelle .agents/skills/ installieren
rsteam setup --target all

# 3. Einmaliger Aufruf zur Kontextwiederaufnahme (schreibgeschützt)
rsteam resume --compact

# 4. Dispatch-Ansicht für Orchestrator-/ACP-Scheduler (schreibgeschützt)
rsteam next

# 5. Team-Rollenbereichsprüfung oder explizite Allowlist-Prüfung im Forschungsmodus (beide schreibgeschützt)
rsteam scope check --role reviewer --base origin/main --head HEAD
rsteam scope check --allow src,tests --paths "src/attention.js,tests/attention.test.js"

# 6. Ergebnisse, Bereich, Benennung und verknüpfte Architekturen verifizieren (schreibgeschützt)
rsteam verify --item t-01 --base main --head HEAD
rsteam verify --item t-02 --allow src,tests --paths "src/model.js,tests/model.test.js"

# 7. Eigenständiges lokales Web-Dashboard öffnen (menschliche Genehmigung von Elementen/Läufen)
rsteam ui --port 3847
```

In Schritt 6 bedeutet Exit-Code `0` nur, dass die Verifikation gelaufen ist: Prüfen Sie `data.ok` (false bedeutet FAIL). Befunde zu Benennung und Architekturlayout werden als Warnungen gemeldet und setzen `data.ok` nicht für sich allein auf false.

## Befehlsübersicht

| Befehl | Zweck |
| --- | --- |
| `init` | `.research/` und das Git-Repository initialisieren (idempotent, committet nie) |
| `resume` | Kompakte schreibgeschützte Kontextübersicht (`--compact`, `--since`, `--item`) |
| `state` | Vollständiger Arbeitsbereichszustand entsprechend DSH `research_state` |
| `next` | Scheduler-Dispatch-Ansicht (`--role`, `--resource`) |
| `reminder` | Kurze schreibgeschützte Projekt-Erinnerung für die Host-Injektion (`--format text` oder `json`, `--since <fingerprint>`, `--max-chars <n>`) |
| `hook` | Host-Lebenszyklusadapter für die Erinnerungsinjektion (`claude`/`codex`/`agy`; SessionStart/UserPromptSubmit für Claude und Codex, SessionStart/PreInvocation für Antigravity; `--force`, `--heartbeat <0-100>`) |
| `verify` | Verifikationspaket (Bereich, Dokumentbenennung, Ergebnisse, Architekturprüfungen); `--item <id> [--allow <prefixes>] [--paths <files>]` |
| `worklog` | `init`, `plan`, `list`, `get`, `update`, `claim`, `gate`, `note`, `progress`, `decision-mode`; `--owner` ist bei `claim` erforderlich |
| `exp` | `policy`, `list`, `get`, `register`, `prepare`, `check-start`, `start`, `check-stop`, `finish`, `cancel`, `reject`; `cancel` hat die Aliase `withdraw`/`revoke` |
| `arch` | `list`, `get`, `save --input\|--stdin`, `check`, `arrange`, `archive`, `restore`, `remove` |
| `design` | `list`, `get`, `save` (erstellt `docs/design/<id>.md`) |
| `decision` | `append`, `list` |
| `evidence` | `append`, `list` |
| `scope` | `check --role <role>` für Team-Hüllen oder `check --allow <prefixes>` für explizite Präfixe im Forschungsmodus; schließen sich gegenseitig aus |
| `lit` | `list`, `get`, `category`, `remove-category`, `add`, `update`, `remove` |
| `zotero` | Lokaler Zotero-API-Client; liest `RSTEAM_ZOTERO_API_KEY`/`RSTEAM_ZOTERO_SERVER_ID` oder eine Schlüssel-Cachedatei unter `~/.config/research-team-cli/zotero-key.json` (Legacy-DSH-Cache dient nur als schreibgeschützter Fallback) |
| `migrate` | Migration von Pre-0.4-Markdown-Worklogs (`scan`, `plan`, `apply`, `verify`, `rollback`; `apply`/`rollback` unterstützen `--dry-run`) |
| `approve` | **Nur für Menschen**: `approve item <id> --decision accept\|return`, `approve exp <run> --decision approved\|rejected` |
| `config` | `get` (schreibgeschützt); **nur für Menschen**: `approval`, `decision-mode`, `arch-auto` |
| `setup` | `AGENTS.md`-Block, `.agents/skills/` und optionales `CLAUDE.md` installieren |
| `ui` | Lokales `127.0.0.1`-Dashboard starten |
| `schema` | Versionierte JSON-Schema-Introspektion |

## Team-Modus und Forschungsmodus

| Aspekt | Team-Arbeitsbereich | Forschungsmodus (Einzelforscher) |
| --- | --- | --- |
| Elementeigentümer | Einer der acht Rolleneigentümer | `self` |
| Anspruch | `worklog claim --id <id> --owner <role>` | `worklog claim --id <id> --owner self` |
| Schreibbereich | `scope check --role <role> --base <base> --head <head>` (Rollenhüllen) | `scope check --allow <prefixes> --base <base> --head <head>` oder `--paths` |
| Bereichsprüfung | Liest Rolle und Diff des Elements (`--base/--head` oder `--paths`) | Dieselben `--allow <prefixes>` und geänderten Pfade übergeben; ohne `--allow` wird die Bereichsprüfung bei vorhandenen Pfaden/Diff mit Warnung übersprungen |
| Entscheidungsmodus | Standard `human`; Team darf `advisor` nutzen, wo die Richtlinie es erlaubt | Fest `human`; `advisor` nicht aktivieren |
| Subagenten | Werden durch das Team-Protokoll koordiniert | Der Hauptagent schreibt allein in `.research/`/`runs/`; temporäre Subagenten lesen und melden Befunde |

Die CLI versucht nicht zu erraten, welches Host-Preset läuft. Folgen Sie dem Modus, den der Host-Prompt und die Elementeigentümer des Arbeitsbereichs ausweisen; im Zweifel verwenden Sie für ein Solo-Projekt `owner=self` und explizite `--allow`-Präfixe.

## Umgebungsvariablen

- `RSTEAM_ROOT`: Projektstamm überschreiben (ideal für Git-Worktrees, die ein `.research/`-Journal teilen)
- `RSTEAM_ACTOR`: Zeichnet auf, wer Änderungen in `history` und `PROGRESS.md` ausgeführt hat (z. B. `codex`, `claude`, `antigravity`)
- `RSTEAM_ROLE`: Beschränkt, welche Rolle eine Agentensitzung beanspruchen darf; wirkt nur auf `worklog claim`
- `RSTEAM_REMINDER_STATE_DIR`: überschreibt das sitzungsbezogene Cache-Verzeichnis von `rsteam hook claude`, `rsteam hook codex` und `rsteam hook agy` (Standard `~/.config/research-team-cli/reminders`); außerhalb des Projekt-Arbeitsbereichs halten.
- `RSTEAM_ZOTERO_API_KEY` / `RSTEAM_ZOTERO_SERVER_ID` / `RSTEAM_ZOTERO_KEY_FILE`: delegierte Zotero-Authentifizierung
- `RSTEAM_ZOTERO_URL`: lokale Zotero-API-URL überschreiben (Standard `http://127.0.0.1:23119/api`)
- `RSTEAM_HUMAN_APPROVAL`: **nur für Test-Harness** (`1` umgeht in Vertragstests die Mensch-Gate-Prüfungen). Agenten dürfen sie niemals setzen; sie ist kein Nutzer-Genehmigungsmechanismus.

Siehe [docs/adapters.md](adapters.md) für Integrationshinweise zu Codex, Claude Code, Antigravity Orchestrator, ACP, Forschungsmodus und DSH.

## Prüfungen und Tests

```bash
npm run check
npm test
```

## Lizenz

MIT
