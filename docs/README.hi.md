# research-team-cli (`rsteam`)

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <strong>हिन्दी</strong></p>

अनुसंधान कार्यक्षेत्रों के प्रबंधन के लिए सार्वभौमिक **Agent-नेटिव CLI**। यह `dsh-research-team-preset` के टीम मोड और रिसर्च मोड कार्यक्षेत्रों के समान `.research/` और `runs/` स्थिति-प्रारूप का उपयोग करता है तथा **Codex**, **Claude Code**, **Antigravity (Standard और Orchestrator मोड)**, **Cursor**, **Gemini CLI** और बाहरी **ACP बहु-एजेंट शेड्यूलर** के साथ काम करता है।

**संस्करण 0.1.2** · **अद्यतन 2026-12-30**

## मुख्य विशेषताएँ

- **साझा अनुसंधान स्थिति**: `.research/` और `runs/` `dsh-research-team-preset` के worklogs, `PROGRESS.md`, निर्णय, प्रमाण, डिज़ाइन, आर्किटेक्चर कार्ड (dagre लेआउट), प्रयोग मैनिफ़ेस्ट, पाइपलाइन नीतियों, पठन सूचियों और Zotero लॉग प्रोटोकॉल के अनुकूल हैं।
- **Agent-नेटिव CLI अनुबंध**:
  - स्वचालित TTY पहचान: गैर-TTY कमांड परिणाम JSON लिफ़ाफ़े होते हैं — सफलता `{ "ok": true, "data": ..., "meta": ... }`, विफलता `{ "ok": false, "error": ..., "meta": ... }`; विफलता में सामान्यतः `data` नहीं होता। TTY आउटपुट पठनीय पाठ है; इसे `--format json|text` से बदलें। `--help`, `<resource> --help` और बिना तर्क के कॉल सादा पाठ छापते हैं।
  - क्रमिक `--help` (विनाशकारी क्रियाएँ `[destructive]` चिह्नित) और संस्करणयुक्त `rsteam schema <resource.action>` इंट्रोस्पेक्शन।
  - निकास कोड: `0` सफलता (कमांड निष्पादित), `1` रनटाइम त्रुटि, `2` `fix_input`, `3` `pause_and_review`, `4` `human_approval`, `5` `external_unavailable`.
  - **जाँचें `data.ok` में FAIL की सूचना देती हैं**: `verify`, `scope check` और `migrate verify` चलने और समस्याएँ मिलने पर भी `0` के साथ बाहर आते हैं। हमेशा `data.ok`, `data.blockingIssues` या `data.violations` जाँचें; केवल निकास कोड 0 पर निर्णय न करें।
  - स्थानीय पठन कमांड (`resume`, `state`, `next`, स्थानीय `list`/`get`/`check`, `schema`) परियोजना स्थिति नहीं लिखते। Zotero पठन कमांड नेटवर्क से संपर्क कर सकते हैं और क्रेडेंशियल कैश फ़ाइलों का पुनः उपयोग या अद्यतन कर सकते हैं।
- **टीम और एकल शोधकर्ता (रिसर्च मोड) वर्कफ़्लो**:
  - टीम कार्यक्षेत्र आठ भूमिका स्वामियों (`advisor`, `researcher`, `data`, `designer`, `builder`, `runner`, `reviewer`, `writer`) और भूमिका लेखन-क्षेत्र लिफ़ाफ़ों का उपयोग करते हैं।
  - रिसर्च मोड हर आइटम पर `owner=self`, `worklog claim --owner self`, और स्पष्ट `scope check --allow` / `verify --allow` पथ-उपसर्ग सूची का उपयोग करता है। इसका निर्णय मोड `human` पर स्थिर है; बंडल किए गए स्किल एजेंटों को `advisor` पर स्विच न करने का निर्देश देते हैं।
  - `rsteam` स्वयं होस्ट-निरपेक्ष है और मोड सहेजता नहीं है; मोड का व्यवहार प्रीसेट और स्थापित स्किल निर्धारित करते हैं। `RSTEAM_ROLE` केवल `worklog claim` को सीमित करता है और सैंडबॉक्स नहीं है।
- **केवल मानव के लिए गेट**: गेट वाले आइटम स्वीकार/वापस करना, प्रयोग रन स्वीकृत/अस्वीकृत करना, अनुमोदन/निर्णय/आर्किटेक्चर-ऑटो सेटिंग बदलना और अन्य मानव-केवल क्रियाएँ गैर-इंटरैक्टिव एजेंट सत्रों में अस्वीकृत होती हैं (`exit 4`), जब तक कोई मानव इंटरैक्टिव टर्मिनल या `rsteam ui` से कार्य न करे।
- **कार्यक्षेत्र लॉक और पुनः प्रयास**: `.research/.lock` और `--idempotency-key` संरक्षित worklog, प्रयोग, आर्किटेक्चर, निर्णय, प्रमाण, डिज़ाइन और साहित्य परिवर्तनों को कवर करते हैं। ये `init`, `setup`, `approve`, `exp reject`, `config`, `migrate` या Zotero लेखन (जो Zotero लाइब्रेरी और उसकी कुंजी कैश में लिखते हैं) को **कवर नहीं करते**। Idempotency कुंजियाँ किसी कमांड से बंधी नहीं होतीं; किसी अलग ऑपरेशन के लिए एक ही कुंजी दोबारा न उपयोग करें।
- **ड्राई रन का दायरा सीमित है**: `--dry-run` जहाँ लागू है वहाँ कुछ नहीं लिखता (जिसमें `migrate apply`, `migrate rollback` और संरक्षित कार्यक्षेत्र परिवर्तन शामिल हैं), लेकिन यह मानव गेट या अनुमोदन संकेत नहीं छोड़ता; `ui --dry-run` ड्राई रन नहीं है, और Zotero पठन नेटवर्क तक पहुँच सकते हैं।
- **Orchestrator और ACP के लिए तैयार**: `rsteam resume`, `rsteam next`, `rsteam verify`, `rsteam state`, तथा `RSTEAM_ROOT` / `RSTEAM_ACTOR` / `RSTEAM_ROLE` पर्यावरण इंजेक्शन। स्थानीय `.research/.lock`, `.research/.idempotency.json` और `team/` कैश आंतरिक फ़ाइलें हैं।
- **हल्के होस्ट रिमाइंडर**: `rsteam reminder` SHA-256 स्थिति फ़िंगरप्रिंट के साथ परियोजना स्थिति का संक्षिप्त, केवल-पढ़ने वाला रिमाइंडर देता है; `--since` रैपर और प्रॉम्प्ट हुक के लिए अपरिवर्तित आउटपुट दबाता है। `rsteam hook claude`, `rsteam hook codex` और `rsteam hook agy` इसे Claude Code और Codex के SessionStart/UserPromptSubmit हुक तथा Antigravity के SessionStart/PreInvocation हुक से जोड़ते हैं; रैपर प्रोटोकॉल और हुक सेटअप [docs/adapters.md](adapters.md#7-reminder-injection-all-hosts) में हैं।
- **क्रॉस-प्लेटफ़ॉर्म स्किल**: `rsteam setup` मार्कर-सीमित `AGENTS.md` प्रोटोकॉल, छह मानक `.agents/skills/` (`research-core`, `research-design`, `research-experiment`, `research-literature`, `research-review`, `research-write`) और वैकल्पिक `CLAUDE.md` संकेतक स्थापित करता है। स्किल में टीम और रिसर्च मोड के स्वामित्व, प्रत्यायोजन, दायरे, निकास कोड, सुरक्षा और कमांड उदाहरण शामिल हैं।
- **स्वतंत्र स्थानीय डैशबोर्ड (`rsteam ui`)**: शून्य-बिल्ड `127.0.0.1` वेब UI, जिसमें worklog स्वीकार/वापसी, प्रयोग स्वीकृति/अस्वीकृति/रद्दीकरण, इंटरैक्टिव SVG आर्किटेक्चर कैनवास (पैन, ज़ूम, बहु-चयन, उद्धरण प्रतिलिपि, स्थायी नोट्स, व्यवस्थित/संग्रहित/पुनर्स्थापित), पठन सूची, गतिविधि टाइमलाइन, डिलिवरेबल पूर्वावलोकन, हल्की/गहरी थीम और ZH/EN टॉगल शामिल हैं। सर्वर चलने के दौरान आरंभ में प्रिंट किए गए पुनः प्रयोग योग्य बूटस्ट्रैप लिंक को स्वीकार करता है, सत्र को HttpOnly कुकी में रखता है, फ़्रेम-रोधी हेडर भेजता है और क्रॉस-ओरिजिन API अनुरोधों को अस्वीकार करता है।

## आवश्यकताएँ

- Node.js `>= 22`

## इंस्टॉलेशन

CLI को npm से इंस्टॉल करें (`rsteam` और `research-team` दोनों कमांड उपलब्ध हो जाते हैं):

```bash
npm install -g research-team-cli
```

स्थानीय चेकआउट के लिए, इसके बजाय उसे लोकल रूप से लिंक करें:

```bash
cd /path/to/research-team-cli
npm install
npm link
```

सत्यापन:

```bash
rsteam --help
rsteam schema
```

उपनाम `research-team` भी स्थापित होता है।

### वैश्विक सेटअप (प्रति मशीन एक बार)

हर रिपॉज़िटरी में लंबा प्रॉम्प्ट चिपकाने के बजाय, वैश्विक राउटर नियम, छह स्किलें और रिमाइंडर hook एक बार होस्ट की उपयोगकर्ता-स्तरीय कॉन्फ़िगरेशन में इंस्टॉल करें। अपने उपयोग किए गए होस्ट चुनें:

```bash
rsteam setup --global --host all
# या एक होस्ट: codex, claude, agy
rsteam setup --global --host codex
```

इंस्टॉलर अपनी प्रविष्टियाँ मौजूदा कॉन्फ़िगरेशन में मिलाता है और अन्य सेटिंग्स या hooks को नहीं बदलता; दोबारा चलाना सुरक्षित है। पूर्वावलोकन के लिए `--dry-run` या hook कॉन्फ़िगरेशन छोड़ने के लिए `--no-hooks` का उपयोग करें। इंस्टॉल के बाद होस्ट को पुनः लोड या रीस्टार्ट करें और दिखने वाले hook भरोसे के संकेत को स्वीकारें।

नए प्रोजेक्ट में बस एजेंट से कहें: “rsteam से एक शोध वर्कफ़्लो शुरू करें: <आपका लक्ष्य>।” पहले से `.research/` वाले प्रोजेक्ट में सामान्य रूप से सत्र खोलें: hook छोटा स्थिति-रिमाइंडर इंजेक्ट करता है और वैश्विक स्किल एजेंट को वर्कस्पेस तक मार्गदर्शन देती है। असंबंधित प्रोजेक्ट पूरी तरह शांत रहते हैं। अपग्रेड के बाद बंडल की गई स्किलें ताज़ा करने के लिए वही कमांड `--force` के साथ फिर चलाएँ।

### स्थापित प्रॉम्प्ट और स्किल अद्यतन करना

पैकेज अपग्रेड करने के बाद, इस कमांड से परियोजना की स्थापित फ़ाइलें ताज़ा करें:

```bash
rsteam setup --target all --force
```

`setup` हमेशा मार्कर-सीमित `AGENTS.md` ब्लॉक को अद्यतन रखता है। `.agents/skills/` (या कस्टम `--skills-dir`) के अंतर्गत मौजूदा फ़ाइलें `--force` पास किए बिना अछूती रहती हैं; इसलिए वर्तमान बंडल स्किल और उनके सुधार स्थापित करने के लिए `--force` का उपयोग करें।

## त्वरित आरंभ

```bash
# 1. अनुसंधान कार्यक्षेत्र आरंभ करें (.research/worklog/plan.json बनाता है + git init)
rsteam init --objective "Evaluate sparse attention on long-context QA"

# 2. AGENTS.md नियम और सार्वभौमिक .agents/skills/ स्थापित करें
rsteam setup --target all

# 3. एक कॉल में संदर्भ फिर से आरंभ करें (केवल पढ़ने के लिए)
rsteam resume --compact

# 4. Orchestrator / ACP शेड्यूलर के लिए डिस्पैच दृश्य (केवल पढ़ने के लिए)
rsteam next

# 5. टीम भूमिका दायरा जाँच, या रिसर्च मोड की स्पष्ट अनुमति सूची जाँच (दोनों केवल पढ़ने के लिए)
rsteam scope check --role reviewer --base origin/main --head HEAD
rsteam scope check --allow src,tests --paths "src/attention.js,tests/attention.test.js"

# 6. डिलिवरेबल, दायरा, नामकरण और जुड़ी आर्किटेक्चर सत्यापित करें (केवल पढ़ने के लिए)
rsteam verify --item t-01 --base main --head HEAD
rsteam verify --item t-02 --allow src,tests --paths "src/model.js,tests/model.test.js"

# 7. स्वतंत्र स्थानीय वेब डैशबोर्ड खोलें (आइटम/रन के लिए मानव अनुमोदन)
rsteam ui --port 3847
```

चरण 6 में, निकास कोड `0` केवल यह बताता है कि सत्यापन चला: `data.ok` जाँचें (false का अर्थ FAIL)। नामकरण और आर्किटेक्चर लेआउट निष्कर्ष चेतावनियों के रूप में सूचित होते हैं और अकेले `data.ok` को false नहीं करते।

## कमांड अवलोकन

| कमांड | उद्देश्य |
| --- | --- |
| `init` | `.research/` और git रिपॉज़िटरी आरंभ करें (idempotent, कभी commit नहीं करता) |
| `resume` | संक्षिप्त केवल-पठन संदर्भ सारांश (`--compact`, `--since`, `--item`) |
| `state` | DSH `research_state` के समान पूर्ण कार्यक्षेत्र स्थिति |
| `next` | शेड्यूलर डिस्पैच दृश्य (`--role`, `--resource`) |
| `reminder` | होस्ट इंजेक्शन के लिए संक्षिप्त केवल-पढ़ने वाला परियोजना रिमाइंडर (`--format text` या `json`, `--since <fingerprint>`, `--max-chars <n>`) |
| `hook` | रिमाइंडर इंजेक्शन के लिए होस्ट जीवनचक्र अनुवादक (`claude`/`codex`/`agy`; Claude और Codex के लिए SessionStart/UserPromptSubmit, Antigravity के लिए SessionStart/PreInvocation, `--force`, `--heartbeat <0-100>`) |
| `verify` | सत्यापन पैकेट (दायरा, दस्तावेज़ नामकरण, डिलिवरेबल, आर्किटेक्चर जाँच); `--item <id> [--allow <prefixes>] [--paths <files>]` |
| `worklog` | `init`, `plan`, `list`, `get`, `update`, `claim`, `gate`, `note`, `progress`, `decision-mode`; `claim` पर `--owner` आवश्यक है |
| `exp` | `policy`, `list`, `get`, `register`, `prepare`, `check-start`, `start`, `check-stop`, `finish`, `cancel`, `reject`; `cancel` के उपनाम `withdraw`/`revoke` हैं |
| `arch` | `list`, `get`, `save --input\|--stdin`, `check`, `arrange`, `archive`, `restore`, `remove` |
| `design` | `list`, `get`, `save` (`docs/design/<id>.md` बनाता है) |
| `decision` | `append`, `list` |
| `evidence` | `append`, `list` |
| `scope` | टीम लिफ़ाफ़ों के लिए `check --role <role>` या रिसर्च मोड के स्पष्ट उपसर्गों के लिए `check --allow <prefixes>`; परस्पर अनन्य |
| `lit` | `list`, `get`, `category`, `remove-category`, `add`, `update`, `remove` |
| `zotero` | स्थानीय Zotero API क्लाइंट; `RSTEAM_ZOTERO_API_KEY`/`RSTEAM_ZOTERO_SERVER_ID` या `~/.config/research-team-cli/zotero-key.json` में कैश कुंजी फ़ाइल पढ़ता है (लेगेसी DSH कैश केवल-पठन फ़ॉलबैक है) |
| `migrate` | Pre-0.4 Markdown worklog माइग्रेशन (`scan`, `plan`, `apply`, `verify`, `rollback`; `apply`/`rollback` `--dry-run` समर्थित करते हैं) |
| `approve` | **केवल मानव**: `approve item <id> --decision accept\|return`, `approve exp <run> --decision approved\|rejected` |
| `config` | `get` (केवल पठन); **केवल मानव**: `approval`, `decision-mode`, `arch-auto` |
| `setup` | `AGENTS.md` ब्लॉक, `.agents/skills/`, और वैकल्पिक `CLAUDE.md` स्थापित करें |
| `ui` | स्थानीय `127.0.0.1` डैशबोर्ड शुरू करें |
| `schema` | संस्करणयुक्त JSON Schema इंट्रोस्पेक्शन |

## टीम मोड बनाम रिसर्च मोड

| पहलू | टीम कार्यक्षेत्र | रिसर्च मोड (एकल शोधकर्ता) |
| --- | --- | --- |
| आइटम स्वामी | आठ भूमिका स्वामियों में से एक | `self` |
| दावा | `worklog claim --id <id> --owner <role>` | `worklog claim --id <id> --owner self` |
| लेखन दायरा | `scope check --role <role> --base <base> --head <head>` (भूमिका लिफ़ाफ़े) | `scope check --allow <prefixes> --base <base> --head <head>` या `--paths` |
| दायरा सत्यापन | आइटम की भूमिका और diff पढ़ता है (`--base/--head` या `--paths`) | वही `--allow <prefixes>` और बदले गए पथ भेजें; `--allow` के बिना, पथ/diff होने पर दायरा चेतावनी के साथ छोड़ा जाता है |
| निर्णय मोड | डिफ़ॉल्ट `human`; नीति अनुमति देने पर टीम `advisor` का उपयोग कर सकती है | `human` पर स्थिर; `advisor` सक्षम न करें |
| सबएजेंट | टीम प्रोटोकॉल द्वारा समन्वित | मुख्य एजेंट `.research/`/`runs/` का एकमात्र लेखक है; अस्थायी सबएजेंट पढ़कर निष्कर्ष लौटाते हैं |

CLI यह अनुमान लगाने का प्रयास नहीं करता कि कौन सा होस्ट प्रीसेट चल रहा है। होस्ट प्रॉम्प्ट और कार्यक्षेत्र के आइटम स्वामियों द्वारा बताए मोड का पालन करें; संदेह होने पर एकल परियोजना के लिए `owner=self` और स्पष्ट `--allow` उपसर्ग उपयोग करें।

## पर्यावरण चर

- `RSTEAM_ROOT`: परियोजना रूट ओवरराइड करें (एक ही `.research/` बही साझा करने वाले git worktrees के लिए आदर्श)
- `RSTEAM_ACTOR`: `history` और `PROGRESS.md` में दर्ज करें कि परिवर्तन किसने किए (जैसे `codex`, `claude`, `antigravity`)
- `RSTEAM_ROLE`: एजेंट सत्र किस भूमिका का दावा कर सकता है, यह सीमित करें; केवल `worklog claim` को प्रभावित करता है
- `RSTEAM_REMINDER_STATE_DIR`: `rsteam hook claude`, `rsteam hook codex` और `rsteam hook agy` द्वारा उपयोग किए जाने वाले प्रति-सत्र कैश निर्देशिका को ओवरराइड करें (डिफ़ॉल्ट `~/.config/research-team-cli/reminders`); इसे परियोजना कार्यक्षेत्र के बाहर रखें।
- `RSTEAM_ZOTERO_API_KEY` / `RSTEAM_ZOTERO_SERVER_ID` / `RSTEAM_ZOTERO_KEY_FILE`: प्रत्यायोजित Zotero प्रमाणीकरण
- `RSTEAM_ZOTERO_URL`: स्थानीय Zotero API URL ओवरराइड करें (डिफ़ॉल्ट `http://127.0.0.1:23119/api`)
- `RSTEAM_HUMAN_APPROVAL`: **केवल परीक्षण हार्नेस के लिए** (`1` अनुबंध परीक्षणों में मानव-गेट जाँचों को दरकिनार करता है)। एजेंट इसे कभी सेट न करें; यह उपयोगकर्ता अनुमोदन तंत्र नहीं है।

Codex, Claude Code, Antigravity Orchestrator, ACP, रिसर्च मोड और DSH के एकीकरण मार्गदर्शन के लिए [docs/adapters.md](adapters.md) देखें।

## जाँच और परीक्षण

```bash
npm run check
npm test
```

## लाइसेंस

MIT
