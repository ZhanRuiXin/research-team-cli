(() => {
  /* Copy aligned 1:1 with dsh-research-team-preset/panel/i18n.js */
  const I18N = {
    zh: {
      live: '实时',
      offline: '离线',
      dark: '深色',
      light: '浅色',
      refresh: '刷新',
      fit: '适应窗口',
      zoomIn: '放大',
      zoomOut: '缩小',
      resizerTitle: '拖动调整高度，双击恢复默认',
      zoomReset: '重置缩放',
      archHint: '单击或框选节点，针对它提问',
      archCatalogCollapse: '收起目录',
      archCatalogExpand: '展开目录 ({count})',
      archNotesToggle: '说明与备注',
      archNotesCount: '说明与备注 ({count})',
      archNotesHide: '收起备注',
      noArchNotes: '暂无备注',
      noLitEntries: '该分类暂无文献',
      moreEvidence: '… 另有 {count} 条证据',
      worklog: '工作项',
      experiments: '实验',
      literature: '文献',
      activity: '最近动态',
      architecture: '架构',
      decisionMode: '阻塞项决策方式',
      decisionHuman: '人工决策',
      decisionAdvisor: '智能决策',
      approvalMode: '实验审批方式',
      approvalRequired: '需要审批',
      approvalAuto: '自动审批',
      showDone: '显示已完成',
      hideDone: '隐藏已完成',
      doneCount: '已完成 {count}',
      showArchived: '显示已归档',
      hideArchived: '隐藏已归档',
      autoArchive: '自动归档',
      accept: '确认完成',
      sendBack: '退回',
      approve: '批准',
      reject: '拒绝',
      cancel: '撤销',
      arrange: '自动排布',
      archive: '归档',
      restore: '恢复',
      copyQuote: '引用',
      addNote: '添加备注',
      notePlaceholder: '为当前卡片或选中节点添加备注…',
      openOs: '打开',
      openZotero: '在 Zotero 中打开',
      pendingHuman: '有 {items} 个工作项、{runs} 个实验需要你验收/批准',
      jumpWorklog: '查看工作项',
      jumpExp: '查看实验',
      kpiItems: '活跃工作项',
      kpiRuns: '开放实验',
      kpiPending: '待处理',
      noItems: '暂无工作项',
      noRuns: '暂无实验记录',
      noLit: '还没有文献分类',
      noActivity: '暂无活动记录',
      noArch: '暂无架构卡片',
      noObjective: '尚未设置研究目标',
      returnReason: '退回原因：',
      cancelReason: '撤销原因（可选）：',
      copied: '已复制引用',
      updated: '已更新',
      errorPrefix: '操作失败：',
      nativeOnly: '无法在页面预览，请点击右上角「打开」用默认应用查看。',
      checklist: '清单 {done}/{total}',
      checklistLabel: '清单：',
      evidenceCount: '证据 {count} 条',
      evidenceLabel: '证据：',
      stepsCount: '子步骤 {done}/{total}',
      nextLabel: '下一步：',
      blockedLabel: '阻塞：',
      summaryLabel: '摘要：',
      rangeLabel: '提交范围：',
      linkedArch: '关联架构：',
      deliverablesLabel: '交付文件：',
      questionLabel: '问题：',
      hypothesisLabel: '假设：',
      ruleLabel: '判定：',
      budgetLabel: '预算 {budget}',
      budgetSourceLabel: '预算来源：{source}',
      reasonLabel: '原因：',
      seedsLabel: '种子：{seeds}',
      runningFor: '已进行 {elapsed}',
      took: '用时 {elapsed}',
      trainedScored: '已训练 {trained} · 已评测 {scored}',
      dispatchDetails: '调度详情',
      expand: '展开',
      collapse: '收起',
      resourcesSummary: '资源 {total} 个（活跃 {active}）',
      policyHeader: '实验策略 · 默认资源 {resource} · 队列目标 {depth}',
      resourceRow: '{resource} · 运行中 {running} · 已批准 {approved} · 就绪 {ready}/{target} · 缺口 {gap}',
      canStart: ' · 可启动 {dispatch}',
      readyCode: '代码',
      readyConfig: '配置',
      readyLauncher: '启动',
      readyReview: '复核',
      quoteItem: '@工作项 #{id}「{title}」',
      quoteRun: '@实验 {name}',
      quoteArch: '@架构 {id} v{version} 节点 [{nodes}]',
      toastItemAccept: '工作项已确认完成。',
      toastItemReturn: '工作项已退回进行中。',
      toastExpApprove: '实验已批准。',
      toastExpReject: '实验已拒绝。',
      toastExpCancel: '实验已撤销。',
      toastApprovalAuto: '实验审批方式已设为自动审批。',
      toastApprovalRequired: '实验审批方式已设为需要审批。',
      toastDecisionAdvisor: '阻塞项改由顾问决策。',
      toastDecisionHuman: '阻塞项改由你决策。',
      toastArchAutoOn: '已开启架构卡自动归档。',
      toastArchAutoOff: '已关闭架构卡自动归档。',
      toastArchArchived: '已归档架构卡。',
      toastArchRestored: '已恢复架构卡。',
      toastArchArranged: '已完成自动排布。',
      toastArchAnnotated: '已添加备注。'
    },
    en: {
      live: 'Live',
      offline: 'Offline',
      dark: 'Dark',
      light: 'Light',
      refresh: 'Refresh',
      fit: 'Fit',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      resizerTitle: 'Drag to resize height, double-click to reset',
      zoomReset: 'Reset zoom',
      archHint: 'Click or drag-select nodes to ask about them',
      archCatalogCollapse: 'Hide catalog',
      archCatalogExpand: 'All cards ({count})',
      archNotesToggle: 'Notes & info',
      archNotesCount: 'Notes & info ({count})',
      archNotesHide: 'Hide notes',
      noArchNotes: 'No notes yet',
      noLitEntries: 'No entries in this category',
      moreEvidence: '… {count} more evidence item(s)',
      worklog: 'Work items',
      experiments: 'Experiments',
      literature: 'Literature',
      activity: 'Activity',
      architecture: 'Architecture',
      decisionMode: 'Blocker decisions',
      decisionHuman: 'Human',
      decisionAdvisor: 'Advisor',
      approvalMode: 'Experiment approval',
      approvalRequired: 'Requires approval',
      approvalAuto: 'Automatic',
      showDone: 'Show completed',
      hideDone: 'Hide completed',
      doneCount: '{count} completed',
      showArchived: 'Show archived',
      hideArchived: 'Hide archived',
      autoArchive: 'Auto-archive',
      accept: 'Confirm',
      sendBack: 'Send back',
      approve: 'Approve',
      reject: 'Reject',
      cancel: 'Withdraw',
      arrange: 'Arrange',
      archive: 'Archive',
      restore: 'Restore',
      copyQuote: 'Quote',
      addNote: 'Add note',
      notePlaceholder: 'Add a note to this card or selected nodes…',
      openOs: 'Open',
      openZotero: 'Open in Zotero',
      pendingHuman: '{items} work item(s) and {runs} experiment(s) need your decision',
      jumpWorklog: 'Work items',
      jumpExp: 'Experiments',
      kpiItems: 'Active items',
      kpiRuns: 'Open runs',
      kpiPending: 'Pending',
      noItems: 'No work items yet',
      noRuns: 'No experiments yet',
      noLit: 'No literature categories yet',
      noActivity: 'No recent activity',
      noArch: 'No architecture cards yet',
      noObjective: 'No research objective yet',
      returnReason: 'Reason for sending back:',
      cancelReason: 'Reason for withdrawal (optional):',
      copied: 'Quote copied',
      updated: 'Updated',
      errorPrefix: 'Operation failed: ',
      nativeOnly: 'Cannot preview in browser — click "Open" above.',
      checklist: 'Checklist {done}/{total}',
      checklistLabel: 'Checklist: ',
      evidenceCount: 'Evidence: {count}',
      evidenceLabel: 'Evidence: ',
      stepsCount: 'Steps {done}/{total}',
      nextLabel: 'Next: ',
      blockedLabel: 'Blocked: ',
      summaryLabel: 'Summary: ',
      rangeLabel: 'Diff range: ',
      linkedArch: 'Linked architecture: ',
      deliverablesLabel: 'Deliverables: ',
      questionLabel: 'Question: ',
      hypothesisLabel: 'Hypothesis: ',
      ruleLabel: 'Decision rule: ',
      budgetLabel: 'Budget {budget}',
      budgetSourceLabel: 'Budget source: {source}',
      reasonLabel: 'Reason: ',
      seedsLabel: 'Seeds: {seeds}',
      runningFor: 'Running for {elapsed}',
      took: 'Took {elapsed}',
      trainedScored: 'Trained {trained} · Scored {scored}',
      dispatchDetails: 'Dispatch details',
      expand: 'Expand',
      collapse: 'Collapse',
      resourcesSummary: '{total} resource(s) ({active} active)',
      policyHeader: 'Experiment policy · Default resource {resource} · Queue target {depth}',
      resourceRow: '{resource} · Running {running} · Approved {approved} · Ready {ready}/{target} · Gap {gap}',
      canStart: ' · Can start {dispatch}',
      readyCode: 'Code',
      readyConfig: 'Config',
      readyLauncher: 'Launcher',
      readyReview: 'Review',
      quoteItem: '@Work item #{id} "{title}"',
      quoteRun: '@Experiment {name}',
      quoteArch: '@Architecture {id} v{version} nodes [{nodes}]',
      toastItemAccept: 'Work item confirmed complete.',
      toastItemReturn: 'Work item moved back to in progress.',
      toastExpApprove: 'Experiment approved.',
      toastExpReject: 'Experiment rejected.',
      toastExpCancel: 'Experiment withdrawn.',
      toastApprovalAuto: 'Experiment approval is now automatic.',
      toastApprovalRequired: 'Experiment approval is now required.',
      toastDecisionAdvisor: 'Blockers are decided by the advisor now.',
      toastDecisionHuman: 'Blockers are yours to decide now.',
      toastArchAutoOn: 'Auto-archive enabled for architecture cards.',
      toastArchAutoOff: 'Auto-archive disabled for architecture cards.',
      toastArchArchived: 'Architecture card archived.',
      toastArchRestored: 'Architecture card restored.',
      toastArchArranged: 'Architecture card arranged.',
      toastArchAnnotated: 'Note added.'
    }
  }

  const STATUS_LABELS = {
    todo: { zh: '待办', en: 'To do' },
    in_progress: { zh: '进行中', en: 'In progress' },
    in_review: { zh: '待确认', en: 'Needs review' },
    blocked: { zh: '阻塞', en: 'Blocked' },
    done: { zh: '完成', en: 'Done' },
    canceled: { zh: '已取消', en: 'Canceled' }
  }

  const RUN_STATE_LABELS = {
    planned: { zh: '已登记', en: 'Registered' },
    awaiting_approval: { zh: '待批准', en: 'Needs approval' },
    approved: { zh: '已批准待启动', en: 'Approved, not started' },
    running: { zh: '运行中', en: 'Running' },
    completed: { zh: '已完成', en: 'Completed' },
    stopped: { zh: '已停止', en: 'Stopped' },
    failed: { zh: '失败', en: 'Failed' },
    canceled: { zh: '已取消', en: 'Canceled' },
    rejected: { zh: '已拒绝', en: 'Rejected' }
  }

  const NODE_KIND_LABELS = {
    input: { zh: '输入', en: 'Input' },
    data: { zh: '数据', en: 'Data' },
    module: { zh: '模块', en: 'Module' },
    output: { zh: '输出', en: 'Output' },
    loss: { zh: '目标', en: 'Target' },
    note: { zh: '说明', en: 'Note' }
  }

  const GROUP_LABELS = {
    method: { zh: '方法', en: 'Method' },
    model: { zh: '模型', en: 'Model' },
    experiment: { zh: '实验', en: 'Experiment' },
    pipeline: { zh: '流程', en: 'Pipeline' },
    implementation: { zh: '实现', en: 'Implementation' },
    data: { zh: '数据', en: 'Data' },
    training: { zh: '训练', en: 'Training' },
    architecture: { zh: '架构', en: 'Architecture' }
  }

  const ROLE_LABELS = {
    advisor: { zh: '顾问', en: 'Advisor' },
    designer: { zh: '设计', en: 'Designer' },
    researcher: { zh: '文献', en: 'Researcher' },
    data: { zh: '数据', en: 'Data' },
    builder: { zh: '工程', en: 'Builder' },
    runner: { zh: '实验', en: 'Runner' },
    reviewer: { zh: '复核', en: 'Reviewer' },
    writer: { zh: '写作', en: 'Writer' },
    lead: { zh: '统筹', en: 'Lead' },
    user: { zh: '用户', en: 'User' }
  }

  const BUDGET_SOURCE_LABELS = {
    estimate: { zh: '估算', en: 'Estimate' },
    user: { zh: '用户限定', en: 'User limit' },
    environment: { zh: '环境限定', en: 'Environment limit' }
  }

  const ACTIVITY_TYPE_LABELS = {
    progress: { zh: '进度', en: 'Progress' },
    decision: { zh: '决策', en: 'Decision' },
    evidence: { zh: '证据', en: 'Evidence' },
    status: { zh: '状态', en: 'Status' }
  }

  const NODE_ACCENTS = {
    input: '#0284c7',
    data: '#0d9488',
    module: '#2563eb',
    output: '#16a34a',
    loss: '#dc2626',
    note: '#d97706'
  }

  let state = null
  let lastStateSignature = ''
  let lastRenderedArchId = ''
  let initializedExpansions = false
  let lang = localStorage.getItem('rsteam-ui:lang') || 'zh'
  let theme = localStorage.getItem('rsteam-ui:theme') || 'light'
  let foldedPanels = {}
  try {
    foldedPanels = JSON.parse(localStorage.getItem('rsteam-ui:folded') || '{}') || {}
  } catch {
    foldedPanels = {}
  }
  let showDoneItems = false
  let showDoneRuns = false
  let showArchivedArch = false
  let pipelineExpanded = localStorage.getItem('rsteam-ui:pipeline-open') === 'true'
  let archChipsOpen = localStorage.getItem('rsteam-ui:arch-chips-open') !== 'false'
  let archNotesOpen = localStorage.getItem('rsteam-ui:arch-notes-open') === 'true'
  let selectedArchId = ''
  const expandedItems = new Set()
  const expandedRuns = new Set()
  const openLitCats = new Set()
  const expandedLitEntries = new Set()
  let litInitialized = false
  const selectedNodes = new Set()
  let view = { x: 0, y: 0, scale: 1 }
  let dragging = null
  let dragMoved = false
  let previewFilePath = ''

  const $ = (id) => document.getElementById(id)
  const t = (key, vars = {}) => {
    let text = I18N[lang][key] ?? key
    for (const [k, v] of Object.entries(vars)) text = text.replace(`{${k}}`, String(v))
    return text
  }
  const mapLabel = (table, key) => {
    const k = String(key ?? '')
    return table[k]?.[lang] ?? k
  }
  const statusLabel = (s) => mapLabel(STATUS_LABELS, s)
  const runStateLabel = (s) => mapLabel(RUN_STATE_LABELS, s)
  const nodeKindLabel = (k) => mapLabel(NODE_KIND_LABELS, k)
  const groupLabel = (g) => {
    const raw = String(g ?? '')
    return GROUP_LABELS[raw.toLowerCase()]?.[lang] ?? raw
  }
  const roleLabel = (r) => {
    const raw = String(r ?? '')
    const exact = ROLE_LABELS[raw.toLowerCase()]?.[lang]
    if (exact) return exact
    const match = raw.match(/^([a-z]+)([-_]\d+)$/i)
    if (match) {
      const base = ROLE_LABELS[match[1].toLowerCase()]?.[lang]
      if (base) return `${base}${match[2]}`
    }
    return raw
  }
  const budgetSourceLabel = (s) => mapLabel(BUDGET_SOURCE_LABELS, s)
  const activityTypeLabel = (k) => mapLabel(ACTIVITY_TYPE_LABELS, k)

  function actionToast(payload) {
    if (payload.op === 'item-decide') return payload.decision === 'accept' ? t('toastItemAccept') : t('toastItemReturn')
    if (payload.op === 'exp-approve') return payload.decision === 'approved' ? t('toastExpApprove') : t('toastExpReject')
    if (payload.op === 'exp-cancel') return t('toastExpCancel')
    if (payload.op === 'approval-mode') return payload.mode === 'auto' ? t('toastApprovalAuto') : t('toastApprovalRequired')
    if (payload.op === 'decision-mode') return payload.mode === 'advisor' ? t('toastDecisionAdvisor') : t('toastDecisionHuman')
    if (payload.op === 'arch-auto') return payload.enabled ? t('toastArchAutoOn') : t('toastArchAutoOff')
    if (payload.op === 'arch-archive') return payload.archived ? t('toastArchArchived') : t('toastArchRestored')
    if (payload.op === 'arch-arrange') return t('toastArchArranged')
    if (payload.op === 'arch-annotate') return t('toastArchAnnotated')
    return t('updated')
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', theme)
    $('themeBtn').textContent = theme === 'dark' ? t('light') : t('dark')
  }

  function applyPanelFolds() {
    for (const panel of document.querySelectorAll('[data-panel]')) {
      const key = panel.getAttribute('data-panel')
      const collapsed = foldedPanels[key] === true
      panel.classList.toggle('is-collapsed', collapsed)
      const btn = panel.querySelector('[data-toggle-panel]')
      if (btn) btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true')
    }
    const workPair = $('workPair')
    if (workPair) workPair.classList.toggle('is-pair', foldedPanels.worklog !== true && foldedPanels.exp !== true)
    const bottomPair = $('bottomPair')
    if (bottomPair) bottomPair.classList.toggle('is-pair', foldedPanels.lit !== true && foldedPanels.activity !== true)
  }

  function showToast(msg) {
    const node = $('toast')
    node.textContent = msg
    node.classList.remove('hidden')
    clearTimeout(showToast._timer)
    showToast._timer = setTimeout(() => node.classList.add('hidden'), 2400)
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text)
      showToast(t('copied'))
    } catch {
      prompt('Copy:', text)
    }
  }

  function captureScrolls() {
    const ids = ['worklogBody', 'expScroll', 'litBody', 'activityBody', 'archChips', 'archNotes']
    const saved = {}
    for (const id of ids) {
      const node = $(id)
      if (node) saved[id] = node.scrollTop
    }
    return saved
  }

  function restoreScrolls(saved) {
    for (const [id, top] of Object.entries(saved)) {
      const node = $(id)
      if (node) node.scrollTop = top
    }
  }

  function seedInitialState(data) {
    if (!initializedExpansions) {
      initializedExpansions = true
      for (const item of data.cards ?? []) {
        if (!item.parent && (item.status === 'in_review' || item.status === 'in_progress' || item.status === 'blocked')) {
          expandedItems.add(item.id)
        }
      }
      for (const run of data.runs ?? []) {
        if (run.state === 'awaiting_approval' || run.state === 'running') {
          expandedRuns.add(run.name)
        }
      }
    }
    if (!litInitialized && (data.literature?.categories?.length ?? 0) > 0) {
      litInitialized = true
      openLitCats.add(data.literature.categories[0].id)
    }
  }

  async function postAction(payload) {
    try {
      const res = await fetch('/api/action', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (!res.ok || data.ok === false) {
        showToast(t('errorPrefix') + (data.error || res.statusText))
        return
      }
      if (data.state) {
        state = data.state
        lastStateSignature = JSON.stringify(data.state)
        render({ preserveScroll: true })
      }
      showToast(actionToast(payload))
    } catch (error) {
      showToast(t('errorPrefix') + error.message)
    }
  }

  async function fetchState(force = false) {
    if (!force && dragging) return
    try {
      const res = await fetch('/api/state')
      const data = await res.json()
      if (res.ok && data.ok) {
        const dot = $('statusDot')
        dot.textContent = t('live')
        dot.classList.remove('offline')
        const sig = JSON.stringify(data)
        if (!force && sig === lastStateSignature) return
        const isFirst = lastStateSignature === ''
        lastStateSignature = sig
        state = data
        seedInitialState(data)
        render({ preserveScroll: !isFirst, autoFit: isFirst })
      }
    } catch {
      const dot = $('statusDot')
      dot.textContent = t('offline')
      dot.classList.add('offline')
    }
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag)
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'className') node.className = v
      else if (k === 'textContent') node.textContent = v
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v)
      else if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v === true ? '' : String(v))
    }
    for (const child of Array.isArray(children) ? children : [children]) {
      if (child === null || child === undefined || child === false) continue
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child)
    }
    return node
  }

  function formatDuration(ms) {
    if (!ms || ms < 1000) return ''
    const totalSec = Math.floor(ms / 1000)
    if (totalSec < 60) return lang === 'zh' ? `${totalSec} 秒` : `${totalSec}s`
    const totalMin = Math.floor(totalSec / 60)
    if (totalMin < 60) return lang === 'zh' ? `${totalMin} 分钟` : `${totalMin} min`
    const h = Math.floor(totalMin / 60)
    const m = totalMin % 60
    if (h < 24) {
      return lang === 'zh' ? (m ? `${h} 小时 ${m} 分` : `${h} 小时`) : (m ? `${h} h ${m} min` : `${h} h`)
    }
    const d = Math.floor(h / 24)
    const rh = h % 24
    return lang === 'zh' ? `${d} 天 ${rh} 小时` : `${d} d ${rh} h`
  }

  function archTitleOf(id) {
    const card = (state?.architectures ?? []).find((c) => c.id === id)
    return card?.title || id
  }

  function renderWorklog() {
    const body = $('worklogBody')
    body.innerHTML = ''
    const cards = state.cards ?? []
    const stepsByParent = new Map()
    for (const c of cards) {
      if (c.parent) {
        if (!stepsByParent.has(c.parent)) stepsByParent.set(c.parent, [])
        stepsByParent.get(c.parent).push(c)
      }
    }
    const top = cards.filter((c) => !c.parent && (showDoneItems || (c.status !== 'done' && c.status !== 'canceled')))
    if (top.length === 0) {
      body.appendChild(el('div', { className: 'empty', textContent: t('noItems') }))
      return
    }
    for (const item of top) body.appendChild(renderItemCard(item, stepsByParent.get(item.id) ?? []))
  }

  function renderItemCard(item, steps = []) {
    const expanded = expandedItems.has(item.id)
    const needsAttn = item.status === 'in_review' && item.kind === 'gated'
    const card = el('div', { className: `row-card${needsAttn ? ' needs-attention' : ''}${expanded ? ' is-expanded' : ''}` })
    const subParts = []
    if (item.checklistTotal > 0) subParts.push(t('checklist', { done: item.checklistDone, total: item.checklistTotal }))
    if (item.evidenceCount > 0) subParts.push(t('evidenceCount', { count: item.evidenceCount }))
    if (steps.length > 0) {
      subParts.push(t('stepsCount', { done: steps.filter((s) => s.status === 'done' || s.status === 'canceled').length, total: steps.length }))
    }

    const metaParts = [`#${item.id}`]
    if (item.owner) metaParts.push(`@${item.owner}`)
    if (item.next) metaParts.push(`${t('nextLabel')}${item.next}`)
    for (const part of subParts) metaParts.push(part)
    const atButton = el('button', {
      className: 'at-btn',
      type: 'button',
      textContent: '@',
      title: t('quoteItem', { id: item.id, title: item.title }),
      onClick: (e) => { e.stopPropagation(); copyText(t('quoteItem', { id: item.id, title: item.title })) }
    })
    const stateControl = needsAttn
      ? el('span', { className: 'rtp-inline-decide' }, [
          el('button', {
            className: 'btn btn-sm btn-ok',
            type: 'button',
            textContent: t('accept'),
            onClick: (e) => { e.stopPropagation(); postAction({ op: 'item-decide', itemId: item.id, decision: 'accept' }) }
          }),
          el('button', {
            className: 'btn btn-sm btn-danger',
            type: 'button',
            textContent: t('sendBack'),
            onClick: (e) => {
              e.stopPropagation()
              const reason = prompt(t('returnReason'), '')
              if (reason !== null) postAction({ op: 'item-decide', itemId: item.id, decision: 'return', reason })
            }
          })
        ])
      : el('span', { className: `badge badge-${item.status}`, textContent: statusLabel(item.status) })
    const head = el('div', {
      className: 'row-head',
      onClick: () => {
        if (expandedItems.has(item.id)) expandedItems.delete(item.id)
        else expandedItems.add(item.id)
        renderWorklog()
      }
    }, [
      el('span', { className: `rtp-dot badge-${item.status}`, 'aria-hidden': 'true' }),
      el('div', { className: 'row-main' }, [
        el('div', { className: 'row-title-line' }, [
          el('span', { className: 'row-title', textContent: item.title }),
          stateControl,
          atButton
        ]),
        metaParts.length > 0 ? el('div', { className: 'row-sub', textContent: metaParts.join(' · ') }) : null
      ])
    ])
    card.appendChild(head)

    if (expanded) {
      const detail = el('div', { className: 'row-detail' })
      if (item.blocked) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: t('blockedLabel') }), item.blocked]))
      if (item.summary) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: t('summaryLabel') }), item.summary]))
      if (item.base || item.head) {
        detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: t('rangeLabel') }), `${item.base || '—'}..${item.head || 'HEAD'}`]))
      }
      if (item.evidenceCount > 0) {
        const evidenceItems = item.evidence ?? []
        const list = el('ul', { className: 'detail-list' })
        for (const ev of evidenceItems.slice(0, 8)) {
          list.appendChild(el('li', { className: 'detail-list-item', textContent: ev }))
        }
        const section = el('div', { className: 'detail-section' }, [
          el('strong', { className: 'detail-section-label', textContent: `${t('evidenceCount', { count: item.evidenceCount })}：` }),
          list,
          evidenceItems.length > 8
            ? el('div', { className: 'detail-more', textContent: t('moreEvidence', { count: evidenceItems.length - 8 }) })
            : null
        ])
        detail.appendChild(section)
      }
      if (item.checklist?.length) {
        const list = el('ul', { className: 'detail-checklist' })
        for (const c of item.checklist) {
          list.appendChild(el('li', { className: `detail-check-item${c.done ? ' is-done' : ''}` }, [
            el('span', { className: 'check-icon', textContent: c.done ? '☑' : '☐' }),
            el('span', { textContent: c.text })
          ]))
        }
        detail.appendChild(el('div', { className: 'detail-section' }, [
          el('strong', { className: 'detail-section-label', textContent: t('checklistLabel') }),
          list
        ]))
      }
      if (item.architectures?.length) {
        const archRow = el('div', { className: 'detail-actions' })
        archRow.appendChild(el('strong', { className: 'inline-label', textContent: t('linkedArch') }))
        for (const archId of item.architectures) {
          archRow.appendChild(el('button', {
            className: 'btn btn-sm',
            type: 'button',
            textContent: archTitleOf(archId),
            title: archId,
            onClick: () => {
              selectedArchId = archId
              selectedNodes.clear()
              foldedPanels.arch = false
              applyPanelFolds()
              renderArchitecture(true)
            }
          }))
        }
        detail.appendChild(archRow)
      }
      if (item.deliverables?.length) {
        const delRow = el('div', { className: 'detail-actions' })
        delRow.appendChild(el('strong', { className: 'inline-label', textContent: t('deliverablesLabel') }))
        for (const d of item.deliverables) {
          delRow.appendChild(el('button', {
            className: 'btn btn-sm',
            type: 'button',
            textContent: d.label || d.path || d.url,
            onClick: () => d.kind === 'url' ? window.open(d.url, '_blank') : openPreview(d)
          }))
        }
        detail.appendChild(delRow)
      }
      if (steps.length > 0) {
        const stepList = el('div', { className: 'step-list' })
        for (const step of steps) stepList.appendChild(renderItemCard(step, []))
        detail.appendChild(stepList)
      }
      card.appendChild(detail)
    }
    return card
  }

  function renderExperiments() {
    const strip = $('pipelineSummary')
    strip.innerHTML = ''
    const p = state.pipeline ?? { trained: 0, scored: 0, resources: [] }
    const resources = Array.isArray(p.resources) ? p.resources : []
    const isResourceActive = (r) => r.running > 0 || r.approved > 0 || r.target > 0
    const activeCount = resources.filter(isResourceActive).length
    const hasPolicy = Boolean(state.policy?.objective || state.policy?.resource)
    const hasDetails = resources.length > 0 || hasPolicy

    const headLeft = el('div', { className: 'pipeline-head-left' }, [
      el('span', { className: 'pipeline-chip', textContent: t('trainedScored', { trained: p.trained, scored: p.scored }) }),
      resources.length > 0
        ? el('span', { className: 'pipeline-chip', textContent: t('resourcesSummary', { total: resources.length, active: activeCount }) })
        : null
    ])
    const head = el('div', { className: 'pipeline-head' }, [
      headLeft,
      hasDetails
        ? el('button', {
            className: 'btn btn-sm btn-ghost',
            type: 'button',
            'aria-expanded': String(pipelineExpanded),
            textContent: pipelineExpanded ? `▾ ${t('collapse')}` : `▸ ${t('dispatchDetails')}`,
            onClick: () => {
              pipelineExpanded = !pipelineExpanded
              localStorage.setItem('rsteam-ui:pipeline-open', String(pipelineExpanded))
              renderExperiments()
            }
          })
        : null
    ])
    strip.appendChild(head)

    if (pipelineExpanded && hasDetails) {
      const detail = el('div', { className: 'pipeline-detail' })
      if (hasPolicy) {
        const policyLine = t('policyHeader', {
          resource: state.policy?.resource || '—',
          depth: state.policy?.queueDepth ?? 2
        })
        detail.appendChild(el('div', { className: 'pipeline-policy', textContent: policyLine }))
      }
      const sorted = [...resources].sort((a, b) => (isResourceActive(a) ? 0 : 1) - (isResourceActive(b) ? 0 : 1))
      for (const r of sorted) {
        let text = t('resourceRow', {
          resource: r.resource,
          running: r.running,
          approved: r.approved,
          ready: r.ready,
          target: r.target,
          gap: r.gap
        })
        if (r.dispatch) text += t('canStart', { dispatch: r.dispatch })
        detail.appendChild(el('span', {
          className: `pipeline-chip${isResourceActive(r) ? '' : ' is-idle'}`,
          textContent: text
        }))
      }
      strip.appendChild(detail)
    }

    const body = $('expBody')
    body.innerHTML = ''
    const openStates = new Set(['planned', 'awaiting_approval', 'approved', 'running'])
    const runs = (state.runs ?? []).filter((r) => showDoneRuns || openStates.has(r.state))
    if (runs.length === 0) {
      body.appendChild(el('div', { className: 'empty', textContent: t('noRuns') }))
      return
    }
    for (const run of runs) {
      const expanded = expandedRuns.has(run.name)
      const needsAttn = run.state === 'awaiting_approval'
      const card = el('div', { className: `row-card${needsAttn ? ' needs-attention' : ''}${expanded ? ' is-expanded' : ''}` })
      const dur = formatDuration(run.elapsedMs)
      const timed = dur ? (run.state === 'running' ? t('runningFor', { elapsed: dur }) : t('took', { elapsed: dur })) : ''
      const subParts = [
        run.resource,
        run.seeds ? t('seedsLabel', { seeds: run.seeds }) : '',
        timed
      ].filter(Boolean)
      const atButton = el('button', {
        className: 'at-btn',
        type: 'button',
        textContent: '@',
        title: t('quoteRun', { name: run.name }),
        onClick: (e) => { e.stopPropagation(); copyText(t('quoteRun', { name: run.name })) }
      })
      const stateControl = needsAttn
        ? el('span', { className: 'rtp-inline-decide' }, [
            el('button', {
              className: 'btn btn-sm btn-ok',
              type: 'button',
              textContent: t('approve'),
              onClick: (e) => { e.stopPropagation(); postAction({ op: 'exp-approve', runId: run.name, decision: 'approved' }) }
            }),
            el('button', {
              className: 'btn btn-sm btn-danger',
              type: 'button',
              textContent: t('reject'),
              onClick: (e) => { e.stopPropagation(); postAction({ op: 'exp-approve', runId: run.name, decision: 'rejected' }) }
            })
          ])
        : el('span', { className: 'rtp-state-control' }, [
            el('span', { className: `badge badge-${run.state}`, textContent: runStateLabel(run.state) }),
            ['planned', 'approved'].includes(run.state)
              ? el('button', {
                  className: 'btn btn-sm btn-danger',
                  type: 'button',
                  textContent: t('cancel'),
                  onClick: (e) => {
                    e.stopPropagation()
                    const reason = prompt(t('cancelReason'), '')
                    if (reason !== null) postAction({ op: 'exp-cancel', runId: run.name, reason })
                  }
                })
              : null
          ])
      card.appendChild(el('div', {
        className: 'row-head',
        onClick: () => {
          if (expandedRuns.has(run.name)) expandedRuns.delete(run.name)
          else expandedRuns.add(run.name)
          renderExperiments()
        }
      }, [
        el('span', { className: `rtp-dot badge-${run.state}`, 'aria-hidden': 'true' }),
        el('div', { className: 'row-main' }, [
          el('div', { className: 'row-title-line' }, [
            el('span', { className: 'row-title row-run-name', textContent: run.name }),
            stateControl,
            atButton
          ]),
          subParts.length > 0 ? el('div', { className: 'row-sub', textContent: subParts.join(' · ') }) : null
        ])
      ]))
      if (expanded) {
        const detail = el('div', { className: 'row-detail' })
        const readyPills = el('div', { className: 'detail-pills' })
        for (const [label, ok] of [
          [t('readyCode'), run.codeReady],
          [t('readyConfig'), run.configReady],
          [t('readyLauncher'), run.launcherReady],
          [t('readyReview'), run.reviewReady]
        ]) {
          readyPills.appendChild(el('span', { className: `badge${ok ? ' badge-ready-ok' : ''}`, textContent: `${ok ? '✓' : '○'} ${label}` }))
        }
        detail.appendChild(readyPills)
        if (run.question) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: t('questionLabel') }), run.question]))
        if (run.hypothesis) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: t('hypothesisLabel') }), run.hypothesis]))
        if (run.decisionRule) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: t('ruleLabel') }), run.decisionRule]))
        if (run.budget) {
          detail.appendChild(el('div', { className: 'detail-kv' }, [
            el('strong', { textContent: t('budgetLabel', { budget: run.budget }) }),
            ` · ${t('budgetSourceLabel', { source: budgetSourceLabel(run.budgetSource || 'estimate') })}`
          ]))
        }
        if (run.blocker) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: t('blockedLabel') }), run.blocker]))
        if (run.reason) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: t('reasonLabel') }), run.reason]))
        if (run.evidence) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: t('evidenceLabel') }), run.evidence]))
        card.appendChild(detail)
      }
      body.appendChild(card)
    }
  }

  function renderLiterature() {
    const body = $('litBody')
    body.innerHTML = ''
    const cats = state.literature?.categories ?? []
    if (cats.length === 0) {
      body.appendChild(el('div', { className: 'empty', textContent: t('noLit') }))
      return
    }
    for (const cat of cats) {
      const box = el('div', { className: 'lit-cat' })
      const isOpen = openLitCats.has(cat.id)
      box.appendChild(el('div', {
        className: 'lit-cat-head',
        onClick: () => {
          if (openLitCats.has(cat.id)) openLitCats.delete(cat.id)
          else openLitCats.add(cat.id)
          renderLiterature()
        }
      }, [
        el('span', { className: 'lit-cat-name' }, [
          el('span', { className: 'chevron', textContent: isOpen ? '▾' : '▸' }),
          el('span', { textContent: cat.label })
        ]),
        el('span', { className: 'lit-cat-count', textContent: String(cat.entries.length) })
      ]))
      if (isOpen) {
        const list = el('div', { className: 'lit-entries' })
        if (cat.entries.length === 0) {
          list.appendChild(el('div', { className: 'empty empty-compact', textContent: t('noLitEntries') }))
        }
        for (const entry of cat.entries) {
          const entryOpen = expandedLitEntries.has(entry.key)
          const authors = Array.isArray(entry.authors) ? entry.authors.filter(Boolean).join(', ') : ''
          const metaParts = [authors, entry.year ? String(entry.year) : '', entry.key].filter(Boolean)
          const meta = el('div', { className: 'lit-meta', textContent: metaParts.join(' · ') })
          const toggleEntry = () => {
            if (expandedLitEntries.has(entry.key)) expandedLitEntries.delete(entry.key)
            else expandedLitEntries.add(entry.key)
            renderLiterature()
          }
          const row = el('div', { className: `lit-entry${entryOpen ? ' is-open' : ''}` }, [
            el('div', {
              className: 'lit-entry-main',
              role: 'button',
              tabindex: '0',
              'aria-expanded': entryOpen ? 'true' : 'false',
              onClick: toggleEntry,
              onKeydown: (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  toggleEntry()
                }
              }
            }, [
              el('div', { className: 'lit-entry-text' }, [
                el('div', { className: 'lit-title', textContent: entry.title }),
                meta
              ]),
              el('div', { className: 'lit-actions' }, [
                el('button', {
                  className: 'btn btn-sm btn-ghost',
                  type: 'button',
                  textContent: t('copyQuote'),
                  title: `\\cite{${entry.key}}`,
                  onClick: (e) => { e.stopPropagation(); copyText(`\\cite{${entry.key}}`) }
                }),
                el('button', {
                  className: 'btn btn-sm btn-ghost',
                  type: 'button',
                  textContent: t('openOs'),
                  title: t('openZotero'),
                  onClick: (e) => { e.stopPropagation(); postAction({ op: 'open-zotero', id: entry.key }) }
                })
              ])
            ]),
            entryOpen && entry.note ? el('div', { className: 'lit-note', textContent: entry.note }) : null
          ])
          list.appendChild(row)
        }
        box.appendChild(list)
      }
      body.appendChild(box)
    }
  }

  function formatActivitySummary(row) {
    if (row.type === 'status') {
      const parts = String(row.summary ?? '').split(/\s*->\s*/)
      if (parts.length === 2) {
        return `${statusLabel(parts[0])} → ${statusLabel(parts[1])}`
      }
    }
    return row.summary
  }

  function renderActivity() {
    const body = $('activityBody')
    body.innerHTML = ''
    const rows = state.activity ?? []
    if (rows.length === 0) {
      body.appendChild(el('div', { className: 'empty', textContent: t('noActivity') }))
      return
    }
    for (const row of rows.slice(0, 15)) {
      const badgeText = row.by ? roleLabel(row.by) : activityTypeLabel(row.type)
      const tone = row.type === 'decision' ? 'badge-in_review'
        : row.type === 'evidence' ? 'badge-done'
          : row.type === 'progress' ? 'badge-in_progress'
            : 'badge-stopped'
      body.appendChild(el('div', { className: 'activity-row rtp-activity' }, [
        el('span', { className: `rtp-dot activity-dot ${tone}`, 'aria-hidden': 'true' }),
        el('div', { className: 'activity-main' }, [
          el('div', { className: 'activity-text', textContent: `${row.ref ? `${row.ref}: ` : ''}${formatActivitySummary(row)}` }),
          el('div', { className: 'activity-at', textContent: String(row.at || '').slice(5, 16).replace('T', ' ') })
        ]),
        el('span', { className: 'badge', textContent: badgeText })
      ]))
    }
  }

  function currentCard() {
    const list = (state?.architectures ?? []).filter((c) => showArchivedArch || !c.archived)
    if (list.length === 0) return null
    return list.find((c) => c.id === selectedArchId) ?? list[0]
  }

  const DEFAULT_CANVAS_H = 320
  let canvasHeight = Number(localStorage.getItem('rsteam-ui:canvas-h')) || DEFAULT_CANVAS_H
  canvasHeight = Math.min(1000, Math.max(180, canvasHeight))
  let resizerDrag = null

  function applyCanvasHeight() {
    const wrap = $('canvasWrap')
    if (wrap) wrap.style.height = `${canvasHeight}px`
  }

  function fitCanvas() {
    const card = currentCard()
    if (!card) return
    const wrap = $('canvasWrap')
    const cw = Math.max(120, wrap.clientWidth)
    const ch = Math.max(120, wrap.clientHeight)
    const w = card.canvas?.width || 520
    const h = card.canvas?.height || 300
    const scale = Math.max(0.15, Math.min(1.25, Math.min((cw - 48) / w, (ch - 56) / h)))
    view = {
      scale,
      x: Math.round((cw - w * scale) / 2),
      y: Math.round((ch - h * scale) / 2 + 8)
    }
    applyCanvasTransform()
  }

  function resetCanvasZoom() {
    const card = currentCard()
    if (!card) return
    const wrap = $('canvasWrap')
    const cw = Math.max(120, wrap.clientWidth)
    const ch = Math.max(120, wrap.clientHeight)
    const w = card.canvas?.width || 520
    const h = card.canvas?.height || 300
    view = {
      scale: 1,
      x: Math.round((cw - w) / 2),
      y: Math.round((ch - h) / 2 + 6)
    }
    applyCanvasTransform()
  }

  function applyCanvasTransform() {
    const g = document.getElementById('archViewport')
    if (g) g.setAttribute('transform', `translate(${view.x}, ${view.y}) scale(${view.scale})`)
    $('zoomLabel').textContent = `${Math.round(view.scale * 100)}%`
  }

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
    return node
  }

  function estimateLabelWidth(text) {
    let w = 0
    for (const ch of String(text ?? '')) w += /[\u3400-\u9fff]/.test(ch) ? 10.5 : 5.8
    return Math.max(26, Math.ceil(w + 10))
  }

  function rectsOverlap(a, b, pad = 2) {
    return (
      a.x < b.x + b.w + pad &&
      a.x + a.w + pad > b.x &&
      a.y < b.y + b.h + pad &&
      a.y + a.h + pad > b.y
    )
  }

  function overlapArea(a, b, pad = 3) {
    const x1 = Math.max(a.x - pad, b.x)
    const y1 = Math.max(a.y - pad, b.y)
    const x2 = Math.min(a.x + a.w + pad, b.x + b.w)
    const y2 = Math.min(a.y + a.h + pad, b.y + b.h)
    return x2 > x1 && y2 > y1 ? (x2 - x1) * (y2 - y1) : 0
  }

  function placeEdgeLabel(cx, cy, lw, lh, nodes, placedLabels = []) {
    const obstacles = [...nodes, ...placedLabels]
    const rect = { x: Math.round(cx - lw / 2), y: Math.round(cy - lh / 2), w: lw, h: lh, leader: false }
    if (obstacles.every((o) => !rectsOverlap(rect, o, 3))) return rect

    const candidates = [rect]
    const nodeHits = nodes.filter((n) => rectsOverlap(rect, n, 3))
    if (nodeHits.length > 0) {
      const minTop = Math.min(...nodeHits.map((n) => n.y))
      const maxBottom = Math.max(...nodeHits.map((n) => n.y + n.h))
      candidates.push({ x: rect.x, y: Math.round(minTop - lh - 6), w: lw, h: lh, leader: true })
      candidates.push({ x: rect.x, y: Math.round(maxBottom + 6), w: lw, h: lh, leader: true })
    }
    for (const dy of [-20, 20, -38, 38, -56, 56, -74, 74]) {
      candidates.push({ x: rect.x, y: rect.y + dy, w: lw, h: lh, leader: true })
    }
    for (const dx of [-(lw * 0.65), lw * 0.65]) {
      for (const dy of [-20, 20, -40, 40]) {
        candidates.push({ x: Math.round(rect.x + dx), y: rect.y + dy, w: lw, h: lh, leader: true })
      }
    }

    let best = candidates[0]
    let bestArea = Infinity
    for (const cand of candidates) {
      if (obstacles.every((o) => !rectsOverlap(cand, o, 3))) return cand
      const area = obstacles.reduce((sum, o) => sum + overlapArea(cand, o, 3), 0)
      if (area < bestArea) {
        bestArea = area
        best = cand
      }
    }
    return best
  }

  function renderArchitecture(forceFit = false) {
    const chips = $('archChips')
    const svg = $('archSvg')
    const meta = $('archMeta')
    const notes = $('archNotes')
    chips.innerHTML = ''
    svg.innerHTML = ''
    meta.textContent = ''
    notes.innerHTML = ''

    const archPanel = $('archPanel')
    const archEmpty = $('archEmpty')
    const visible = (state.architectures ?? []).filter((c) => showArchivedArch || !c.archived)
    if (visible.length === 0) {
      archPanel.classList.add('is-empty')
      archEmpty.classList.remove('hidden')
      archEmpty.textContent = t('noArch')
      $('noteForm').classList.add('hidden')
      $('quoteBtn').classList.add('hidden')
      return
    }
    archPanel.classList.remove('is-empty')
    archEmpty.classList.add('hidden')

    const card = currentCard()
    const cardChanged = card.id !== lastRenderedArchId
    selectedArchId = card.id
    lastRenderedArchId = card.id

    const groups = new Map()
    for (const c of visible) {
      const g = c.group || '架构'
      if (!groups.has(g)) groups.set(g, [])
      groups.get(g).push(c)
    }
    const sortedGroups = [...groups.entries()].sort((a, b) =>
      a[0].localeCompare(b[0], undefined, { numeric: true, sensitivity: 'base' })
    )
    const canToggleChips = visible.length > 4
    if (!archChipsOpen && canToggleChips) {
      chips.appendChild(el('div', { className: 'arch-chips-summary' }, [
        el('div', { className: 'arch-chips-summary-left' }, [
          el('span', { className: 'badge', textContent: groupLabel(card.group || '架构') }),
          el('span', { className: 'chip active', textContent: card.title, title: `${card.title} v${card.version}` })
        ]),
        el('button', {
          className: 'btn btn-sm btn-ghost',
          type: 'button',
          'aria-expanded': 'false',
          textContent: `▸ ${t('archCatalogExpand', { count: visible.length })}`,
          onClick: () => {
            archChipsOpen = true
            localStorage.setItem('rsteam-ui:arch-chips-open', 'true')
            renderArchitecture(false)
          }
        })
      ]))
    } else {
      const chipsList = el('div', { className: 'arch-chips-list' })
      for (const [groupName, list] of sortedGroups) {
        const chipList = el('div', { className: 'chip-list' })
        for (const c of list) {
          chipList.appendChild(el('button', {
            className: `chip${c.id === card.id ? ' active' : ''}${c.archived ? ' archived' : ''}`,
            type: 'button',
            title: `${c.title} v${c.version}${c.description ? ` — ${c.description}` : ''}`,
            textContent: c.title,
            onClick: () => {
              selectedArchId = c.id
              selectedNodes.clear()
              renderArchitecture(true)
            }
          }))
        }
        const localizedGroup = groupLabel(groupName)
        chipsList.appendChild(el('div', { className: 'chip-group' }, [
          el('span', { className: 'chip-group-label', title: localizedGroup, textContent: localizedGroup }),
          chipList
        ]))
      }
      chips.appendChild(el('div', { className: 'arch-chips-bar' }, [
        chipsList,
        canToggleChips
          ? el('button', {
              className: 'btn btn-sm btn-ghost',
              type: 'button',
              'aria-expanded': 'true',
              textContent: `▾ ${t('archCatalogCollapse')}`,
              onClick: () => {
                archChipsOpen = false
                localStorage.setItem('rsteam-ui:arch-chips-open', 'false')
                renderArchitecture(false)
              }
            })
          : null
      ]))
    }

    const edgeColor = getComputedStyle(document.documentElement).getPropertyValue('--edge').trim() || '#64748b'
    const textColor = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#151b26'
    const surfaceColor = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim() || '#ffffff'
    const borderStrongColor = getComputedStyle(document.documentElement).getPropertyValue('--border-strong').trim() || '#c8d0df'

    const defs = svgEl('defs')
    const marker = svgEl('marker', {
      id: 'arrow',
      viewBox: '0 0 10 10',
      refX: 8,
      refY: 5,
      markerWidth: 6.5,
      markerHeight: 6.5,
      orient: 'auto-start-reverse'
    })
    marker.appendChild(svgEl('path', { d: 'M 0 1 L 9 5 L 0 9 z', fill: edgeColor }))
    defs.appendChild(marker)
    svg.appendChild(defs)

    const viewport = svgEl('g', { id: 'archViewport' })
    const byId = new Map((card.nodes ?? []).map((n) => [n.id, n]))

    const edgeLayer = svgEl('g', { class: 'edge-layer' })
    const labelLayer = svgEl('g', { class: 'label-layer' })
    const nodeLayer = svgEl('g', { class: 'node-layer' })
    const placedLabels = []

    for (const edge of card.edges ?? []) {
      const from = byId.get(edge.from)
      const to = byId.get(edge.to)
      if (!from || !to) continue
      const pts = Array.isArray(edge.points) && edge.points.length >= 2
        ? edge.points
        : [{ x: from.x + from.w / 2, y: from.y + from.h / 2 }, { x: to.x + to.w / 2, y: to.y + to.h / 2 }]
      let d = `M ${pts[0].x} ${pts[0].y}`
      for (let i = 1; i < pts.length; i += 1) {
        d += ` L ${pts[i].x} ${pts[i].y}`
      }
      edgeLayer.appendChild(svgEl('path', {
        d,
        fill: 'none',
        stroke: edgeColor,
        'stroke-width': 1.6,
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round',
        'marker-end': 'url(#arrow)'
      }))
      if (edge.label) {
        const mid = pts[Math.floor(pts.length / 2)]
        const lw = estimateLabelWidth(edge.label)
        const lh = 17
        const placed = placeEdgeLabel(mid.x, mid.y, lw, lh, card.nodes ?? [], placedLabels)
        placedLabels.push({ x: placed.x, y: placed.y, w: lw, h: lh })
        if (placed.leader) {
          edgeLayer.appendChild(svgEl('line', {
            x1: mid.x,
            y1: mid.y,
            x2: Math.round(placed.x + lw / 2),
            y2: Math.round(placed.y + lh / 2),
            stroke: borderStrongColor,
            'stroke-width': 1,
            'stroke-dasharray': '2 2'
          }))
        }
        labelLayer.appendChild(svgEl('rect', {
          x: placed.x,
          y: placed.y,
          width: lw,
          height: lh,
          rx: 4,
          fill: surfaceColor,
          stroke: borderStrongColor,
          'stroke-width': 1
        }))
        const lbl = svgEl('text', {
          x: Math.round(placed.x + lw / 2),
          y: Math.round(placed.y + 12),
          'text-anchor': 'middle',
          fill: textColor,
          'font-size': 10.5,
          'font-weight': 500
        })
        lbl.textContent = edge.label
        labelLayer.appendChild(lbl)
      }
    }

    for (const node of card.nodes ?? []) {
      const accent = NODE_ACCENTS[node.kind] ?? NODE_ACCENTS.module
      const isSel = selectedNodes.has(node.id)
      const g = svgEl('g', { transform: `translate(${node.x}, ${node.y})`, 'data-node-id': node.id })
      const fo = svgEl('foreignObject', { x: 0, y: 0, width: node.w, height: node.h })

      const box = document.createElementNS('http://www.w3.org/1999/xhtml', 'div')
      box.className = `arch-node-card${isSel ? ' selected' : ''}`
      box.style.setProperty('--node-color', accent)

      const badge = document.createElementNS('http://www.w3.org/1999/xhtml', 'div')
      badge.className = 'arch-node-badge'
      badge.textContent = nodeKindLabel(node.kind)
      box.appendChild(badge)

      const title = document.createElementNS('http://www.w3.org/1999/xhtml', 'div')
      title.className = 'arch-node-label'
      title.textContent = node.label
      box.appendChild(title)

      if (node.description) {
        const desc = document.createElementNS('http://www.w3.org/1999/xhtml', 'div')
        desc.className = 'arch-node-desc'
        desc.textContent = node.description
        box.appendChild(desc)
      }

      box.addEventListener('click', (e) => {
        e.stopPropagation()
        if (!e.shiftKey) selectedNodes.clear()
        if (selectedNodes.has(node.id)) selectedNodes.delete(node.id)
        else selectedNodes.add(node.id)
        renderArchitecture(false)
      })
      box.addEventListener('mouseenter', (e) => {
        if (dragging) return
        const tt = $('nodeTooltip')
        tt.innerHTML = ''
        tt.appendChild(el('div', { className: 'tt-id', textContent: `${nodeKindLabel(node.kind)} · ${node.id}` }))
        tt.appendChild(el('div', { className: 'tt-label', textContent: node.label }))
        if (node.description) tt.appendChild(el('div', { textContent: node.description }))
        tt.classList.remove('hidden')
        positionTooltip(e)
      })
      box.addEventListener('mousemove', (e) => {
        if (dragging) $('nodeTooltip').classList.add('hidden')
        else positionTooltip(e)
      })
      box.addEventListener('mouseleave', () => $('nodeTooltip').classList.add('hidden'))

      fo.appendChild(box)
      g.appendChild(fo)
      nodeLayer.appendChild(g)
    }

    viewport.appendChild(edgeLayer)
    viewport.appendChild(nodeLayer)
    viewport.appendChild(labelLayer)
    svg.appendChild(viewport)

    if (forceFit || cardChanged) fitCanvas()
    else applyCanvasTransform()

    $('archiveBtn').textContent = card.archived ? t('restore') : t('archive')
    $('arrangeBtn').textContent = t('arrange')
    $('quoteBtn').classList.toggle('hidden', selectedNodes.size === 0)
    $('quoteBtn').textContent = `${t('copyQuote')} (${selectedNodes.size})`
    meta.textContent = `${card.title} v${card.version}${card.description ? ` — ${card.description}` : ''}`
    $('archHint').textContent = t('archHint')

    const noteCount = (card.notes ?? []).length
    const notesBtn = $('toggleArchNotesBtn')
    notesBtn.setAttribute('aria-expanded', String(archNotesOpen))
    notesBtn.textContent = archNotesOpen
      ? `▾ ${t('archNotesHide')}`
      : (noteCount > 0 ? `▸ ${t('archNotesCount', { count: noteCount })}` : `▸ ${t('archNotesToggle')}`)
    $('archNotesDrawer').classList.toggle('hidden', !archNotesOpen)

    const nodeLabelById = new Map((card.nodes ?? []).map((n) => [n.id, n.label || n.id]))
    if (noteCount === 0) {
      notes.appendChild(el('div', { className: 'empty empty-compact', textContent: t('noArchNotes') }))
    }
    for (const note of card.notes ?? []) {
      const targetLabels = (note.targets ?? []).map((id) => nodeLabelById.get(id) || id)
      notes.appendChild(el('div', {
        className: 'note-item',
        textContent: `${targetLabels.length ? `[${targetLabels.join('、')}] ` : ''}${note.text}`
      }))
    }
    $('noteForm').classList.remove('hidden')
    $('noteInput').placeholder = t('notePlaceholder')
    $('noteSubmitBtn').textContent = t('addNote')
  }

  function positionTooltip(e) {
    const wrap = $('canvasWrap').getBoundingClientRect()
    const tt = $('nodeTooltip')
    const tw = tt.offsetWidth || 220
    const th = tt.offsetHeight || 72
    const left = Math.min(Math.max(8, wrap.width - tw - 8), Math.max(8, e.clientX - wrap.left + 12))
    const top = Math.min(Math.max(8, wrap.height - th - 8), Math.max(8, e.clientY - wrap.top + 12))
    tt.style.left = `${left}px`
    tt.style.top = `${top}px`
  }

  async function openPreview(deliverable) {
    previewFilePath = deliverable.path
    $('previewTitle').textContent = deliverable.label || deliverable.path
    $('previewOpenOsBtn').textContent = t('openOs')
    const body = $('previewBody')
    body.innerHTML = ''
    if (deliverable.native) {
      body.appendChild(el('div', { className: 'empty', textContent: t('nativeOnly') }))
    } else {
      const url = `/api/file?path=${encodeURIComponent(deliverable.path)}`
      if (/\.(png|jpe?g|gif|webp|svg)$/i.test(deliverable.path)) {
        body.appendChild(el('img', { src: url, alt: deliverable.label }))
      } else if (/\.pdf$/i.test(deliverable.path)) {
        body.appendChild(el('iframe', { src: url }))
      } else {
        const res = await fetch(url)
        const text = await res.text()
        body.appendChild(el('pre', { textContent: text }))
      }
    }
    $('previewModal').classList.remove('hidden')
  }

  function updateSelectLabels() {
    const dec = $('decisionModeSelect')
    for (const opt of dec.options) {
      if (opt.value === 'human') opt.textContent = t('decisionHuman')
      if (opt.value === 'advisor') opt.textContent = t('decisionAdvisor')
    }
    const app = $('approvalModeSelect')
    for (const opt of app.options) {
      if (opt.value === 'required') opt.textContent = t('approvalRequired')
      if (opt.value === 'auto') opt.textContent = t('approvalAuto')
    }
  }

  function render({ preserveScroll = true, autoFit = false } = {}) {
    if (!state) return
    const savedScroll = preserveScroll ? captureScrolls() : null

    $('objective').textContent = state.worklog?.objective || t('noObjective')
    $('rootPath').textContent = state.root
    $('refreshBtn').textContent = t('refresh')
    $('fitBtn').textContent = t('fit')
    $('zoomResetBtn').textContent = '⟲'
    $('zoomResetBtn').title = t('zoomReset')
    $('zoomResetBtn').setAttribute('aria-label', t('zoomReset'))
    $('langBtn').textContent = lang === 'zh' ? 'EN' : '中文'
    $('themeBtn').textContent = theme === 'dark' ? t('light') : t('dark')
    const dot = $('statusDot')
    dot.textContent = dot.classList.contains('offline') ? t('offline') : t('live')

    $('expTitle').textContent = t('experiments')
    $('litTitle').textContent = t('literature')
    $('activityTitle').textContent = t('activity')
    $('archTitle').textContent = t('architecture')
    $('decisionModeLabel').textContent = t('decisionMode')
    $('approvalModeLabel').textContent = t('approvalMode')
    $('archAutoLabel').textContent = t('autoArchive')
    const finishedItems = (state.cards ?? []).filter((c) => c.status === 'done' || c.status === 'canceled').length
    const finishedRuns = Math.max(0, (state.runsTotal ?? 0) - (state.openRunsTotal ?? 0))
    $('toggleDoneItems').textContent = showDoneItems ? t('hideDone') : t('doneCount', { count: finishedItems })
    $('toggleDoneItems').classList.toggle('hidden', finishedItems === 0)
    $('toggleDoneRuns').textContent = showDoneRuns ? t('hideDone') : t('doneCount', { count: finishedRuns })
    $('toggleDoneRuns').classList.toggle('hidden', finishedRuns === 0)
    $('toggleArchivedArch').textContent = showArchivedArch ? t('hideArchived') : t('showArchived')
    $('decisionModeSelect').title = t('decisionMode')
    $('approvalModeSelect').title = t('approvalMode')

    updateSelectLabels()
    $('decisionModeSelect').value = state.decisionMode || 'human'
    $('approvalModeSelect').value = state.experimentSettings?.approval || 'required'
    $('archAutoCheck').checked = Boolean(state.autoArchiveArchitectures)

    const pItems = state.pendingHuman?.items?.length ?? 0
    const pRuns = state.pendingHuman?.runs?.length ?? 0
    const openItemsCount = (state.cards ?? []).filter((c) => c.status !== 'done' && c.status !== 'canceled').length
    $('worklogTitle').textContent = t('worklog')
    $('zoomOutBtn').setAttribute('aria-label', t('zoomOut'))
    $('zoomOutBtn').title = t('zoomOut')
    $('zoomInBtn').setAttribute('aria-label', t('zoomIn'))
    $('zoomInBtn').title = t('zoomIn')
    $('canvasResizer').title = t('resizerTitle')
    const kpi = $('kpiStrip')
    kpi.innerHTML = ''
    kpi.appendChild(el('span', { className: 'kpi-pill' }, [el('strong', { textContent: String(openItemsCount) }), ` ${t('kpiItems')}`]))
    kpi.appendChild(el('span', { className: 'kpi-pill' }, [el('strong', { textContent: String(state.openRunsTotal ?? 0) }), ` ${t('kpiRuns')}`]))
    if (pItems + pRuns > 0) {
      kpi.appendChild(el('span', { className: 'kpi-pill warn' }, [el('strong', { textContent: String(pItems + pRuns) }), ` ${t('kpiPending')}`]))
    }

    const banner = $('pendingBanner')
    if (pItems + pRuns > 0) {
      $('pendingBannerText').textContent = t('pendingHuman', { items: pItems, runs: pRuns })
      const actions = $('pendingBannerActions')
      actions.innerHTML = ''
      if (pItems > 0) {
        actions.appendChild(el('button', {
          className: 'btn btn-sm',
          type: 'button',
          textContent: t('jumpWorklog'),
          onClick: () => {
            foldedPanels.worklog = false
            applyPanelFolds()
            $('worklogPanel').scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
        }))
      }
      if (pRuns > 0) {
        actions.appendChild(el('button', {
          className: 'btn btn-sm',
          type: 'button',
          textContent: t('jumpExp'),
          onClick: () => {
            foldedPanels.exp = false
            applyPanelFolds()
            $('expPanel').scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
        }))
      }
      banner.classList.remove('hidden')
    } else {
      banner.classList.add('hidden')
    }

    applyPanelFolds()
    renderWorklog()
    renderExperiments()
    renderLiterature()
    renderActivity()
    renderArchitecture(autoFit)

    if (savedScroll) restoreScrolls(savedScroll)
  }

  // Event wiring
  for (const btn of document.querySelectorAll('[data-toggle-panel]')) {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-toggle-panel')
      foldedPanels[key] = !foldedPanels[key]
      localStorage.setItem('rsteam-ui:folded', JSON.stringify(foldedPanels))
      applyPanelFolds()
      if (key === 'arch' && !foldedPanels.arch) fitCanvas()
    })
  }
  $('refreshBtn').addEventListener('click', () => fetchState(true))
  $('langBtn').addEventListener('click', () => { lang = lang === 'zh' ? 'en' : 'zh'; localStorage.setItem('rsteam-ui:lang', lang); render() })
  $('themeBtn').addEventListener('click', () => { theme = theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('rsteam-ui:theme', theme); applyTheme(); renderArchitecture(false) })
  $('toggleDoneItems').addEventListener('click', () => { showDoneItems = !showDoneItems; render() })
  $('toggleDoneRuns').addEventListener('click', () => { showDoneRuns = !showDoneRuns; render() })
  $('toggleArchivedArch').addEventListener('click', () => { showArchivedArch = !showArchivedArch; renderArchitecture(true) })
  $('decisionModeSelect').addEventListener('change', (e) => postAction({ op: 'decision-mode', mode: e.target.value }))
  $('approvalModeSelect').addEventListener('change', (e) => postAction({ op: 'approval-mode', mode: e.target.value }))
  $('archAutoCheck').addEventListener('change', (e) => postAction({ op: 'arch-auto', enabled: e.target.checked }))
  $('toggleArchNotesBtn').addEventListener('click', () => {
    archNotesOpen = !archNotesOpen
    localStorage.setItem('rsteam-ui:arch-notes-open', String(archNotesOpen))
    renderArchitecture(false)
  })
  $('arrangeBtn').addEventListener('click', () => { const c = currentCard(); if (c) postAction({ op: 'arch-arrange', id: c.id }) })
  $('archiveBtn').addEventListener('click', () => { const c = currentCard(); if (c) postAction({ op: 'arch-archive', id: c.id, archived: !c.archived }) })
  $('quoteBtn').addEventListener('click', () => {
    const c = currentCard()
    if (c && selectedNodes.size > 0) {
      const nodeLabelById = new Map((c.nodes ?? []).map((n) => [n.id, n.label || n.id]))
      const names = [...selectedNodes].map((id) => nodeLabelById.get(id) || id).join(', ')
      copyText(t('quoteArch', { id: c.id, version: c.version, nodes: names }))
    }
  })
  $('noteForm').addEventListener('submit', (e) => {
    e.preventDefault()
    const c = currentCard()
    const text = $('noteInput').value.trim()
    if (!c || !text) return
    $('noteInput').value = ''
    postAction({ op: 'arch-annotate', id: c.id, text, targets: [...selectedNodes] })
  })
  $('zoomInBtn').addEventListener('click', () => { view.scale = Math.min(3, view.scale * 1.2); applyCanvasTransform() })
  $('zoomOutBtn').addEventListener('click', () => { view.scale = Math.max(0.15, view.scale / 1.2); applyCanvasTransform() })
  $('zoomResetBtn').addEventListener('click', resetCanvasZoom)
  $('fitBtn').addEventListener('click', fitCanvas)
  $('previewCloseBtn').addEventListener('click', () => $('previewModal').classList.add('hidden'))
  $('previewOpenOsBtn').addEventListener('click', () => { if (previewFilePath) postAction({ op: 'open-file', path: previewFilePath }) })

  const resizer = $('canvasResizer')
  resizer.addEventListener('mousedown', (e) => {
    e.preventDefault()
    resizerDrag = { sy: e.clientY, startH: canvasHeight }
  })
  resizer.addEventListener('dblclick', () => {
    canvasHeight = DEFAULT_CANVAS_H
    localStorage.setItem('rsteam-ui:canvas-h', String(canvasHeight))
    applyCanvasHeight()
    fitCanvas()
  })

  const wrap = $('canvasWrap')
  wrap.addEventListener('mousedown', (e) => {
    if (e.target.closest('.arch-node-card')) return
    dragging = { sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }
    dragMoved = false
    $('nodeTooltip').classList.add('hidden')
  })
  window.addEventListener('mousemove', (e) => {
    if (resizerDrag) {
        canvasHeight = Math.min(1000, Math.max(180, resizerDrag.startH + (e.clientY - resizerDrag.sy)))
      applyCanvasHeight()
      return
    }
    if (!dragging) return
    const dx = e.clientX - dragging.sx
    const dy = e.clientY - dragging.sy
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragMoved = true
    view.x = dragging.vx + dx
    view.y = dragging.vy + dy
    applyCanvasTransform()
  })
  window.addEventListener('mouseup', () => {
    if (resizerDrag) {
      resizerDrag = null
      localStorage.setItem('rsteam-ui:canvas-h', String(canvasHeight))
      fitCanvas()
    }
    if (dragging && !dragMoved && selectedNodes.size > 0) {
      selectedNodes.clear()
      renderArchitecture(false)
    }
    dragging = null
  })
  let resizeTimer = null
  window.addEventListener('resize', () => {
    applyCanvasHeight()
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => fitCanvas(), 120)
  })
  wrap.addEventListener('dblclick', (e) => {
    if (!e.target.closest('.arch-node-card')) fitCanvas()
  })
  wrap.addEventListener('wheel', (e) => {
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.1 : 0.9
    view.scale = Math.min(3, Math.max(0.15, view.scale * factor))
    applyCanvasTransform()
  }, { passive: false })

  applyTheme()
  applyPanelFolds()
  applyCanvasHeight()
  fetchState(true)
  setInterval(() => fetchState(false), 5000)
})()
