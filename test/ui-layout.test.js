import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const html = fs.readFileSync(path.join(root, 'src', 'ui', 'public', 'index.html'), 'utf8')
const css = fs.readFileSync(path.join(root, 'src', 'ui', 'public', 'styles.css'), 'utf8')
const app = fs.readFileSync(path.join(root, 'src', 'ui', 'public', 'app.js'), 'utf8')

test('UI layout keeps the native section order and the bottom Literature + Activity pair', () => {
  const arch = html.indexOf('id="archPanel"')
  const workPair = html.indexOf('id="workPair"')
  const bottomPair = html.indexOf('id="bottomPair"')
  const mainEnd = html.indexOf('</main>')
  assert.ok(arch >= 0 && workPair > arch && bottomPair > workPair && mainEnd > bottomPair)

  const worklog = html.indexOf('id="worklogPanel"')
  const exp = html.indexOf('id="expPanel"')
  assert.ok(worklog > workPair && exp > worklog && exp < bottomPair)

  const literature = html.indexOf('id="litPanel"')
  const activity = html.indexOf('id="activityPanel"')
  assert.ok(literature > bottomPair && activity > literature && activity < mainEnd)

  assert.match(css, /\.rtp-duo\.is-pair\s*\{[^}]*grid-template-columns:\s*repeat\(2/)
  assert.match(app, /workPair\.classList\.toggle\('is-pair'[^)]*foldedPanels\.worklog[^)]*foldedPanels\.exp/)
  assert.match(app, /bottomPair\.classList\.toggle\('is-pair'[^)]*foldedPanels\.lit[^)]*foldedPanels\.activity/)
})

test('the four large cards keep a fixed height while expanded at every width', () => {
  for (const id of ['worklogPanel', 'expPanel', 'litPanel', 'activityPanel']) {
    assert.match(html, new RegExp(`<section class="panel rtp-section panel-(?:primary|secondary)" id="${id}"`), `${id} is missing its card class`)
  }
  assert.match(css, /\.panel\.panel-primary:not\(\.is-collapsed\),\s*\.panel\.panel-secondary:not\(\.is-collapsed\)\s*\{[^}]*display:\s*flex;\s*flex-direction:\s*column;\s*height:\s*520px;/, 'the four cards lost their fixed open height')
  assert.match(css, /\.panel\.panel-primary:not\(\.is-collapsed\) > \.panel-body,\s*\.panel\.panel-secondary:not\(\.is-collapsed\) > \.panel-body\s*\{[^}]*flex:\s*1 1 auto;\s*min-height:\s*0;\s*max-height:\s*none;\s*overflow-y:\s*auto;/, 'the open card body does not fill the fixed height')
  assert.match(css, /\.panel\.panel-primary:not\(\.is-collapsed\) > \.rtp-sechead,\s*\.panel\.panel-secondary:not\(\.is-collapsed\) > \.rtp-sechead\s*\{[^}]*flex:\s*0 0 auto;/, 'the card header must not shrink')
  assert.doesNotMatch(css, /\.rtp-duo\.is-pair > \.panel\s*\{[^}]*max-height:\s*520px/, 'the old max-height-only rule is still controlling the paired cards')
})

test('UI shell uses native-style section chrome and canvas toolbar placement', () => {
  assert.match(html, /class="[^"]*rtp-section[^"]*"[^>]*id="archPanel"|id="archPanel"[^>]*class="[^"]*rtp-section/)
  assert.match(html, /id="archToolbar"[^>]*class="[^"]*rtp-tools/)
  assert.match(html, /id="archHint"/)
  assert.match(css, /\.rtp-tools\s*\{[^}]*position:\s*absolute[^}]*top:\s*8px[^}]*right:\s*8px/s)
  assert.match(app, /const DEFAULT_CANVAS_H = 320/)
})

test('experiment scheduling details scroll together with the experiment runs', () => {
  assert.match(html, /id="expScroll"[^>]*>[\s\S]*id="pipelineSummary"[\s\S]*id="expBody"/)
  assert.match(html, /id="expBody" class="exp-body"/)
  assert.match(html, /id="expScroll" class="[^"]*panel-body[^"]*rtp-items/)
  assert.match(css, /\.exp-body\s*\{[^}]*display:\s*flex[^}]*flex-direction:\s*column/s)
  assert.match(app, /const ids = \[[^\]]*'expScroll'/)
})

test('work item rows keep status and @ on the title line, ellipsizing only collapsed text', () => {
  assert.match(css, /\.row-title-line\s*\{[^}]*flex-wrap:\s*nowrap/s)
  assert.match(css, /\.row-title\s*\{[^}]*white-space:\s*nowrap[^}]*overflow:\s*hidden[^}]*text-overflow:\s*ellipsis/s)
  assert.match(css, /\.row-sub\s*\{[^}]*white-space:\s*nowrap[^}]*overflow:\s*hidden[^}]*text-overflow:\s*ellipsis/s)
  assert.match(css, /\.row-card\.is-expanded \.row-title\s*\{[^}]*white-space:\s*normal/s)
  assert.match(css, /\.row-card\.is-expanded \.row-sub\s*\{[^}]*white-space:\s*normal/s)
  assert.match(css, /\.at-btn\s*\{[^}]*flex:\s*0 0 auto/s)
})

test('experiment readiness pills lead the expanded detail', () => {
  const experiments = app.indexOf('function renderExperiments()')
  assert.notEqual(experiments, -1, 'renderExperiments is missing from app.js')
  const start = app.indexOf("const detail = el('div', { className: 'row-detail' })", experiments)
  assert.notEqual(start, -1, 'the experiment expanded detail block is missing')
  const end = app.indexOf('card.appendChild(detail)', start)
  assert.notEqual(end, -1, 'cannot find where the experiment detail block ends')
  const block = app.slice(start, end)
  const pills = block.indexOf("const readyPills = el('div', { className: 'detail-pills' })")
  const firstField = block.indexOf('if (run.question)')
  const appended = block.indexOf('detail.appendChild(readyPills)')
  assert.ok(pills > 0 && firstField > pills, 'the readiness pill block is missing or after the first detail field')
  assert.ok(appended > pills && appended < firstField, 'readiness pills are appended below the question and other details')
  assert.equal(block.split('detail.appendChild(readyPills)').length - 1, 1, 'readiness pills are appended more than once')
  for (const key of ['readyCode', 'readyConfig', 'readyLauncher', 'readyReview']) {
    assert.match(block, new RegExp(`t\\('${key}'\\)`), `${key} is not rendered in the detail`)
  }
  assert.match(css, /\.row-detail > \.detail-pills:first-child\s*\{\s*margin-top:\s*0;\s*\}/, 'the leading pill row kept extra top spacing')
})
