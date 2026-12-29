# research-team-cli (`rsteam`)

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <strong>العربية</strong> · <a href="README.hi.md">हिन्दी</a></p>

أداة CLI **أصلية للوكلاء** وشاملة لإدارة مساحات العمل البحثية. تستخدم صيغة الحالة نفسها `.research/` و`runs/` المستخدمة في مساحات عمل الوضع الجماعي ووضع البحث في `dsh-research-team-preset`، وتعمل مع **Codex** و**Claude Code** و**Antigravity (وضعا Standard وOrchestrator)** و**Cursor** و**Gemini CLI** و**مجدولات ACP متعددة الوكلاء** الخارجية.

**الإصدار 0.1.2** · **آخر تحديث 2026-12-30**

## الميزات الرئيسية

- **حالة بحث مشتركة**: يتوافق `.research/` و`runs/` مع بروتوكولات `dsh-research-team-preset` لسجلات العمل و`PROGRESS.md` والقرارات والأدلة والتصاميم وبطاقات البنية المعمارية (تخطيط dagre) وبيانات التجارب وسياسات خطوط الأنابيب وقوائم القراءة وسجلات Zotero.
- **عقد CLI الأصلي للوكلاء**:
  - الكشف التلقائي عن TTY: نتائج الأوامر خارج TTY هي أظرف JSON — النجاح `{ "ok": true, "data": ..., "meta": ... }` والفشل `{ "ok": false, "error": ..., "meta": ... }`؛ وعادة لا يحتوي الفشل على `data`. مخرجات TTY نص مقروء؛ يمكن استبدالها بالخيار `--format json|text`. تُخرج `--help` و`<resource> --help` والاستدعاءات بلا وسائط نصًا عاديًا.
  - `--help` تدريجي (الإجراءات المدمّرة موسومة بـ `[destructive]`) واستقصاء الإصدارات عبر `rsteam schema <resource.action>`.
  - رموز الخروج: `0` نجاح (نُفذ الأمر)، `1` خطأ أثناء التشغيل، `2` `fix_input`، `3` `pause_and_review`، `4` `human_approval`، `5` `external_unavailable`.
  - **تُبلغ الفحوص عن FAIL داخل `data.ok`**: تُخرج `verify` و`scope check` و`migrate verify` الرمز `0` رغم تنفيذها والعثور على مشكلات. افحص دائمًا `data.ok` أو `data.blockingIssues` أو `data.violations`؛ ولا تتخذ قرارًا اعتمادًا على رمز الخروج 0 وحده.
  - أوامر القراءة المحلية (`resume` و`state` و`next` و`list`/`get`/`check` المحلية و`schema`) لا تكتب حالة المشروع. قد تتصل أوامر قراءة Zotero بالشبكة وتعيد استخدام ملفات ذاكرة الاعتماد أو تحدّثها.
- **سير عمل الوضع الجماعي والباحث الواحد (وضع البحث)**:
  - تستخدم مساحات العمل الجماعية ثمانية مالكي أدوار (`advisor` و`researcher` و`data` و`designer` و`builder` و`runner` و`reviewer` و`writer`) وأغلفة كتابة خاصة بكل دور.
  - يستخدم وضع البحث `owner=self` لكل عنصر، و`worklog claim --owner self`، وقائمة بادئات صريحة مع `scope check --allow` / `verify --allow`. وضعه في اتخاذ القرار ثابت على `human`؛ وتوجّه المهارات المرفقة الوكلاء إلى عدم التبديل إلى `advisor`.
  - أداة `rsteam` نفسها مستقلة عن المضيف ولا تحفظ وضعًا؛ تحدد الإعدادات المسبقة والمهارات المثبتة سلوك الوضع. يقتصر `RSTEAM_ROLE` على `worklog claim` وليس بيئة معزولة.
- **بوابات للإنسان فقط**: قبول العناصر ذات البوابة أو ردّها، والموافقة على تشغيلات التجارب أو رفضها، وتغيير إعدادات الموافقة واتخاذ القرار والأرشفة التلقائية للبنية، وإجراءات أخرى للإنسان فقط، تُرفض في جلسات الوكلاء غير التفاعلية (`exit 4`) إلا إذا تصرّف الإنسان عبر طرفية تفاعلية أو `rsteam ui`.
- **أقفال مساحة العمل وإعادة المحاولات**: يغطي `.research/.lock` و`--idempotency-key` التغييرات المحمية لسجل العمل والتجارب والبنية والقرارات والأدلة والتصاميم والأدبيات. **لا** يغطيان `init` و`setup` و`approve` و`exp reject` و`config` و`migrate` ولا كتابات Zotero (التي تكتب في مكتبة Zotero وذاكرة مفاتيحها). مفاتيح الـ idempotency غير مرتبطة بأمر؛ لا تعد استخدام المفتاح نفسه لعملية مختلفة أبدًا.
- **نطاق التشغيل التجريبي**: لا يكتب `--dry-run` أي شيء حيثما كان مطبقًا (بما في ذلك `migrate apply` و`migrate rollback` وتغييرات مساحة العمل المحمية)، لكنه لا يتجاوز بوابات الإنسان أو مطالبات الموافقة؛ و`ui --dry-run` ليس تشغيلًا تجريبيًا، وقد تصل قراءات Zotero إلى الشبكة.
- **جاهز لـ Orchestrator وACP**: `rsteam resume` و`rsteam next` و`rsteam verify` و`rsteam state`، وحقن المتغيرات `RSTEAM_ROOT` / `RSTEAM_ACTOR` / `RSTEAM_ROLE`. الملفات المحلية `.research/.lock` و`.research/.idempotency.json` وذاكرة `team/` ملفات داخلية.
- **تذكيرات خفيفة للمضيف**: تُرجع `rsteam reminder` تذكيرًا قصيرًا للقراءة فقط بحالة المشروع مع بصمة حالة SHA-256؛ ويكتم `--since` المخرجات التي لم تتغير للغلافات وخطافات المطالبات. ويربط `rsteam hook claude` و`rsteam hook codex` و`rsteam hook agy` ذلك بخطافات SessionStart/UserPromptSubmit في Claude Code وCodex وخطافات SessionStart/PreInvocation في Antigravity؛ بروتوكول الغلاف وإعداد الخطافات موضحان في [docs/adapters.md](adapters.md#7-reminder-injection-all-hosts).
- **مهارات متعددة المنصات**: يثبّت `rsteam setup` بروتوكول `AGENTS.md` المحصور بعلامات، وست مهارات قياسية تحت `.agents/skills/` (`research-core` و`research-design` و`research-experiment` و`research-literature` و`research-review` و`research-write`)، ومؤشر `CLAUDE.md` اختياريًا. تتضمن المهارات أمثلة على الملكية والتفويض والنطاق ورموز الخروج والسلامة والأوامر للوضعين الجماعي والبحث.
- **لوحة محلية مستقلة (`rsteam ui`)**: واجهة ويب على `127.0.0.1` بلا بناء، تدعم قبول سجل العمل/ردّه، والموافقة على التجارب/رفضها/إلغاءها، ولوحة بنية SVG تفاعلية (تحريك، تكبير، تحديد متعدد، نسخ اقتباس، ملاحظات دائمة، ترتيب/أرشفة/استعادة)، وقائمة القراءة، والخط الزمني للنشاط، ومعاينة المخرجات، والسمة الفاتحة/الداكنة، والتبديل بين ZH/EN. يقبل الخادم أثناء تشغيله رابط الإقلاع القابل لإعادة الاستخدام المطبوع عند البدء، ويحفظ الجلسة في ملف تعريف ارتباط HttpOnly، ويرسل ترويسات لمنع التأطير، ويرفض طلبات API من أصل آخر.

## المتطلبات

- Node.js `>= 22`

## التثبيت

ثبّت واجهة CLI من npm (يتوفر حينها الأمران `rsteam` و`research-team`):

```bash
npm install -g research-team-cli
```

للاستفادة من نسخة محلية من المستودع، اربطها محليًا بدلًا من ذلك:

```bash
cd /path/to/research-team-cli
npm install
npm link
```

التحقق:

```bash
rsteam --help
rsteam schema
```

يُثبَّت أيضًا الاسم المستعار `research-team`.

### الإعداد العام (مرة واحدة لكل جهاز)

بدلًا من لصق مطالبة طويلة في كل مستودع، ثبّت مرة واحدة قاعدة التوجيه العامة والمهارات الست وhook التذكير في إعدادات المستخدم الخاصة بالمضيف. اختر المضيف أو المضيفات التي تستخدمها:

```bash
rsteam setup --global --host all
# أو مضيف واحد فقط: codex أو claude أو agy
rsteam setup --global --host codex
```

يدمج المثبّت إدخالاته في الإعدادات الحالية من دون استبدال الإعدادات أو الـ hooks الأخرى، وإعادة تشغيله آمنة. استخدم `--dry-run` للمعاينة أو `--no-hooks` لتخطي إعداد الـ hook. بعد التثبيت، أعد تحميل المضيف أو أعد تشغيله ووافق على أي مطالبة ثقة للـ hook تظهر.

في مشروع جديد، اطلب من الوكيل فقط: «استخدم rsteam لبدء سير عمل بحثي: <هدفك>.» وفي مساحة عمل تحتوي أصلًا على `.research/`، افتح الجلسة كالمعتاد: يحقن الـ hook تذكير الحالة القصير، وتوجّه المهارة العامة الوكيل إلى مساحة العمل. تبقى المشاريع غير ذات الصلة صامتة تمامًا. بعد الترقية، أعد تشغيل الأمر نفسه مع `--force` لتحديث المهارات المضمّنة.

### تحديث المطالبات والمهارات المثبتة

بعد ترقية الحزمة، حدّث ملفات المشروع المثبتة بالأمر:

```bash
rsteam setup --target all --force
```

يبقي `setup` دائمًا كتلة `AGENTS.md` المحصورة بعلامات محدّثة. تبقى الملفات الموجودة تحت `.agents/skills/` (أو `--skills-dir` المخصص) دون تغيير ما لم يُمرَّر `--force`، لذا استخدم `--force` لتثبيت المهارات المضمّنة الحالية وتصحيحاتها.

## بدء سريع

```bash
# 1. تهيئة مساحة عمل بحثية (ينشئ .research/worklog/plan.json + git init)
rsteam init --objective "Evaluate sparse attention on long-context QA"

# 2. تثبيت قواعد AGENTS.md ومهارات .agents/skills/ العامة
rsteam setup --target all

# 3. استئناف السياق بنداء واحد (للقراءة فقط)
rsteam resume --compact

# 4. عرض الإرسال لمجدولات Orchestrator / ACP (للقراءة فقط)
rsteam next

# 5. فحص نطاق دور الفريق أو قائمة السماح الصريحة لوضع البحث (كلاهما للقراءة فقط)
rsteam scope check --role reviewer --base origin/main --head HEAD
rsteam scope check --allow src,tests --paths "src/attention.js,tests/attention.test.js"

# 6. التحقق من المخرجات والنطاق والتسمية والبنى المرتبطة (للقراءة فقط)
rsteam verify --item t-01 --base main --head HEAD
rsteam verify --item t-02 --allow src,tests --paths "src/model.js,tests/model.test.js"

# 7. فتح لوحة الويب المحلية المستقلة (موافقة الإنسان على العناصر/التشغيلات)
rsteam ui --port 3847
```

في الخطوة 6، يعني رمز الخروج `0` فقط أن التحقق جرى: افحص `data.ok` (false تعني FAIL). تُبلَّغ ملاحظات التسمية وتخطيط البنية كتحذيرات ولا تجعل `data.ok` مساوية لـ false بذاتها.

## نظرة عامة على الأوامر

| الأمر | الغرض |
| --- | --- |
| `init` | تهيئة `.research/` ومستودع git (متكرر الأمان ولا يُنشئ التزامًا أبدًا) |
| `resume` | ملخص سياق مختصر للقراءة فقط (`--compact`، `--since`، `--item`) |
| `state` | حالة مساحة العمل الكاملة المطابقة لـ DSH `research_state` |
| `next` | عرض الإرسال للمجدول (`--role`، `--resource`) |
| `reminder` | تذكير قصير بحالة المشروع للقراءة فقط لحقن المضيف (`--format text` أو `json`، `--since <fingerprint>`، `--max-chars <n>`) |
| `hook` | محوّل دورة حياة المضيف لحقن التذكيرات (`claude`/`codex`/`agy`؛ SessionStart/UserPromptSubmit لـClaude وCodex، وSessionStart/PreInvocation لـAntigravity، `--force`، `--heartbeat <0-100>`) |
| `verify` | حزمة التحقق (النطاق، تسمية الوثائق، المخرجات، فحوص البنية)؛ `--item <id> [--allow <prefixes>] [--paths <files>]` |
| `worklog` | `init` و`plan` و`list` و`get` و`update` و`claim` و`gate` و`note` و`progress` و`decision-mode`؛ `--owner` مطلوب مع `claim` |
| `exp` | `policy` و`list` و`get` و`register` و`prepare` و`check-start` و`start` و`check-stop` و`finish` و`cancel` و`reject`؛ لـ `cancel` الاسمان المستعاران `withdraw`/`revoke` |
| `arch` | `list` و`get` و`save --input\|--stdin` و`check` و`arrange` و`archive` و`restore` و`remove` |
| `design` | `list` و`get` و`save` (ينشئ `docs/design/<id>.md`) |
| `decision` | `append` و`list` |
| `evidence` | `append` و`list` |
| `scope` | `check --role <role>` لأغلفة الفريق أو `check --allow <prefixes>` للبادئات الصريحة في وضع البحث؛ حصريان |
| `lit` | `list` و`get` و`category` و`remove-category` و`add` و`update` و`remove` |
| `zotero` | عميل API محلي لـ Zotero؛ يقرأ `RSTEAM_ZOTERO_API_KEY`/`RSTEAM_ZOTERO_SERVER_ID` أو ملف مفتاح مخزّن في `~/.config/research-team-cli/zotero-key.json` (ذاكرة DSH القديمة بديل للقراءة فقط) |
| `migrate` | ترحيل سجل عمل Markdown لما قبل 0.4 (`scan` و`plan` و`apply` و`verify` و`rollback`؛ يدعم `apply`/`rollback` الخيار `--dry-run`) |
| `approve` | **للإنسان فقط**: `approve item <id> --decision accept\|return` و`approve exp <run> --decision approved\|rejected` |
| `config` | `get` (للقراءة فقط)؛ **للإنسان فقط**: `approval` و`decision-mode` و`arch-auto` |
| `setup` | تثبيت كتلة `AGENTS.md` و`.agents/skills/` و`CLAUDE.md` الاختياري |
| `ui` | بدء لوحة `127.0.0.1` المحلية |
| `schema` | استقصاء JSON Schema بإصدارات |

## الوضع الجماعي مقابل وضع البحث

| الجانب | مساحة العمل الجماعية | وضع البحث (باحث واحد) |
| --- | --- | --- |
| مالك العنصر | أحد مالكي الأدوار الثمانية | `self` |
| المطالبة | `worklog claim --id <id> --owner <role>` | `worklog claim --id <id> --owner self` |
| نطاق الكتابة | `scope check --role <role> --base <base> --head <head>` (أغلفة الأدوار) | `scope check --allow <prefixes> --base <base> --head <head>` أو `--paths` |
| التحقق من النطاق | يقرأ دور العنصر وفرقه (`--base/--head` أو `--paths`) | مرّر نفس `--allow <prefixes>` والمسارات المتغيرة؛ دون `--allow` يُتخطى فحص النطاق مع تحذير عند وجود مسارات/فرق |
| وضع اتخاذ القرار | الافتراضي `human`؛ يجوز للفريق استخدام `advisor` حيث تسمح السياسة | ثابت على `human`؛ لا تفعّل `advisor` |
| الوكلاء الفرعيون | ينسّق بروتوكول الفريق عملهم | الوكيل الرئيسي هو الكاتب الوحيد في `.research/`/`runs/`؛ يقرأ الوكلاء الفرعيون المؤقتون ويعيدون النتائج |

لا يحاول CLI استنتاج الإعداد المسبق للمضيف الجاري. اتبع الوضع الذي يحدده توجيه المضيف ومالكو عناصر مساحة العمل؛ وعند الشك استخدم `owner=self` وبادئات `--allow` صريحة لمشروع فردي.

## متغيرات البيئة

- `RSTEAM_ROOT`: تجاوز جذر المشروع (مفيد لأشجار git worktree التي تشارك سجل `.research/` واحدًا)
- `RSTEAM_ACTOR`: تسجيل من نفّذ التغييرات في `history` و`PROGRESS.md` (مثل `codex` و`claude` و`antigravity`)
- `RSTEAM_ROLE`: تقييد الدور الذي يمكن لجلسة الوكيل المطالبة به؛ يؤثر فقط في `worklog claim`
- `RSTEAM_REMINDER_STATE_DIR`: تجاوز دليل ذاكرة التخزين المؤقت لكل جلسة الذي تستخدمه `rsteam hook claude` و`rsteam hook codex` و`rsteam hook agy` (الافتراضي `~/.config/research-team-cli/reminders`)؛ أبقِه خارج مساحة عمل المشروع.
- `RSTEAM_ZOTERO_API_KEY` / `RSTEAM_ZOTERO_SERVER_ID` / `RSTEAM_ZOTERO_KEY_FILE`: مصادقة Zotero المفوّضة
- `RSTEAM_ZOTERO_URL`: تجاوز عنوان API المحلي لـ Zotero (الافتراضي `http://127.0.0.1:23119/api`)
- `RSTEAM_HUMAN_APPROVAL`: **لأداة الاختبار فقط** (`1` يتجاوز فحوص بوابة الإنسان في اختبارات العقد). يجب ألا يضبطه الوكلاء أبدًا؛ وليس آلية لموافقة المستخدم.

راجع [docs/adapters.md](adapters.md) لإرشادات التكامل مع Codex وClaude Code وAntigravity Orchestrator وACP ووضع البحث وDSH.

## الفحوص والاختبارات

```bash
npm run check
npm test
```

## الترخيص

MIT
