# research-team-cli (`rsteam`)

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <strong>Français</strong> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

CLI **agent-native** universel pour gérer les espaces de travail de recherche. Il utilise le même format d’état `.research/` et `runs/` que les espaces de travail en mode équipe et en mode recherche de `dsh-research-team-preset` et fonctionne avec **Codex**, **Claude Code**, **Antigravity (modes Standard et Orchestrator)**, **Cursor**, **Gemini CLI** ainsi que des **planificateurs multi-agents ACP** externes.

**Version 0.1.1** · **Mise à jour 2026-12-29**

## Fonctionnalités clés

- **État de recherche partagé** : `.research/` et `runs/` sont compatibles avec les protocoles de `dsh-research-team-preset` pour les journaux de travail, `PROGRESS.md`, les décisions, les preuves, les conceptions, les cartes d’architecture (disposition dagre), les manifestes d’expérience, les politiques de pipeline, les listes de lecture et les journaux Zotero.
- **Contrat CLI agent-native** :
  - Détection automatique du TTY : les résultats de commande hors TTY sont des enveloppes JSON — succès `{ "ok": true, "data": ..., "meta": ... }`, échec `{ "ok": false, "error": ..., "meta": ... }` ; les échecs n’ont normalement pas de `data`. La sortie TTY est du texte lisible ; remplacez-la par `--format json|text`. `--help`, `<resource> --help` et les appels sans argument affichent du texte brut.
  - `--help` progressif (les actions destructrices sont marquées `[destructive]`) et introspection versionnée `rsteam schema <resource.action>`.
  - Codes de sortie : `0` succès (la commande a été exécutée), `1` erreur d’exécution, `2` `fix_input`, `3` `pause_and_review`, `4` `human_approval`, `5` `external_unavailable`.
  - **Les vérifications signalent FAIL dans `data.ok`** : `verify`, `scope check` et `migrate verify` quittent toujours avec `0` lorsqu’ils s’exécutent et trouvent des problèmes. Inspectez toujours `data.ok`, `data.blockingIssues` ou `data.violations` ; ne prenez pas de décision sur le seul code de sortie 0.
  - Les commandes de lecture locales (`resume`, `state`, `next`, `list`/`get`/`check` locaux, `schema`) n’écrivent pas l’état du projet. Les commandes de lecture Zotero peuvent contacter le réseau et réutiliser ou mettre à jour les fichiers de cache des identifiants.
- **Flux de travail en mode équipe et chercheur unique (mode recherche)** :
  - Les espaces d’équipe utilisent huit propriétaires de rôle (`advisor`, `researcher`, `data`, `designer`, `builder`, `runner`, `reviewer`, `writer`) et des enveloppes d’écriture par rôle.
  - Le mode recherche utilise `owner=self` sur chaque élément, `worklog claim --owner self` et une liste explicite de préfixes avec `scope check --allow` / `verify --allow`. Son mode de décision est fixé à `human` ; les compétences fournies demandent aux agents de ne pas basculer sur `advisor`.
  - `rsteam` lui-même est indépendant de l’hôte et ne conserve aucun mode ; les presets et les compétences installées définissent le comportement du mode. `RSTEAM_ROLE` ne restreint que `worklog claim` et n’est pas un bac à sable.
- **Portes réservées aux humains** : l’acceptation/le retour d’éléments soumis à validation, l’approbation/le rejet d’exécutions, la modification des paramètres d’approbation, de décision et d’archivage automatique d’architecture, ainsi que les autres actions réservées aux humains sont refusés aux sessions d’agent non interactives (`exit 4`), sauf si un humain agit via un terminal interactif ou `rsteam ui`.
- **Verrous d’espace de travail et nouvelles tentatives** : `.research/.lock` et `--idempotency-key` couvrent les mutations protégées du journal de travail, des expériences, de l’architecture, des décisions, des preuves, des conceptions et de la littérature. Ils **ne couvrent pas** `init`, `setup`, `approve`, `exp reject`, `config`, `migrate` ni les écritures Zotero (qui écrivent dans la bibliothèque Zotero et son cache de clés). Les clés d’idempotence ne sont pas liées à une commande ; ne réutilisez jamais une clé pour une autre opération.
- **Portée limitée des exécutions à blanc** : `--dry-run` n’écrit rien là où il est implémenté (y compris `migrate apply` et `migrate rollback`, et les mutations protégées de l’espace de travail), mais il ne contourne pas les portes humaines ni les invites d’approbation ; `ui --dry-run` n’est pas une exécution à blanc, et les lectures Zotero peuvent toujours accéder au réseau.
- **Prêt pour Orchestrator et ACP** : `rsteam resume`, `rsteam next`, `rsteam verify`, `rsteam state`, et l’injection d’environnement `RSTEAM_ROOT` / `RSTEAM_ACTOR` / `RSTEAM_ROLE`. Les fichiers locaux `.research/.lock`, `.research/.idempotency.json` et le cache `team/` sont internes.
- **Rappels d’hôte légers** : `rsteam reminder` renvoie un court rappel en lecture seule de l’état du projet avec une empreinte d’état SHA-256 ; `--since` masque les sorties inchangées pour les wrappers et les hooks de prompt. `rsteam hook claude`, `rsteam hook codex` et `rsteam hook agy` le branchent sur les hooks SessionStart/UserPromptSubmit de Claude Code et de Codex ainsi que sur les hooks SessionStart/PreInvocation d’Antigravity ; le protocole de wrapper et la configuration des hooks sont décrits dans [docs/adapters.md](adapters.md#7-reminder-injection-all-hosts).
- **Compétences multiplateformes** : `rsteam setup` installe un protocole `AGENTS.md` délimité par des marqueurs, six compétences standard sous `.agents/skills/` (`research-core`, `research-design`, `research-experiment`, `research-literature`, `research-review`, `research-write`) et un pointeur `CLAUDE.md` facultatif. Les compétences incluent des exemples de propriété, de délégation, de portée, de codes de sortie, de sécurité et de commandes pour les modes équipe et recherche.
- **Tableau de bord local autonome (`rsteam ui`)** : interface web `127.0.0.1` sans build offrant acceptation/retour des éléments, approbation/rejet/annulation des expériences, canevas d’architecture SVG interactif (déplacement, zoom, sélection multiple, copie de citation, notes persistantes, disposition/archivage/restauration), liste de lecture, chronologie d’activité, aperçu des livrables, thèmes clair/sombre et bascule ZH/EN. Le serveur accepte le lien d’amorçage réutilisable affiché au démarrage tant qu’il est en cours d’exécution, conserve la session dans un cookie HttpOnly, envoie des en-têtes anti-iframe et refuse les requêtes API cross-origin.

## Prérequis

- Node.js `>= 22`

## Installation

Installez la CLI depuis npm (les deux commandes `rsteam` et `research-team` deviennent disponibles) :

```bash
npm install -g research-team-cli
```

Pour un dépôt local, créez un lien local à la place :

```bash
cd /path/to/research-team-cli
npm install
npm link
```

Vérification :

```bash
rsteam --help
rsteam schema
```

L’alias `research-team` est également installé.

### Configuration globale (une fois par machine)

Au lieu de coller un long prompt dans chaque dépôt, installez une fois la règle de routage globale, les six compétences et le hook de rappel dans la configuration utilisateur de l’hôte. Choisissez le ou les hôtes que vous utilisez :

```bash
rsteam setup --global --host all
# ou un seul hôte : codex, claude, agy
rsteam setup --global --host codex
```

L’installateur fusionne ses entrées dans la configuration existante sans remplacer les autres réglages ni les autres hooks ; une nouvelle exécution est sans risque. Utilisez `--dry-run` pour prévisualiser ou `--no-hooks` pour ignorer la configuration des hooks. Après l’installation, rechargez ou redémarrez l’hôte et acceptez la demande de confiance éventuelle pour le hook.

Dans un nouveau projet, dites simplement à l’agent : « Lance un flux de recherche avec rsteam : <votre objectif>. » Dans un espace de travail contenant déjà `.research/`, ouvrez la session normalement : le hook injecte le court rappel d’état et la compétence globale guide l’agent vers l’espace de travail. Les projets sans rapport restent entièrement silencieux. Après une mise à jour, relancez la même commande avec `--force` pour actualiser les compétences fournies.

### Mettre à jour les prompts et compétences installés

Après avoir mis à jour le paquet, actualisez les fichiers installés d’un projet avec :

```bash
rsteam setup --target all --force
```

`setup` met toujours à jour le bloc `AGENTS.md` délimité par des marqueurs. Les fichiers existants sous `.agents/skills/` (ou un `--skills-dir` personnalisé) restent intacts, sauf si `--force` est passé ; utilisez donc `--force` pour installer les compétences fournies actuelles et leurs corrections.

## Démarrage rapide

```bash
# 1. Initialiser un espace de travail de recherche (génère .research/worklog/plan.json + git init)
rsteam init --objective "Evaluate sparse attention on long-context QA"

# 2. Installer les règles AGENTS.md et les compétences universelles .agents/skills/
rsteam setup --target all

# 3. Reprise du contexte en un seul appel (lecture seule)
rsteam resume --compact

# 4. Vue de répartition pour les planificateurs Orchestrator / ACP (lecture seule)
rsteam next

# 5. Contrôle de portée par rôle d’équipe ou liste d’autorisations explicite du mode recherche (tous deux en lecture seule)
rsteam scope check --role reviewer --base origin/main --head HEAD
rsteam scope check --allow src,tests --paths "src/attention.js,tests/attention.test.js"

# 6. Vérifier les livrables, la portée, le nommage et les architectures liées (lecture seule)
rsteam verify --item t-01 --base main --head HEAD
rsteam verify --item t-02 --allow src,tests --paths "src/model.js,tests/model.test.js"

# 7. Ouvrir le tableau de bord web local autonome (approbation humaine des éléments/exécutions)
rsteam ui --port 3847
```

À l’étape 6, le code de sortie `0` signifie seulement que la vérification a eu lieu : inspectez `data.ok` (false signifie FAIL). Les constats de nommage et de disposition d’architecture sont signalés comme avertissements et ne rendent pas `data.ok` faux à eux seuls.

## Vue d’ensemble des commandes

| Commande | Rôle |
| --- | --- |
| `init` | Initialiser `.research/` et le dépôt Git (idempotent, ne valide jamais de commit) |
| `resume` | Bref contexte compact en lecture seule (`--compact`, `--since`, `--item`) |
| `state` | État complet de l’espace de travail correspondant à DSH `research_state` |
| `next` | Vue de répartition pour le planificateur (`--role`, `--resource`) |
| `reminder` | Court rappel de projet en lecture seule pour l’injection par l’hôte (`--format text` ou `json`, `--since <fingerprint>`, `--max-chars <n>`) |
| `hook` | Adaptateur de cycle de vie de l’hôte pour l’injection de rappels (`claude`/`codex`/`agy` ; SessionStart/UserPromptSubmit pour Claude et Codex, SessionStart/PreInvocation pour Antigravity ; `--force`, `--heartbeat <0-100>`) |
| `verify` | Paquet de vérification (portée, nommage des documents, livrables, contrôles d’architecture) ; `--item <id> [--allow <prefixes>] [--paths <files>]` |
| `worklog` | `init`, `plan`, `list`, `get`, `update`, `claim`, `gate`, `note`, `progress`, `decision-mode` ; `--owner` est requis avec `claim` |
| `exp` | `policy`, `list`, `get`, `register`, `prepare`, `check-start`, `start`, `check-stop`, `finish`, `cancel`, `reject` ; `cancel` a pour alias `withdraw`/`revoke` |
| `arch` | `list`, `get`, `save --input\|--stdin`, `check`, `arrange`, `archive`, `restore`, `remove` |
| `design` | `list`, `get`, `save` (crée `docs/design/<id>.md`) |
| `decision` | `append`, `list` |
| `evidence` | `append`, `list` |
| `scope` | `check --role <role>` pour les enveloppes d’équipe ou `check --allow <prefixes>` pour les préfixes explicites du mode recherche ; mutuellement exclusifs |
| `lit` | `list`, `get`, `category`, `remove-category`, `add`, `update`, `remove` |
| `zotero` | Client local de l’API Zotero ; lit `RSTEAM_ZOTERO_API_KEY`/`RSTEAM_ZOTERO_SERVER_ID` ou un fichier de clé en cache sous `~/.config/research-team-cli/zotero-key.json` (l’ancien cache DSH sert de repli en lecture seule) |
| `migrate` | Migration des journaux Markdown antérieurs à 0.4 (`scan`, `plan`, `apply`, `verify`, `rollback` ; `apply`/`rollback` prennent en charge `--dry-run`) |
| `approve` | **Réservé aux humains** : `approve item <id> --decision accept\|return`, `approve exp <run> --decision approved\|rejected` |
| `config` | `get` (lecture seule) ; **réservé aux humains** : `approval`, `decision-mode`, `arch-auto` |
| `setup` | Installer le bloc `AGENTS.md`, `.agents/skills/` et le fichier facultatif `CLAUDE.md` |
| `ui` | Démarrer le tableau de bord local `127.0.0.1` |
| `schema` | Introspection versionnée des schémas JSON |

## Mode équipe vs mode recherche

| Aspect | Espace d’équipe | Mode recherche (chercheur unique) |
| --- | --- | --- |
| Propriétaire d’un élément | L’un des huit propriétaires de rôle | `self` |
| Revendication | `worklog claim --id <id> --owner <role>` | `worklog claim --id <id> --owner self` |
| Portée d’écriture | `scope check --role <role> --base <base> --head <head>` (enveloppes de rôle) | `scope check --allow <prefixes> --base <base> --head <head>` ou `--paths` |
| Vérification de portée | Lit le rôle et le diff de l’élément (`--base/--head` ou `--paths`) | Transmettez les mêmes `--allow <prefixes>` et chemins modifiés ; sans `--allow`, la portée est ignorée avec un avertissement lorsqu’un chemin ou un diff existe |
| Mode de décision | Par défaut `human` ; l’équipe peut utiliser `advisor` lorsque la politique l’autorise | Fixé à `human` ; ne pas activer `advisor` |
| Sous-agents | Coordonnés par le protocole d’équipe | L’agent principal est le seul rédacteur de `.research/`/`runs/` ; les sous-agents temporaires lisent et renvoient leurs constats |

La CLI n’essaie pas de deviner quel preset hôte est en cours d’exécution. Suivez le mode indiqué par l’invite de l’hôte et les propriétaires des éléments de l’espace de travail ; en cas de doute, utilisez `owner=self` et des préfixes `--allow` explicites pour un projet individuel.

## Variables d’environnement

- `RSTEAM_ROOT` : remplacer la racine du projet (idéal pour les worktrees Git qui partagent un même journal `.research/`)
- `RSTEAM_ACTOR` : consigner qui a effectué les mutations dans `history` et `PROGRESS.md` (par ex. `codex`, `claude`, `antigravity`)
- `RSTEAM_ROLE` : restreindre le rôle qu’une session d’agent peut revendiquer ; n’affecte que `worklog claim`
- `RSTEAM_REMINDER_STATE_DIR` : remplacer le répertoire de cache par session utilisé par `rsteam hook claude`, `rsteam hook codex` et `rsteam hook agy` (par défaut `~/.config/research-team-cli/reminders`) ; à garder hors de l’espace de travail du projet.
- `RSTEAM_ZOTERO_API_KEY` / `RSTEAM_ZOTERO_SERVER_ID` / `RSTEAM_ZOTERO_KEY_FILE` : authentification Zotero déléguée
- `RSTEAM_ZOTERO_URL` : remplacer l’URL locale de l’API Zotero (par défaut `http://127.0.0.1:23119/api`)
- `RSTEAM_HUMAN_APPROVAL` : **harnais de test uniquement** (`1` contourne les contrôles de porte humaine pour les tests de contrat). Les agents ne doivent jamais la définir ; ce n’est pas un mécanisme d’approbation utilisateur.

Voir [docs/adapters.md](adapters.md) pour les guides d’intégration Codex, Claude Code, Antigravity Orchestrator, ACP, mode recherche et DSH.

## Contrôles et tests

```bash
npm run check
npm test
```

## Licence

MIT
