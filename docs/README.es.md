# research-team-cli (`rsteam`)

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <strong>Español</strong> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

CLI **agent-native** universal para gestionar espacios de trabajo de investigación. Utiliza el mismo formato de estado `.research/` y `runs/` que los espacios de trabajo en modo equipo y modo de investigación de `dsh-research-team-preset` y funciona en **Codex**, **Claude Code**, **Antigravity (modos Standard y Orchestrator)**, **Cursor**, **Gemini CLI** y **planificadores multiagente ACP** externos.

**Versión 0.1.2** · **Actualizado 2026-12-30**

## Funciones clave

- **Estado de investigación compartido**: `.research/` y `runs/` son compatibles con los protocolos de `dsh-research-team-preset` para worklogs, `PROGRESS.md`, decisiones, evidencia, diseños, tarjetas de arquitectura (diseño dagre), manifiestos de experimentos, políticas de pipeline, listas de lectura y registros de Zotero.
- **Contrato CLI agent-native**:
  - Detección automática de TTY: los resultados de comandos sin TTY son sobres JSON — éxito `{ "ok": true, "data": ..., "meta": ... }`, fallo `{ "ok": false, "error": ..., "meta": ... }`; los fallos normalmente no tienen `data`. La salida de TTY es texto legible; se puede sobrescribir con `--format json|text`. `--help`, `<resource> --help` y las invocaciones sin argumentos imprimen texto plano.
  - `--help` progresivo (las acciones destructivas se marcan como `[destructive]`) e introspección versionada `rsteam schema <resource.action>`.
  - Códigos de salida: `0` éxito (el comando se ejecutó), `1` error de ejecución, `2` `fix_input`, `3` `pause_and_review`, `4` `human_approval`, `5` `external_unavailable`.
  - **Las comprobaciones informan FAIL dentro de `data.ok`**: `verify`, `scope check` y `migrate verify` siguen saliendo con `0` cuando se ejecutan y encuentran problemas. Inspecciona siempre `data.ok`, `data.blockingIssues` o `data.violations`; no decidas solo por el código de salida 0.
  - Los comandos de lectura locales (`resume`, `state`, `next`, `list`/`get`/`check` locales, `schema`) no escriben el estado del proyecto. Los comandos de lectura de Zotero pueden acceder a la red y reutilizar o actualizar archivos de caché de credenciales.
- **Flujos de trabajo de equipo e investigador único (modo de investigación)**:
  - Los espacios de trabajo de equipo usan ocho propietarios de rol (`advisor`, `researcher`, `data`, `designer`, `builder`, `runner`, `reviewer`, `writer`) y sobres de escritura por rol.
  - El modo de investigación usa `owner=self` en cada elemento, `worklog claim --owner self` y una lista explícita de prefijos con `scope check --allow` / `verify --allow`. Su modo de decisión está fijo en `human`; las habilidades incluidas indican a los agentes que no cambien a `advisor`.
  - `rsteam` en sí es agnóstico al anfitrión y no persiste un modo; los presets y las habilidades instaladas definen el comportamiento del modo. `RSTEAM_ROLE` solo restringe `worklog claim` y no es una sandbox.
- **Puertas solo para humanos**: aceptar/devolver elementos con puerta, aprobar/rechazar ejecuciones, cambiar los ajustes de aprobación, modo de decisión y archivado automático de arquitectura, y otras acciones solo para humanos se rechazan en sesiones de agente no interactivas (`exit 4`), salvo que una persona actúe mediante una terminal interactiva o `rsteam ui`.
- **Bloqueos del espacio de trabajo y reintentos**: `.research/.lock` y `--idempotency-key` cubren mutaciones protegidas de worklog, experimentos, arquitectura, decisiones, evidencia, diseño y literatura. **No** cubren `init`, `setup`, `approve`, `exp reject`, `config`, `migrate` ni escrituras de Zotero (que escriben en la biblioteca de Zotero y su caché de claves). Las claves de idempotencia no están vinculadas a un comando; nunca reutilices una clave para una operación distinta.
- **Alcance de las ejecuciones en seco**: `--dry-run` no escribe nada donde está implementado (incluidos `migrate apply` y `migrate rollback`, y las mutaciones protegidas del espacio de trabajo), pero no omite puertas humanas ni solicitudes de aprobación; `ui --dry-run` no es una ejecución en seco y las lecturas de Zotero aún pueden acceder a la red.
- **Listo para Orchestrator y ACP**: `rsteam resume`, `rsteam next`, `rsteam verify`, `rsteam state`, e inyección de entorno `RSTEAM_ROOT` / `RSTEAM_ACTOR` / `RSTEAM_ROLE`. Los archivos locales `.research/.lock`, `.research/.idempotency.json` y la caché `team/` son internos.
- **Recordatorios ligeros para el anfitrión**: `rsteam reminder` devuelve un breve recordatorio de solo lectura del estado del proyecto con una huella de estado SHA-256; `--since` suprime la salida sin cambios para envoltorios y hooks de prompt. `rsteam hook claude`, `rsteam hook codex` y `rsteam hook agy` lo conectan a los hooks SessionStart/UserPromptSubmit de Claude Code y Codex, y a los hooks SessionStart/PreInvocation de Antigravity; el protocolo de envoltura y la configuración de los hooks están en [docs/adapters.md](adapters.md#7-reminder-injection-all-hosts).
- **Habilidades multiplataforma**: `rsteam setup` instala un protocolo `AGENTS.md` delimitado por marcadores, seis habilidades estándar en `.agents/skills/` (`research-core`, `research-design`, `research-experiment`, `research-literature`, `research-review`, `research-write`) y un puntero opcional `CLAUDE.md`. Las habilidades incluyen ejemplos de propiedad, delegación, alcance, códigos de salida, seguridad y comandos para equipo y modo de investigación.
- **Panel local independiente (`rsteam ui`)**: interfaz web `127.0.0.1` sin compilación con aceptación/devolución de worklog, aprobación/rechazo/cancelación de experimentos, lienzo de arquitectura SVG interactivo (desplazar, zoom, selección múltiple, copia de citas, notas persistentes, organizar/archivar/restaurar), lista de lectura, línea de tiempo de actividad, vista previa de entregables, temas claro/oscuro y cambio ZH/EN. El servidor acepta el enlace de inicio reutilizable impreso al arrancar mientras está en ejecución, mantiene la sesión en una cookie HttpOnly, envía cabeceras anti-iframe y rechaza las peticiones API de otro origen.

## Requisitos

- Node.js `>= 22`

## Instalación

Instale la CLI desde npm (tanto `rsteam` como `research-team` quedan disponibles):

```bash
npm install -g research-team-cli
```

Para un checkout local, enlácelo en su lugar:

```bash
cd /path/to/research-team-cli
npm install
npm link
```

Verificación:

```bash
rsteam --help
rsteam schema
```

También se instala el alias `research-team`.

### Configuración global (una vez por máquina)

En lugar de pegar una indicación larga en cada repositorio, instala una vez la regla de enrutamiento global, las seis habilidades y el hook de recordatorio en la configuración de usuario del anfitrión. Elige el anfitrión o los anfitriones que uses:

```bash
rsteam setup --global --host all
# o un solo anfitrión: codex, claude, agy
rsteam setup --global --host codex
```

El instalador fusiona sus entradas con la configuración existente sin reemplazar otros ajustes ni hooks; volver a ejecutarlo es seguro. Usa `--dry-run` para previsualizar o `--no-hooks` para omitir la configuración de hooks. Después de instalar, recarga o reinicia el anfitrión y acepta cualquier solicitud de confianza del hook que muestre.

En un proyecto nuevo, solo dile al agente: «Usa rsteam para iniciar un flujo de investigación: <tu objetivo>.» En un espacio de trabajo que ya tiene `.research/`, abre la sesión de forma normal: el hook inyecta el breve recordatorio de estado y la habilidad global guía al agente hacia el espacio de trabajo. Los proyectos no relacionados permanecen en silencio. Tras una actualización, vuelve a ejecutar el mismo comando con `--force` para refrescar las habilidades incluidas.

### Actualizar indicaciones y habilidades instaladas

Después de actualizar el paquete, actualiza los archivos instalados de un proyecto con:

```bash
rsteam setup --target all --force
```

`setup` siempre mantiene actualizado el bloque `AGENTS.md` delimitado por marcadores. Los archivos existentes en `.agents/skills/` (o un `--skills-dir` personalizado) se dejan intactos salvo que se pase `--force`, así que usa `--force` para instalar las habilidades incluidas actuales y sus correcciones.

## Inicio rápido

```bash
# 1. Inicializar un espacio de trabajo de investigación (genera .research/worklog/plan.json + git init)
rsteam init --objective "Evaluate sparse attention on long-context QA"

# 2. Instalar las reglas AGENTS.md y las habilidades universales .agents/skills/
rsteam setup --target all

# 3. Reanudar el contexto en una sola llamada (solo lectura)
rsteam resume --compact

# 4. Vista de despacho para planificadores Orchestrator / ACP (solo lectura)
rsteam next

# 5. Comprobación de alcance de rol de equipo o lista de permitidos explícita del modo de investigación (ambas de solo lectura)
rsteam scope check --role reviewer --base origin/main --head HEAD
rsteam scope check --allow src,tests --paths "src/attention.js,tests/attention.test.js"

# 6. Verificar entregables, alcance, nomenclatura y arquitecturas vinculadas (solo lectura)
rsteam verify --item t-01 --base main --head HEAD
rsteam verify --item t-02 --allow src,tests --paths "src/model.js,tests/model.test.js"

# 7. Abrir el panel web local independiente (aprobación humana de elementos/ejecuciones)
rsteam ui --port 3847
```

En el paso 6, el código de salida `0` solo significa que la verificación se ejecutó: inspecciona `data.ok` (false significa FAIL). Los hallazgos de nomenclatura y diseño de arquitectura se informan como advertencias y por sí solos no hacen que `data.ok` sea false.

## Resumen de comandos

| Comando | Propósito |
| --- | --- |
| `init` | Inicializar `.research/` y el repositorio git (idempotente, nunca hace commit) |
| `resume` | Resumen de contexto compacto de solo lectura (`--compact`, `--since`, `--item`) |
| `state` | Estado completo del espacio de trabajo equivalente a DSH `research_state` |
| `next` | Vista de despacho del planificador (`--role`, `--resource`) |
| `reminder` | Breve recordatorio de proyecto de solo lectura para la inyección del anfitrión (`--format text` o `json`, `--since <fingerprint>`, `--max-chars <n>`) |
| `hook` | Adaptador del ciclo de vida del anfitrión para la inyección de recordatorios (`claude`/`codex`/`agy`; SessionStart/UserPromptSubmit para Claude y Codex, SessionStart/PreInvocation para Antigravity; `--force`, `--heartbeat <0-100>`) |
| `verify` | Paquete de verificación (alcance, nomenclatura de documentos, entregables, comprobaciones de arquitectura); `--item <id> [--allow <prefixes>] [--paths <files>]` |
| `worklog` | `init`, `plan`, `list`, `get`, `update`, `claim`, `gate`, `note`, `progress`, `decision-mode`; `--owner` es obligatorio en `claim` |
| `exp` | `policy`, `list`, `get`, `register`, `prepare`, `check-start`, `start`, `check-stop`, `finish`, `cancel`, `reject`; `cancel` tiene los alias `withdraw`/`revoke` |
| `arch` | `list`, `get`, `save --input\|--stdin`, `check`, `arrange`, `archive`, `restore`, `remove` |
| `design` | `list`, `get`, `save` (crea `docs/design/<id>.md`) |
| `decision` | `append`, `list` |
| `evidence` | `append`, `list` |
| `scope` | `check --role <role>` para sobres de equipo o `check --allow <prefixes>` para prefijos explícitos del modo de investigación; mutuamente excluyentes |
| `lit` | `list`, `get`, `category`, `remove-category`, `add`, `update`, `remove` |
| `zotero` | Cliente local de la API de Zotero; lee `RSTEAM_ZOTERO_API_KEY`/`RSTEAM_ZOTERO_SERVER_ID` o un archivo de clave en caché en `~/.config/research-team-cli/zotero-key.json` (la caché heredada de DSH es solo un respaldo de lectura) |
| `migrate` | Migración de worklog Markdown anterior a 0.4 (`scan`, `plan`, `apply`, `verify`, `rollback`; `apply`/`rollback` admiten `--dry-run`) |
| `approve` | **Solo para humanos**: `approve item <id> --decision accept\|return`, `approve exp <run> --decision approved\|rejected` |
| `config` | `get` (solo lectura); **solo para humanos**: `approval`, `decision-mode`, `arch-auto` |
| `setup` | Instalar el bloque `AGENTS.md`, `.agents/skills/` y el opcional `CLAUDE.md` |
| `ui` | Iniciar el panel local `127.0.0.1` |
| `schema` | Introspección versionada de JSON Schema |

## Modo equipo frente a modo de investigación

| Aspecto | Espacio de trabajo de equipo | Modo de investigación (investigador único) |
| --- | --- | --- |
| Propietario del elemento | Uno de los ocho propietarios de rol | `self` |
| Reclamación | `worklog claim --id <id> --owner <role>` | `worklog claim --id <id> --owner self` |
| Alcance de escritura | `scope check --role <role> --base <base> --head <head>` (sobres de rol) | `scope check --allow <prefixes> --base <base> --head <head>` o `--paths` |
| Verificación de alcance | Lee el rol y el diff del elemento (`--base/--head` o `--paths`) | Pasa los mismos `--allow <prefixes>` y rutas modificadas; sin `--allow`, el alcance se omite con una advertencia cuando existen rutas/diff |
| Modo de decisión | Por defecto `human`; el equipo puede usar `advisor` cuando la política lo permita | Fijo en `human`; no habilites `advisor` |
| Subagentes | Coordinados por el protocolo de equipo | El agente principal es el único escritor de `.research/`/`runs/`; los subagentes temporales leen y devuelven hallazgos |

La CLI no intenta inferir qué preset del anfitrión está en ejecución. Sigue el modo que indiquen la indicación del anfitrión y los propietarios de los elementos del espacio de trabajo; en caso de duda, usa `owner=self` y prefijos `--allow` explícitos para un proyecto individual.

## Variables de entorno

- `RSTEAM_ROOT`: sobrescribir la raíz del proyecto (ideal para worktrees de git que comparten un mismo libro `.research/`)
- `RSTEAM_ACTOR`: registrar quién realizó las mutaciones en `history` y `PROGRESS.md` (p. ej. `codex`, `claude`, `antigravity`)
- `RSTEAM_ROLE`: restringir qué rol puede reclamar una sesión de agente; solo afecta a `worklog claim`
- `RSTEAM_REMINDER_STATE_DIR`: sobrescribir el directorio de caché por sesión usado por `rsteam hook claude`, `rsteam hook codex` y `rsteam hook agy` (predeterminado `~/.config/research-team-cli/reminders`); mantenlo fuera del espacio de trabajo del proyecto.
- `RSTEAM_ZOTERO_API_KEY` / `RSTEAM_ZOTERO_SERVER_ID` / `RSTEAM_ZOTERO_KEY_FILE`: autenticación delegada de Zotero
- `RSTEAM_ZOTERO_URL`: sobrescribir la URL local de la API de Zotero (predeterminada `http://127.0.0.1:23119/api`)
- `RSTEAM_HUMAN_APPROVAL`: **solo para el arnés de pruebas** (`1` omite las comprobaciones de puerta humana en las pruebas de contrato). Los agentes nunca deben establecerla; no es un mecanismo de aprobación del usuario.

Consulta [docs/adapters.md](adapters.md) para obtener guías de integración de Codex, Claude Code, Antigravity Orchestrator, ACP, el modo de investigación y DSH.

## Comprobaciones y pruebas

```bash
npm run check
npm test
```

## Licencia

MIT
