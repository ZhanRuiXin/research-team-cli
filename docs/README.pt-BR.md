# research-team-cli (`rsteam`)

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <strong>Português (Brasil)</strong> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

CLI **agent-native** universal para gerenciar espaços de trabalho de pesquisa. Ele usa o mesmo formato de estado `.research/` e `runs/` dos espaços de trabalho do modo equipe e do modo de pesquisa do `dsh-research-team-preset` e funciona em **Codex**, **Claude Code**, **Antigravity (modos Standard e Orchestrator)**, **Cursor**, **Gemini CLI** e **agendadores multiagente ACP** externos.

**Versão 0.1.0** · **Atualizado 2026-12-26**

## Principais recursos

- **Estado de pesquisa compartilhado**: `.research/` e `runs/` são compatíveis com os protocolos do `dsh-research-team-preset` para worklogs, `PROGRESS.md`, decisões, evidências, designs, cartões de arquitetura (layout dagre), manifestos de experimentos, políticas de pipeline, listas de leitura e registros do Zotero.
- **Contrato CLI agent-native**:
  - Detecção automática de TTY: resultados de comandos sem TTY são envelopes JSON — sucesso `{ "ok": true, "data": ..., "meta": ... }`, falha `{ "ok": false, "error": ..., "meta": ... }`; falhas normalmente não têm `data`. A saída em TTY é texto legível; use `--format json|text` para substituir. `--help`, `<resource> --help` e invocações sem argumentos imprimem texto simples.
  - `--help` progressivo (ações destrutivas são marcadas com `[destructive]`) e introspecção versionada `rsteam schema <resource.action>`.
  - Códigos de saída: `0` sucesso (o comando foi executado), `1` erro de execução, `2` `fix_input`, `3` `pause_and_review`, `4` `human_approval`, `5` `external_unavailable`.
  - **Verificações relatam FAIL em `data.ok`**: `verify`, `scope check` e `migrate verify` continuam saindo com `0` quando são executados e encontram problemas. Sempre inspecione `data.ok`, `data.blockingIssues` ou `data.violations`; não tome decisões apenas pelo código de saída 0.
  - Comandos locais de leitura (`resume`, `state`, `next`, `list`/`get`/`check` locais, `schema`) não gravam o estado do projeto. Comandos de leitura do Zotero podem acessar a rede e reutilizar ou atualizar arquivos de cache de credenciais.
- **Fluxos de trabalho em equipe e de pesquisador único (modo de pesquisa)**:
  - Espaços de equipe usam oito proprietários de papel (`advisor`, `researcher`, `data`, `designer`, `builder`, `runner`, `reviewer`, `writer`) e envelopes de escrita por papel.
  - O modo de pesquisa usa `owner=self` em cada item, `worklog claim --owner self` e uma lista explícita de prefixos com `scope check --allow` / `verify --allow`. Seu modo de decisão é fixo em `human`; as habilidades incluídas orientam os agentes a não mudar para `advisor`.
  - O `rsteam` em si é independente do host e não persiste um modo; os presets e as habilidades instaladas definem o comportamento do modo. `RSTEAM_ROLE` restringe apenas `worklog claim` e não é uma sandbox.
- **Portões exclusivos para humanos**: aceitar/devolver itens com portão, aprovar/rejeitar execuções, alterar configurações de aprovação, modo de decisão e arquivamento automático de arquitetura e outras ações exclusivas de humanos são recusados em sessões de agente não interativas (`exit 4`), a menos que uma pessoa aja por um terminal interativo ou `rsteam ui`.
- **Travas do espaço de trabalho e novas tentativas**: `.research/.lock` e `--idempotency-key` cobrem alterações protegidas de worklog, experimentos, arquitetura, decisões, evidências, design e literatura. Eles **não** cobrem `init`, `setup`, `approve`, `exp reject`, `config`, `migrate` nem gravações no Zotero (que gravam na biblioteca do Zotero e no cache de chaves). Chaves de idempotência não são vinculadas a um comando; nunca reutilize uma chave para outra operação.
- **Escopo das execuções a seco**: `--dry-run` não grava nada onde está implementado (incluindo `migrate apply` e `migrate rollback`, e alterações protegidas do espaço de trabalho), mas não contorna portões humanos ou solicitações de aprovação; `ui --dry-run` não é uma execução a seco, e leituras do Zotero ainda podem acessar a rede.
- **Pronto para Orchestrator e ACP**: `rsteam resume`, `rsteam next`, `rsteam verify`, `rsteam state`, e injeção de ambiente `RSTEAM_ROOT` / `RSTEAM_ACTOR` / `RSTEAM_ROLE`. Os arquivos locais `.research/.lock`, `.research/.idempotency.json` e o cache `team/` são internos.
- **Lembretes leves para o host**: `rsteam reminder` retorna um lembrete curto e somente leitura do estado do projeto com uma impressão digital de estado SHA-256; `--since` suprime a saída inalterada para wrappers e hooks de prompt. `rsteam hook claude`, `rsteam hook codex` e `rsteam hook agy` conectam isso aos hooks SessionStart/UserPromptSubmit do Claude Code e do Codex, e aos hooks SessionStart/PreInvocation do Antigravity; o protocolo de wrapper e a configuração dos hooks estão em [docs/adapters.md](adapters.md#7-reminder-injection-all-hosts).
- **Habilidades multiplataforma**: `rsteam setup` instala um protocolo `AGENTS.md` delimitado por marcadores, seis habilidades padrão em `.agents/skills/` (`research-core`, `research-design`, `research-experiment`, `research-literature`, `research-review`, `research-write`) e um ponteiro opcional `CLAUDE.md`. As habilidades incluem exemplos de propriedade, delegação, escopo, códigos de saída, segurança e comandos para equipe e modo de pesquisa.
- **Painel local autônomo (`rsteam ui`)**: interface web `127.0.0.1` sem build com aceitação/devolução de worklog, aprovação/rejeição/cancelamento de experimentos, tela de arquitetura SVG interativa (deslocar, zoom, seleção múltipla, cópia de citação, notas persistentes, organizar/arquivar/restaurar), lista de leitura, linha do tempo de atividades, pré-visualização de entregáveis, temas claro/escuro e alternância ZH/EN. O servidor aceita o link de inicialização reutilizável impresso na inicialização enquanto está em execução, mantém a sessão em um cookie HttpOnly, envia cabeçalhos anti-iframe e rejeita requisições de API de outra origem.

## Requisitos

- Node.js `>= 22`

## Instalação

Instale a CLI pelo npm (tanto `rsteam` quanto `research-team` ficam disponíveis):

```bash
npm install -g research-team-cli
```

Para um checkout local, crie um link local em vez disso:

```bash
cd /path/to/research-team-cli
npm install
npm link
```

Verificação:

```bash
rsteam --help
rsteam schema
```

O alias `research-team` também é instalado.

### Configuração global (uma vez por máquina)

Em vez de colar um prompt longo em cada repositório, instale uma vez a regra de roteamento global, as seis habilidades e o hook de lembrete na configuração de usuário do host. Escolha o host ou os hosts que você usa:

```bash
rsteam setup --global --host all
# ou um único host: codex, claude, agy
rsteam setup --global --host codex
```

O instalador mescla suas entradas à configuração existente sem substituir outras configurações ou hooks; executar novamente é seguro. Use `--dry-run` para visualizar ou `--no-hooks` para pular a configuração de hooks. Após instalar, recarregue ou reinicie o host e aceite qualquer solicitação de confiança do hook que aparecer.

Em um projeto novo, basta dizer ao agente: “Use o rsteam para iniciar um fluxo de pesquisa: <seu objetivo>.” Em um espaço de trabalho que já tem `.research/`, abra a sessão normalmente: o hook injeta o breve lembrete de estado e a habilidade global orienta o agente para o espaço de trabalho. Projetos não relacionados ficam em silêncio. Após uma atualização, execute o mesmo comando com `--force` para atualizar as habilidades incluídas.

### Atualizar prompts e habilidades instalados

Depois de atualizar o pacote, atualize os arquivos instalados de um projeto com:

```bash
rsteam setup --target all --force
```

`setup` sempre mantém o bloco `AGENTS.md` delimitado por marcadores atualizado. Arquivos existentes em `.agents/skills/` (ou em um `--skills-dir` personalizado) são deixados intactos a menos que `--force` seja passado; portanto, use `--force` para instalar as habilidades incluídas atuais e suas correções.

## Início rápido

```bash
# 1. Inicializar um espaço de trabalho de pesquisa (gera .research/worklog/plan.json + git init)
rsteam init --objective "Evaluate sparse attention on long-context QA"

# 2. Instalar regras AGENTS.md e habilidades universais .agents/skills/
rsteam setup --target all

# 3. Retomar o contexto em uma única chamada (somente leitura)
rsteam resume --compact

# 4. Visão de despacho para agendadores Orchestrator / ACP (somente leitura)
rsteam next

# 5. Verificação de escopo de papel de equipe ou lista de permissões explícita do modo de pesquisa (ambas somente leitura)
rsteam scope check --role reviewer --base origin/main --head HEAD
rsteam scope check --allow src,tests --paths "src/attention.js,tests/attention.test.js"

# 6. Verificar entregáveis, escopo, nomenclatura e arquiteturas vinculadas (somente leitura)
rsteam verify --item t-01 --base main --head HEAD
rsteam verify --item t-02 --allow src,tests --paths "src/model.js,tests/model.test.js"

# 7. Abrir o painel web local autônomo (aprovação humana de itens/execuções)
rsteam ui --port 3847
```

Na etapa 6, o código de saída `0` significa apenas que a verificação foi executada: inspecione `data.ok` (false significa FAIL). Achados de nomenclatura e layout de arquitetura são relatados como avisos e, por si só, não tornam `data.ok` false.

## Visão geral dos comandos

| Comando | Propósito |
| --- | --- |
| `init` | Inicializar `.research/` e o repositório git (idempotente, nunca faz commit) |
| `resume` | Resumo de contexto compacto somente leitura (`--compact`, `--since`, `--item`) |
| `state` | Estado completo do espaço de trabalho equivalente ao `research_state` do DSH |
| `next` | Visão de despacho do agendador (`--role`, `--resource`) |
| `reminder` | Lembrete curto do projeto, somente leitura, para injeção pelo host (`--format text` ou `json`, `--since <fingerprint>`, `--max-chars <n>`) |
| `hook` | Adaptador do ciclo de vida do host para injeção de lembretes (`claude`/`codex`/`agy`; SessionStart/UserPromptSubmit para Claude e Codex, SessionStart/PreInvocation para Antigravity; `--force`, `--heartbeat <0-100>`) |
| `verify` | Pacote de verificação (escopo, nomenclatura de documentos, entregáveis, verificações de arquitetura); `--item <id> [--allow <prefixes>] [--paths <files>]` |
| `worklog` | `init`, `plan`, `list`, `get`, `update`, `claim`, `gate`, `note`, `progress`, `decision-mode`; `--owner` é obrigatório em `claim` |
| `exp` | `policy`, `list`, `get`, `register`, `prepare`, `check-start`, `start`, `check-stop`, `finish`, `cancel`, `reject`; `cancel` tem os aliases `withdraw`/`revoke` |
| `arch` | `list`, `get`, `save --input\|--stdin`, `check`, `arrange`, `archive`, `restore`, `remove` |
| `design` | `list`, `get`, `save` (cria `docs/design/<id>.md`) |
| `decision` | `append`, `list` |
| `evidence` | `append`, `list` |
| `scope` | `check --role <role>` para envelopes de equipe ou `check --allow <prefixes>` para prefixos explícitos do modo de pesquisa; mutuamente exclusivos |
| `lit` | `list`, `get`, `category`, `remove-category`, `add`, `update`, `remove` |
| `zotero` | Cliente local da API do Zotero; lê `RSTEAM_ZOTERO_API_KEY`/`RSTEAM_ZOTERO_SERVER_ID` ou um arquivo de chave em cache em `~/.config/research-team-cli/zotero-key.json` (o cache legado do DSH é apenas um fallback somente leitura) |
| `migrate` | Migração de worklog Markdown anterior à 0.4 (`scan`, `plan`, `apply`, `verify`, `rollback`; `apply`/`rollback` aceitam `--dry-run`) |
| `approve` | **Exclusivo para humanos**: `approve item <id> --decision accept\|return`, `approve exp <run> --decision approved\|rejected` |
| `config` | `get` (somente leitura); **exclusivo para humanos**: `approval`, `decision-mode`, `arch-auto` |
| `setup` | Instalar o bloco `AGENTS.md`, `.agents/skills/` e o opcional `CLAUDE.md` |
| `ui` | Iniciar o painel local em `127.0.0.1` |
| `schema` | Introspecção versionada de JSON Schema |

## Modo equipe vs. modo de pesquisa

| Aspecto | Espaço de equipe | Modo de pesquisa (pesquisador único) |
| --- | --- | --- |
| Proprietário do item | Um dos oito proprietários de papel | `self` |
| Reivindicação | `worklog claim --id <id> --owner <role>` | `worklog claim --id <id> --owner self` |
| Escopo de escrita | `scope check --role <role> --base <base> --head <head>` (envelopes de papel) | `scope check --allow <prefixes> --base <base> --head <head>` ou `--paths` |
| Verificação de escopo | Lê o papel e o diff do item (`--base/--head` ou `--paths`) | Passe os mesmos `--allow <prefixes>` e caminhos alterados; sem `--allow`, o escopo é ignorado com um aviso quando há caminhos/diff |
| Modo de decisão | Padrão `human`; a equipe pode usar `advisor` onde a política permitir | Fixo em `human`; não habilite `advisor` |
| Subagentes | Coordenados pelo protocolo da equipe | O agente principal é o único escritor de `.research/`/`runs/`; subagentes temporários leem e retornam achados |

A CLI não tenta inferir qual preset do host está em execução. Siga o modo indicado pelo prompt do host e pelos proprietários dos itens do espaço de trabalho; em caso de dúvida, use `owner=self` e prefixos `--allow` explícitos para um projeto individual.

## Variáveis de ambiente

- `RSTEAM_ROOT`: substituir a raiz do projeto (ideal para worktrees git que compartilham um mesmo livro `.research/`)
- `RSTEAM_ACTOR`: registrar quem realizou as alterações em `history` e `PROGRESS.md` (por exemplo, `codex`, `claude`, `antigravity`)
- `RSTEAM_ROLE`: restringir qual papel uma sessão de agente pode reivindicar; afeta apenas `worklog claim`
- `RSTEAM_REMINDER_STATE_DIR`: substituir o diretório de cache por sessão usado por `rsteam hook claude`, `rsteam hook codex` e `rsteam hook agy` (padrão `~/.config/research-team-cli/reminders`); mantenha-o fora do espaço de trabalho do projeto.
- `RSTEAM_ZOTERO_API_KEY` / `RSTEAM_ZOTERO_SERVER_ID` / `RSTEAM_ZOTERO_KEY_FILE`: autenticação delegada do Zotero
- `RSTEAM_ZOTERO_URL`: substituir a URL local da API do Zotero (padrão `http://127.0.0.1:23119/api`)
- `RSTEAM_HUMAN_APPROVAL`: **somente para o harness de testes** (`1` contorna as verificações de portão humano nos testes de contrato). Agentes nunca devem defini-la; não é um mecanismo de aprovação do usuário.

Consulte [docs/adapters.md](adapters.md) para orientações de integração com Codex, Claude Code, Antigravity Orchestrator, ACP, o modo de pesquisa e o DSH.

## Verificações e testes

```bash
npm run check
npm test
```

## Licença

MIT
