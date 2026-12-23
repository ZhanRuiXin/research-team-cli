(() => {
  const I18N = {
    zh: {
      refresh: '刷新',
      worklog: '工作项',
      experiments: '实验队列',
      literature: '文献列表',
      activity: '最近动态',
      architecture: '架构卡片',
      decisionMode: '阻塞决策',
      approvalMode: '实验审批',
      showDone: '显示已完成',
      hideDone: '隐藏已完成',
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
      copyQuote: '复制引用',
      addNote: '添加备注',
      notePlaceholder: '为当前卡片或选中节点添加备注…',
      openOs: '系统打开',
      openZotero: '在 Zotero 打开',
      pendingHuman: '有 {items} 个工作项、{runs} 个实验等待人工确认',
      jumpWorklog: '查看工作项',
      jumpExp: '查看实验',
      kpiItems: '活跃工作项',
      kpiRuns: '开放实验',
      kpiPending: '待审批',
      noItems: '暂无工作项',
      noRuns: '暂无实验记录',
      noLit: '暂无文献条目',
      noActivity: '暂无活动记录',
      noArch: '暂无架构卡片',
      noObjective: '尚未设置研究目标',
      returnReason: '退回原因：',
      cancelReason: '撤销原因（可选）：',
      copied: '已复制到剪贴板',
      updated: '已更新',
      errorPrefix: '操作失败：',
      nativeOnly: '此文件为二进制格式，请点击右上角「系统打开」。',
      checklist: '清单',
      evidence: '证据'
    },
    en: {
      refresh: 'Refresh',
      worklog: 'Worklog',
      experiments: 'Experiments',
      literature: 'Literature',
      activity: 'Activity',
      architecture: 'Architecture',
      decisionMode: 'Decision mode',
      approvalMode: 'Approval mode',
      showDone: 'Show finished',
      hideDone: 'Hide finished',
      showArchived: 'Show archived',
      hideArchived: 'Hide archived',
      autoArchive: 'Auto-archive',
      accept: 'Accept',
      sendBack: 'Send back',
      approve: 'Approve',
      reject: 'Reject',
      cancel: 'Cancel',
      arrange: 'Arrange',
      archive: 'Archive',
      restore: 'Restore',
      copyQuote: 'Copy quote',
      addNote: 'Add note',
      notePlaceholder: 'Add a note to this card or selected nodes…',
      openOs: 'Open in OS',
      openZotero: 'Open in Zotero',
      pendingHuman: '{items} gated item(s) and {runs} run(s) await human action',
      jumpWorklog: 'Go to worklog',
      jumpExp: 'Go to runs',
      kpiItems: 'Active items',
      kpiRuns: 'Open runs',
      kpiPending: 'Pending',
      noItems: 'No work items yet',
      noRuns: 'No experiment runs yet',
      noLit: 'No reading-list entries yet',
      noActivity: 'No recent activity',
      noArch: 'No architecture cards yet',
      noObjective: 'No objective set yet',
      returnReason: 'Reason for returning:',
      cancelReason: 'Cancel reason (optional):',
      copied: 'Copied to clipboard',
      updated: 'Updated',
      errorPrefix: 'Action failed: ',
      nativeOnly: 'Binary format — click "Open in OS" above.',
      checklist: 'Checklist',
      evidence: 'Evidence'
    }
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
  let selectedArchId = ''
  const expandedItems = new Set()
  const expandedRuns = new Set()
  const openLitCats = new Set()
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

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', theme)
    $('themeBtn').textContent = theme === 'dark' ? 'Light' : 'Dark'
  }

  function applyPanelFolds() {
    for (const panel of document.querySelectorAll('[data-panel]')) {
      const key = panel.getAttribute('data-panel')
      const collapsed = foldedPanels[key] === true
      panel.classList.toggle('is-collapsed', collapsed)
      const btn = panel.querySelector('[data-toggle-panel]')
      if (btn) btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true')
    }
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
    const ids = ['worklogBody', 'expBody', 'litBody', 'activityBody', 'archChips', 'archNotes']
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
      showToast(t('updated'))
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
        dot.textContent = 'Live'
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
      dot.textContent = 'Offline'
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
    const totalMin = Math.floor(ms / 60000)
    if (totalMin < 1) return `${Math.floor(ms / 1000)}s`
    if (totalMin < 60) return `${totalMin}m`
    const h = Math.floor(totalMin / 60)
    const m = totalMin % 60
    return m ? `${h}h ${m}m` : `${h}h`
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
    const card = el('div', { className: `row-card${needsAttn ? ' needs-attention' : ''}` })
    const subParts = []
    if (item.checklistTotal > 0) subParts.push(`${t('checklist')} ${item.checklistDone}/${item.checklistTotal}`)
    if (item.evidenceCount > 0) subParts.push(`${t('evidence')} ${item.evidenceCount}`)
    if (steps.length > 0) subParts.push(`${steps.filter((s) => s.status === 'done' || s.status === 'canceled').length}/${steps.length} steps`)

    const head = el('div', {
      className: 'row-head',
      onClick: () => {
        if (expandedItems.has(item.id)) expandedItems.delete(item.id)
        else expandedItems.add(item.id)
        renderWorklog()
      }
    }, [
      el('div', { className: 'row-title-wrap' }, [
        el('div', { className: 'row-title-line' }, [
          el('span', { className: 'row-id', textContent: item.id }),
          el('span', { className: 'row-title', textContent: item.title })
        ]),
        subParts.length > 0 ? el('div', { className: 'row-sub', textContent: subParts.join(' · ') }) : null
      ]),
      el('div', { className: 'row-meta' }, [
        item.owner ? el('span', { className: 'badge', textContent: item.owner }) : null,
        el('span', { className: `badge badge-${item.status}`, textContent: item.status }),
        el('button', {
          className: 'btn btn-sm btn-ghost',
          type: 'button',
          textContent: '@',
          title: `Copy @item:${item.id}`,
          onClick: (e) => { e.stopPropagation(); copyText(`@item:${item.id}`) }
        })
      ])
    ])
    card.appendChild(head)

    if (expanded) {
      const detail = el('div', { className: 'row-detail' })
      if (item.next) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: 'Next: ' }), item.next]))
      if (item.blocked) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: 'Blocked: ' }), item.blocked]))
      if (item.summary) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: 'Summary: ' }), item.summary]))
      if (item.base || item.head) {
        detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: 'Range: ' }), `${item.base || '—'}..${item.head || 'HEAD'}`]))
      }
      if (item.evidenceCount > 0) {
        detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: `${t('evidence')} (${item.evidenceCount}): ` }), (item.evidence ?? []).slice(0, 6).join(' · ')]))
      }
      if (item.checklist?.length) {
        const list = el('div', { className: 'detail-kv' })
        list.appendChild(el('strong', { textContent: `${t('checklist')}: ` }))
        list.appendChild(document.createTextNode(item.checklist.map((c) => `${c.done ? '☑' : '☐'} ${c.text}`).join('  ')))
        detail.appendChild(list)
      }
      if (item.architectures?.length) {
        const archRow = el('div', { className: 'detail-actions' })
        for (const archId of item.architectures) {
          archRow.appendChild(el('button', {
            className: 'btn btn-sm',
            type: 'button',
            textContent: `arch:${archId}`,
            onClick: () => {
              selectedArchId = archId
              selectedNodes.clear()
              foldedPanels.arch = false
              applyPanelFolds()
              renderArchitecture()
              fitCanvas()
            }
          }))
        }
        detail.appendChild(archRow)
      }
      if (item.deliverables?.length) {
        const delRow = el('div', { className: 'detail-actions' })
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
      if (needsAttn) {
        detail.appendChild(el('div', { className: 'detail-actions' }, [
          el('button', {
            className: 'btn btn-sm btn-ok',
            type: 'button',
            textContent: t('accept'),
            onClick: () => postAction({ op: 'item-decide', itemId: item.id, decision: 'accept' })
          }),
          el('button', {
            className: 'btn btn-sm btn-danger',
            type: 'button',
            textContent: t('sendBack'),
            onClick: () => {
              const reason = prompt(t('returnReason'), '')
              if (reason !== null) postAction({ op: 'item-decide', itemId: item.id, decision: 'return', reason })
            }
          })
        ]))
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
    strip.appendChild(el('span', { className: 'pipeline-chip', textContent: `trained: ${p.trained} · scored: ${p.scored}` }))
    for (const r of p.resources ?? []) {
      strip.appendChild(el('span', {
        className: 'pipeline-chip',
        textContent: `${r.resource}: ${r.running} run · ready ${r.ready}/${r.target}${r.dispatch ? ` · next ${r.dispatch}` : ''}`
      }))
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
      const card = el('div', { className: `row-card${needsAttn ? ' needs-attention' : ''}` })
      const dur = formatDuration(run.elapsedMs)
      const subParts = []
      if (dur) subParts.push(dur)
      if (run.seeds) subParts.push(`seeds: ${run.seeds}`)
      if (run.budget) subParts.push(`budget: ${run.budget}`)

      card.appendChild(el('div', {
        className: 'row-head',
        onClick: () => {
          if (expandedRuns.has(run.name)) expandedRuns.delete(run.name)
          else expandedRuns.add(run.name)
          renderExperiments()
        }
      }, [
        el('div', { className: 'row-title-wrap' }, [
          el('div', { className: 'row-title-line' }, [
            el('span', { className: 'row-id', textContent: run.name }),
            el('span', { className: 'row-title', textContent: run.question || run.resource || run.name })
          ]),
          subParts.length > 0 ? el('div', { className: 'row-sub', textContent: subParts.join(' · ') }) : null
        ]),
        el('div', { className: 'row-meta' }, [
          run.resource ? el('span', { className: 'badge', textContent: run.resource }) : null,
          el('span', { className: `badge badge-${run.state}`, textContent: run.state }),
          el('button', {
            className: 'btn btn-sm btn-ghost',
            type: 'button',
            textContent: '@',
            title: `Copy @run:${run.name}`,
            onClick: (e) => { e.stopPropagation(); copyText(`@run:${run.name}`) }
          })
        ])
      ]))
      if (expanded) {
        const detail = el('div', { className: 'row-detail' })
        if (run.hypothesis) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: 'Hypothesis: ' }), run.hypothesis]))
        if (run.decisionRule) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: 'Rule: ' }), run.decisionRule]))
        if (run.budget) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: 'Budget: ' }), `${run.budget} (${run.budgetSource})`]))
        if (run.blocker) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: 'Blocker: ' }), run.blocker]))
        if (run.reason) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: 'Reason: ' }), run.reason]))
        const readyPills = el('div', { className: 'detail-pills' })
        for (const [label, ok] of [['code', run.codeReady], ['config', run.configReady], ['launcher', run.launcherReady], ['review', run.reviewReady]]) {
          readyPills.appendChild(el('span', { className: `badge${ok ? ' badge-ready-ok' : ''}`, textContent: `${ok ? '✓' : '○'} ${label}` }))
        }
        detail.appendChild(readyPills)

        const actions = el('div', { className: 'detail-actions' })
        if (run.state === 'awaiting_approval') {
          actions.appendChild(el('button', {
            className: 'btn btn-sm btn-ok',
            type: 'button',
            textContent: t('approve'),
            onClick: () => postAction({ op: 'exp-approve', runId: run.name, decision: 'approved' })
          }))
          actions.appendChild(el('button', {
            className: 'btn btn-sm btn-danger',
            type: 'button',
            textContent: t('reject'),
            onClick: () => postAction({ op: 'exp-approve', runId: run.name, decision: 'rejected' })
          }))
        }
        if (['planned', 'awaiting_approval', 'approved'].includes(run.state)) {
          actions.appendChild(el('button', {
            className: 'btn btn-sm',
            type: 'button',
            textContent: t('cancel'),
            onClick: () => {
              const reason = prompt(t('cancelReason'), '')
              if (reason !== null) postAction({ op: 'exp-cancel', runId: run.name, reason })
            }
          }))
        }
        if (actions.childNodes.length > 0) detail.appendChild(actions)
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
        el('span', { textContent: `${isOpen ? '▾' : '▸'} ${cat.label}` }),
        el('span', { className: 'badge', textContent: String(cat.entries.length) })
      ]))
      if (isOpen) {
        const list = el('div', { className: 'lit-entries' })
        for (const entry of cat.entries) {
          list.appendChild(el('div', { className: 'lit-entry' }, [
            el('div', { className: 'lit-title', textContent: `${entry.title}${entry.year ? ` (${entry.year})` : ''}` }),
            el('div', { className: 'detail-actions' }, [
              el('button', { className: 'btn btn-sm btn-ghost', type: 'button', textContent: `\\cite{${entry.key}}`, onClick: () => copyText(`\\cite{${entry.key}}`) }),
              el('button', { className: 'btn btn-sm btn-ghost', type: 'button', textContent: t('openZotero'), onClick: () => postAction({ op: 'open-zotero', id: entry.key }) })
            ]),
            entry.note ? el('div', { className: 'lit-note', textContent: entry.note }) : null
          ]))
        }
        box.appendChild(list)
      }
      body.appendChild(box)
    }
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
      body.appendChild(el('div', { className: 'activity-row' }, [
        el('span', { className: 'activity-at', textContent: String(row.at || '').slice(5, 16).replace('T', ' ') }),
        el('span', { className: 'badge', textContent: row.by || row.type }),
        el('span', { className: 'activity-text', textContent: `${row.ref ? `${row.ref}: ` : ''}${row.summary}` })
      ]))
    }
  }

  function currentCard() {
    const list = (state?.architectures ?? []).filter((c) => showArchivedArch || !c.archived)
    if (list.length === 0) return null
    return list.find((c) => c.id === selectedArchId) ?? list[0]
  }

  function fitCanvas() {
    const card = currentCard()
    if (!card) return
    const wrap = $('canvasWrap')
    const cw = Math.max(120, wrap.clientWidth)
    const ch = Math.max(120, wrap.clientHeight)
    const w = card.canvas?.width || 520
    const h = card.canvas?.height || 300
    const scale = Math.max(0.25, Math.min(1.35, Math.min((cw - 32) / w, (ch - 56) / h)))
    view = {
      scale,
      x: Math.round((cw - w * scale) / 2),
      y: Math.round((ch - h * scale) / 2 + 8)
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

  function placeEdgeLabel(cx, cy, lw, lh, nodes) {
    const rect = { x: Math.round(cx - lw / 2), y: Math.round(cy - lh / 2), w: lw, h: lh }
    const hits = nodes.filter((n) => rectsOverlap(rect, n, 3))
    if (hits.length === 0) return { x: rect.x, y: rect.y, leader: false }
    // Try placing cleanly above the colliding boxes
    const minTop = Math.min(...hits.map((n) => n.y))
    const above = { x: rect.x, y: Math.round(minTop - lh - 6), w: lw, h: lh }
    if (!nodes.some((n) => rectsOverlap(above, n, 2))) {
      return { x: above.x, y: above.y, leader: true }
    }
    // Fallback: cleanly below the colliding boxes
    const maxBottom = Math.max(...hits.map((n) => n.y + n.h))
    return { x: rect.x, y: Math.round(maxBottom + 6), w: lw, h: lh, leader: true }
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

    const visible = (state.architectures ?? []).filter((c) => showArchivedArch || !c.archived)
    if (visible.length === 0) {
      $('noteForm').classList.add('hidden')
      $('quoteBtn').classList.add('hidden')
      meta.textContent = t('noArch')
      return
    }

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
    for (const [groupName, list] of groups) {
      const chipList = el('div', { className: 'chip-list' })
      for (const c of list) {
        chipList.appendChild(el('button', {
          className: `chip${c.id === card.id ? ' active' : ''}${c.archived ? ' archived' : ''}`,
          type: 'button',
          title: c.description || c.title,
          textContent: `${c.title} v${c.version}`,
          onClick: () => {
            selectedArchId = c.id
            selectedNodes.clear()
            renderArchitecture(true)
          }
        }))
      }
      chips.appendChild(el('div', { className: 'chip-group' }, [
        el('span', { className: 'chip-group-label', title: groupName, textContent: groupName }),
        chipList
      ]))
    }

    const edgeColor = getComputedStyle(document.documentElement).getPropertyValue('--edge').trim() || '#64748b'
    const surfaceColor = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim() || '#ffffff'
    const borderColor = getComputedStyle(document.documentElement).getPropertyValue('--border').trim() || '#dde2ec'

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
        const lh = 16
        const placed = placeEdgeLabel(mid.x, mid.y, lw, lh, card.nodes ?? [])
        if (placed.leader) {
          edgeLayer.appendChild(svgEl('line', {
            x1: mid.x,
            y1: mid.y,
            x2: Math.round(placed.x + lw / 2),
            y2: Math.round(placed.y + lh / 2),
            stroke: borderColor,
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
          stroke: borderColor,
          'stroke-width': 1
        }))
        const lbl = svgEl('text', {
          x: Math.round(placed.x + lw / 2),
          y: Math.round(placed.y + 11.5),
          'text-anchor': 'middle',
          fill: edgeColor,
          'font-size': 10,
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
      badge.textContent = node.kind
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
        tt.appendChild(el('div', { className: 'tt-id', textContent: `${node.kind} · ${node.id}` }))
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
    meta.textContent = `${card.id} · v${card.version}${card.description ? ` — ${card.description}` : ''}`

    for (const note of card.notes ?? []) {
      notes.appendChild(el('div', {
        className: 'note-item',
        textContent: `${note.targets?.length ? `[${note.targets.join(', ')}] ` : ''}${note.text}`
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
    $('previewTitle').textContent = deliverable.path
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

  function render({ preserveScroll = true, autoFit = false } = {}) {
    if (!state) return
    const savedScroll = preserveScroll ? captureScrolls() : null

    $('objective').textContent = state.worklog?.objective || t('noObjective')
    $('rootPath').textContent = state.root
    $('refreshBtn').textContent = t('refresh')
    $('langBtn').textContent = lang === 'zh' ? 'EN' : '中文'
    $('worklogTitle').textContent = `${t('worklog')} (${state.itemsTotal ?? 0})`
    $('expTitle').textContent = `${t('experiments')} (${state.openRunsTotal ?? 0}/${state.runsTotal ?? 0})`
    $('litTitle').textContent = `${t('literature')} (${state.literature?.count ?? 0})`
    $('activityTitle').textContent = t('activity')
    $('archTitle').textContent = t('architecture')
    $('decisionModeLabel').textContent = t('decisionMode')
    $('approvalModeLabel').textContent = t('approvalMode')
    $('archAutoLabel').textContent = t('autoArchive')
    $('toggleDoneItems').textContent = showDoneItems ? t('hideDone') : t('showDone')
    $('toggleDoneRuns').textContent = showDoneRuns ? t('hideDone') : t('showDone')
    $('toggleArchivedArch').textContent = showArchivedArch ? t('hideArchived') : t('showArchived')

    $('decisionModeSelect').value = state.decisionMode || 'human'
    $('approvalModeSelect').value = state.experimentSettings?.approval || 'required'
    $('archAutoCheck').checked = Boolean(state.autoArchiveArchitectures)

    const pItems = state.pendingHuman?.items?.length ?? 0
    const pRuns = state.pendingHuman?.runs?.length ?? 0
    const openItemsCount = (state.cards ?? []).filter((c) => c.status !== 'done' && c.status !== 'canceled').length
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
  $('arrangeBtn').addEventListener('click', () => { const c = currentCard(); if (c) postAction({ op: 'arch-arrange', id: c.id }) })
  $('archiveBtn').addEventListener('click', () => { const c = currentCard(); if (c) postAction({ op: 'arch-archive', id: c.id, archived: !c.archived }) })
  $('quoteBtn').addEventListener('click', () => {
    const c = currentCard()
    if (c && selectedNodes.size > 0) copyText(`@arch:${c.id}@v${c.version} nodes:[${[...selectedNodes].join(',')}]`)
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
  $('zoomOutBtn').addEventListener('click', () => { view.scale = Math.max(0.2, view.scale / 1.2); applyCanvasTransform() })
  $('fitBtn').addEventListener('click', fitCanvas)
  $('previewCloseBtn').addEventListener('click', () => $('previewModal').classList.add('hidden'))
  $('previewOpenOsBtn').addEventListener('click', () => { if (previewFilePath) postAction({ op: 'open-file', path: previewFilePath }) })

  const wrap = $('canvasWrap')
  wrap.addEventListener('mousedown', (e) => {
    if (e.target.closest('.arch-node-card')) return
    dragging = { sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }
    dragMoved = false
    $('nodeTooltip').classList.add('hidden')
  })
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return
    const dx = e.clientX - dragging.sx
    const dy = e.clientY - dragging.sy
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragMoved = true
    view.x = dragging.vx + dx
    view.y = dragging.vy + dy
    applyCanvasTransform()
  })
  window.addEventListener('mouseup', () => {
    if (dragging && !dragMoved && selectedNodes.size > 0) {
      selectedNodes.clear()
      renderArchitecture(false)
    }
    dragging = null
  })
  wrap.addEventListener('dblclick', (e) => {
    if (!e.target.closest('.arch-node-card')) fitCanvas()
  })
  wrap.addEventListener('wheel', (e) => {
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.1 : 0.9
    view.scale = Math.min(3, Math.max(0.2, view.scale * factor))
    applyCanvasTransform()
  }, { passive: false })

  applyTheme()
  applyPanelFolds()
  fetchState(true)
  setInterval(() => fetchState(false), 5000)
})()
