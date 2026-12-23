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
      nativeOnly: '此文件为二进制格式，请点击右上角「系统打开」。'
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
      nativeOnly: 'Binary format — click "Open in OS" above.'
    }
  }

  const NODE_COLORS = {
    input: { border: '#0284c7', bg: 'rgba(2,132,199,0.08)', badge: '#0284c7' },
    data: { border: '#0d9488', bg: 'rgba(13,148,136,0.08)', badge: '#0d9488' },
    module: { border: '#2563eb', bg: 'rgba(37,99,235,0.06)', badge: '#2563eb' },
    output: { border: '#16a34a', bg: 'rgba(22,163,74,0.08)', badge: '#16a34a' },
    loss: { border: '#dc2626', bg: 'rgba(220,38,38,0.08)', badge: '#dc2626' },
    note: { border: '#d97706', bg: 'rgba(217,119,6,0.08)', badge: '#d97706' }
  }

  let state = null
  let lang = localStorage.getItem('rsteam-ui:lang') || 'zh'
  let theme = localStorage.getItem('rsteam-ui:theme') || 'light'
  let showDoneItems = false
  let showDoneRuns = false
  let showArchivedArch = false
  let selectedArchId = ''
  const expandedItems = new Set()
  const expandedRuns = new Set()
  const openLitCats = new Set()
  const selectedNodes = new Set()
  let view = { x: 0, y: 0, scale: 1 }
  let dragging = null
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

  function showToast(msg) {
    const el = $('toast')
    el.textContent = msg
    el.classList.remove('hidden')
    clearTimeout(showToast._timer)
    showToast._timer = setTimeout(() => el.classList.add('hidden'), 2400)
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text)
      showToast(t('copied'))
    } catch {
      prompt('Copy:', text)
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
        render()
      }
      showToast(t('updated'))
    } catch (error) {
      showToast(t('errorPrefix') + error.message)
    }
  }

  async function fetchState() {
    try {
      const res = await fetch('/api/state')
      const data = await res.json()
      if (res.ok && data.ok) {
        state = data
        render()
        $('statusDot').textContent = 'Live'
      }
    } catch {
      $('statusDot').textContent = 'Offline'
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
    const card = el('div', { className: 'row-card' })
    const head = el('div', {
      className: 'row-head',
      onClick: () => {
        if (expandedItems.has(item.id)) expandedItems.delete(item.id)
        else expandedItems.add(item.id)
        renderWorklog()
      }
    }, [
      el('div', { className: 'row-title-wrap' }, [
        el('span', { className: 'row-id', textContent: item.id }),
        el('span', { className: 'row-title', textContent: item.title })
      ]),
      el('div', { className: 'row-meta' }, [
        item.owner ? el('span', { className: 'badge', textContent: item.owner }) : null,
        el('span', { className: `badge badge-${item.status}`, textContent: item.status }),
        el('button', {
          className: 'btn btn-sm btn-ghost',
          type: 'button',
          textContent: '@',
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
      if (item.evidenceCount > 0) {
        detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: `Evidence (${item.evidenceCount}): ` }), (item.evidence ?? []).slice(0, 5).join(' | ')]))
      }
      if (item.architectures?.length) {
        const archRow = el('div', { className: 'detail-actions' })
        for (const archId of item.architectures) {
          archRow.appendChild(el('button', {
            className: 'btn btn-sm',
            type: 'button',
            textContent: `arch:${archId}`,
            onClick: () => { selectedArchId = archId; selectedNodes.clear(); renderArchitecture(); fitCanvas() }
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
      if (item.status === 'in_review' && item.kind === 'gated') {
        const actions = el('div', { className: 'detail-actions' }, [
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
        ])
        detail.appendChild(actions)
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
    strip.appendChild(el('span', { textContent: `trained: ${p.trained} · scored: ${p.scored}` }))
    for (const r of p.resources ?? []) {
      strip.appendChild(el('span', {
        textContent: `${r.resource}: ${r.running} running · ready ${r.ready}/${r.target}${r.dispatch ? ` · next ${r.dispatch}` : ''}`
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
      const card = el('div', { className: 'row-card' })
      card.appendChild(el('div', {
        className: 'row-head',
        onClick: () => {
          if (expandedRuns.has(run.name)) expandedRuns.delete(run.name)
          else expandedRuns.add(run.name)
          renderExperiments()
        }
      }, [
        el('div', { className: 'row-title-wrap' }, [
          el('span', { className: 'row-id', textContent: run.name }),
          el('span', { className: 'row-title', textContent: run.question || run.resource || '' })
        ]),
        el('div', { className: 'row-meta' }, [
          run.resource ? el('span', { className: 'badge', textContent: run.resource }) : null,
          el('span', { className: `badge badge-${run.state}`, textContent: run.state }),
          el('button', {
            className: 'btn btn-sm btn-ghost',
            type: 'button',
            textContent: '@',
            onClick: (e) => { e.stopPropagation(); copyText(`@run:${run.name}`) }
          })
        ])
      ]))
      if (expanded) {
        const detail = el('div', { className: 'row-detail' })
        if (run.hypothesis) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: 'Hypothesis: ' }), run.hypothesis]))
        if (run.decisionRule) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: 'Rule: ' }), run.decisionRule]))
        if (run.budget) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: 'Budget: ' }), `${run.budget} (${run.budgetSource})`]))
        if (run.reason) detail.appendChild(el('div', { className: 'detail-kv' }, [el('strong', { textContent: 'Reason: ' }), run.reason]))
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
            el('div', { textContent: `${entry.title}${entry.year ? ` (${entry.year})` : ''}` }),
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
        el('span', { textContent: `${row.ref ? `${row.ref}: ` : ''}${row.summary}` })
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
    const cw = Math.max(100, wrap.clientWidth)
    const ch = Math.max(100, wrap.clientHeight)
    const w = card.canvas?.width || 520
    const h = card.canvas?.height || 300
    const scale = Math.min(1.4, Math.min((cw - 24) / w, (ch - 24) / h))
    view = {
      scale: Math.max(0.25, scale),
      x: Math.round((cw - w * Math.max(0.25, scale)) / 2),
      y: Math.round((ch - h * Math.max(0.25, scale)) / 2)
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

  function renderArchitecture() {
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
    selectedArchId = card.id

    const groups = new Map()
    for (const c of visible) {
      const g = c.group || '架构'
      if (!groups.has(g)) groups.set(g, [])
      groups.get(g).push(c)
    }
    for (const [groupName, list] of groups) {
      const row = el('div', { className: 'chip-group' }, [
        el('span', { className: 'chip-group-label', textContent: groupName })
      ])
      for (const c of list) {
        row.appendChild(el('button', {
          className: `chip${c.id === card.id ? ' active' : ''}${c.archived ? ' archived' : ''}`,
          type: 'button',
          title: c.description || c.title,
          textContent: `${c.title} v${c.version}`,
          onClick: () => { selectedArchId = c.id; selectedNodes.clear(); renderArchitecture(); fitCanvas() }
        }))
      }
      chips.appendChild(row)
    }

    const defs = svgEl('defs')
    const marker = svgEl('marker', { id: 'arrow', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' })
    marker.appendChild(svgEl('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: '#64748b' }))
    defs.appendChild(marker)
    svg.appendChild(defs)

    const viewport = svgEl('g', { id: 'archViewport' })
    const byId = new Map((card.nodes ?? []).map((n) => [n.id, n]))

    for (const edge of card.edges ?? []) {
      const from = byId.get(edge.from)
      const to = byId.get(edge.to)
      if (!from || !to) continue
      const pts = Array.isArray(edge.points) && edge.points.length >= 2
        ? edge.points
        : [{ x: from.x + from.w / 2, y: from.y + from.h / 2 }, { x: to.x + to.w / 2, y: to.y + to.h / 2 }]
      const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
      viewport.appendChild(svgEl('path', { d, fill: 'none', stroke: '#64748b', 'stroke-width': 1.6, 'marker-end': 'url(#arrow)' }))
      if (edge.label) {
        const mid = pts[Math.floor(pts.length / 2)]
        const lbl = svgEl('text', { x: mid.x, y: mid.y - 5, 'text-anchor': 'middle', fill: '#64748b', 'font-size': 11 })
        lbl.textContent = edge.label
        viewport.appendChild(lbl)
      }
    }

    for (const node of card.nodes ?? []) {
      const colors = NODE_COLORS[node.kind] ?? NODE_COLORS.module
      const isSel = selectedNodes.has(node.id)
      const g = svgEl('g', { transform: `translate(${node.x}, ${node.y})`, style: 'cursor:pointer' })
      g.appendChild(svgEl('rect', {
        width: node.w,
        height: node.h,
        rx: 8,
        fill: colors.bg,
        stroke: isSel ? '#f59e0b' : colors.border,
        'stroke-width': isSel ? 2.6 : 1.5
      }))
      const badge = svgEl('text', { x: 10, y: 15, fill: colors.badge, 'font-size': 10, 'font-weight': 700 })
      badge.textContent = node.kind.toUpperCase()
      g.appendChild(badge)

      const title = svgEl('text', { x: 10, y: 33, fill: theme === 'dark' ? '#e6ebf5' : '#161b26', 'font-size': 13, 'font-weight': 600 })
      title.textContent = node.label.length > 26 ? `${node.label.slice(0, 25)}…` : node.label
      g.appendChild(title)

      if (node.description) {
        const desc = svgEl('text', { x: 10, y: 50, fill: theme === 'dark' ? '#93a0b8' : '#5c6577', 'font-size': 11 })
        desc.textContent = node.description.length > 30 ? `${node.description.slice(0, 29)}…` : node.description
        g.appendChild(desc)
      }

      g.addEventListener('click', (e) => {
        e.stopPropagation()
        if (!e.shiftKey) selectedNodes.clear()
        if (selectedNodes.has(node.id)) selectedNodes.delete(node.id)
        else selectedNodes.add(node.id)
        renderArchitecture()
        applyCanvasTransform()
      })
      g.addEventListener('mouseenter', (e) => {
        const tt = $('nodeTooltip')
        tt.innerHTML = ''
        tt.appendChild(el('div', { className: 'tt-id', textContent: `${node.kind} · ${node.id}` }))
        tt.appendChild(el('div', { className: 'tt-label', textContent: node.label }))
        if (node.description) tt.appendChild(el('div', { textContent: node.description }))
        tt.classList.remove('hidden')
        positionTooltip(e)
      })
      g.addEventListener('mousemove', positionTooltip)
      g.addEventListener('mouseleave', () => $('nodeTooltip').classList.add('hidden'))

      viewport.appendChild(g)
    }

    svg.appendChild(viewport)
    applyCanvasTransform()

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
    tt.style.left = `${Math.min(wrap.width - 220, Math.max(8, e.clientX - wrap.left + 12))}px`
    tt.style.top = `${Math.min(wrap.height - 90, Math.max(8, e.clientY - wrap.top + 12))}px`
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

  function render() {
    if (!state) return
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
    const banner = $('pendingBanner')
    if (pItems + pRuns > 0) {
      banner.textContent = t('pendingHuman', { items: pItems, runs: pRuns })
      banner.classList.remove('hidden')
    } else {
      banner.classList.add('hidden')
    }

    renderWorklog()
    renderExperiments()
    renderLiterature()
    renderActivity()
    renderArchitecture()
  }

  // Event wiring
  $('refreshBtn').addEventListener('click', fetchState)
  $('langBtn').addEventListener('click', () => { lang = lang === 'zh' ? 'en' : 'zh'; localStorage.setItem('rsteam-ui:lang', lang); render() })
  $('themeBtn').addEventListener('click', () => { theme = theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('rsteam-ui:theme', theme); applyTheme(); renderArchitecture() })
  $('toggleDoneItems').addEventListener('click', () => { showDoneItems = !showDoneItems; render() })
  $('toggleDoneRuns').addEventListener('click', () => { showDoneRuns = !showDoneRuns; render() })
  $('toggleArchivedArch').addEventListener('click', () => { showArchivedArch = !showArchivedArch; renderArchitecture(); fitCanvas() })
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
    dragging = { sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }
  })
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return
    view.x = dragging.vx + (e.clientX - dragging.sx)
    view.y = dragging.vy + (e.clientY - dragging.sy)
    applyCanvasTransform()
  })
  window.addEventListener('mouseup', () => { dragging = null })
  wrap.addEventListener('wheel', (e) => {
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.1 : 0.9
    view.scale = Math.min(3, Math.max(0.2, view.scale * factor))
    applyCanvasTransform()
  }, { passive: false })

  applyTheme()
  fetchState().then(fitCanvas)
  setInterval(fetchState, 5000)
})()
