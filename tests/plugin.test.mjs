import assert from 'node:assert/strict'
import { register } from 'node:module'
import test from 'node:test'

// Mock `@hermes/plugin-sdk`, `react`, and `react/jsx-runtime` in-memory so we can
// directly import and test desktop/plugin.js with zero external dependencies.
const mockLoaderSource = `
export async function resolve(specifier, context, nextResolve) {
  if (specifier === '@hermes/plugin-sdk') return { shortCircuit: true, url: 'file:///mock-hermes-plugin-sdk.mjs' };
  if (specifier === 'react') return { shortCircuit: true, url: 'file:///mock-react.mjs' };
  if (specifier === 'react/jsx-runtime') return { shortCircuit: true, url: 'file:///mock-react-jsx-runtime.mjs' };
  return nextResolve(specifier, context);
}
export async function load(url, context, nextLoad) {
  if (url === 'file:///mock-hermes-plugin-sdk.mjs') {
    return {
      shortCircuit: true,
      format: 'module',
      source: \`
        export const COMPOSER_AREAS = { attachments: 'composer.attachments', top: 'composer.top', contextMenu: 'composer.contextMenu' };
        export const KEYBINDS_AREA = 'keybinds';
        export const PALETTE_AREA = 'palette';
        export const Badge = () => null;
        export const Button = () => null;
        export const Checkbox = () => null;
        export const Codicon = () => null;
        export const Dialog = () => null;
        export const DialogContent = () => null;
        export const DialogDescription = () => null;
        export const DialogTitle = () => null;
        export const EmptyState = () => null;
        export const Input = () => null;
        export const KbdGroup = () => null;
        export const Popover = () => null;
        export const PopoverContent = () => null;
        export const PopoverTrigger = () => null;
        export const SearchField = () => null;
        export const SegmentedControl = () => null;
        export const Streamdown = () => null;
        export const Switch = () => null;
        export const Textarea = () => null;
        export const isSubmitEnter = (e) => e.key === 'Enter' && !e.isComposing && !(e.nativeEvent?.isComposing) && e.keyCode !== 229 && e.nativeEvent?.keyCode !== 229;
        export const writeClipboardText = async () => {};
        export const useComposerSession = () => ({ sessionId: null, storedSessionId: null });
        export const usePluginI18n = () => (k) => k;
        export const useValue = (a) => a.get();
        let seq = 0;
        export const randomUuid = () => '00000000-0000-4000-8000-' + String(++seq).padStart(12, '0');
        export const atom = (init) => { let v = init; return { get: () => v, set: (n) => { v = n; } }; };
        export const host = { notify: () => {}, composer: null, state: {} };
      \`
    };
  }
  if (url === 'file:///mock-react.mjs') {
    return {
      shortCircuit: true,
      format: 'module',
      source: \`
        export const memo = (c) => c;
        export const useCallback = (fn) => fn;
        export const useEffect = () => {};
        export const useLayoutEffect = () => {};
        export const useMemo = (fn) => fn();
        export const useRef = (v) => ({ current: v });
        export const useState = (v) => [typeof v === 'function' ? v() : v, () => {}];
      \`
    };
  }
  if (url === 'file:///mock-react-jsx-runtime.mjs') {
    return {
      shortCircuit: true,
      format: 'module',
      source: \`
        export const jsx = (t, p) => ({ type: t, props: p });
        export const jsxs = (t, p) => ({ type: t, props: p });
      \`
    };
  }
  return nextLoad(url, context);
}
`

register('data:text/javascript,' + encodeURIComponent(mockLoaderSource))

const mod = await import('../desktop/plugin.js')
const {
  default: plugin,
  normalizeTags,
  addSnippet,
  updateSnippet,
  duplicateSnippet,
  recordSnippetUsage,
  mergeSnippets,
  removeSnippet,
  reorderSnippet,
  parseQuery,
  matchesFilter,
  scoreSnippetMatch,
  rankQuickSnippets,
  detectTemplateVars,
  detectNamedSlots,
  detectSlotSpecs,
  parseSlotToken,
  formatSlotToken,
  initialSlotValues,
  mergeSlotHistory,
  projectNameFromCwd,
  tokenizeTemplateForHighlight,
  extractSlotCandidateFromSelection,
  stepQuickActiveIndex,
  replaceSelectionWithSlot,
  BUILTIN_VAR_SPECS,
  analyzeImport,
  batchAddTag,
  expandTemplate,
  expandPreviewTemplate,
  visibleTagSlice,
  formatComboToKeys,
  computeQuickAnchorMetrics,
  isComposerHostVisible,
  isImeComposing
} = mod

test('normalizeTags trims, splits CN/EN commas, and dedupes case-insensitively', () => {
  assert.deepEqual(normalizeTags(' 写作，Review, review ,  , 审查 '), ['写作', 'Review', '审查'])
  assert.deepEqual(normalizeTags(['A', 'a', ' B ']), ['A', 'B'])
  assert.deepEqual(normalizeTags(null), [])
})

test('CRUD + duplicate + reorder + usage tracking', () => {
  let list = addSnippet([], { label: 'Code Review', description: 'Strict', text: 'Review this', tags: 'dev, review' }, 100)
  list = addSnippet(list, { label: 'Summary', description: 'Weekly', text: 'Summarize', tags: ['writing'] }, 200)
  assert.equal(list.length, 2)
  assert.equal(list[0].enabled, true)
  assert.equal(list[0].pinned, false)

  const updated = updateSnippet(list, list[0].id, { pinned: true, tags: 'dev, qa' }, 300)
  assert.equal(updated[0].pinned, true)
  assert.deepEqual(updated[0].tags, ['dev', 'qa'])
  assert.equal(updated[0].updatedAt, 300)

  const { list: duped, createdId } = duplicateSnippet(updated, updated[0].id, ' (副本)', 400)
  assert.equal(duped.length, 3)
  assert.equal(duped[1].id, createdId)
  assert.equal(duped[1].label, 'Code Review (副本)')
  assert.equal(duped[1].pinned, false)

  const reordered = reorderSnippet(duped, duped[2].id, duped[0].id)
  assert.equal(reordered[0].label, 'Summary')

  const used = recordSnippetUsage(reordered, reordered[0].id, 999)
  assert.equal(used[0].useCount, 1)
  assert.equal(used[0].lastUsedAt, 999)

  const removed = removeSnippet(used, used[0].id)
  assert.equal(removed.length, 2)
})

test('mergeSnippets merge vs overwrite, duplicate incoming ids, and preserving omitted flags', () => {
  const base = [
    { id: 'a', label: 'Old', description: '', text: 'old text', tags: ['t1'], enabled: false, pinned: true }
  ]

  const m1 = mergeSnippets(base, [
    { id: 'a', label: 'New', text: 'new text' },
    { id: 'b', label: 'Added', text: 'b text', tags: 'x,y' }
  ], { overwrite: false })
  assert.equal(m1.added, 1)
  assert.equal(m1.updated, 0)
  assert.equal(m1.list[0].label, 'Old')

  const m2 = mergeSnippets(base, [
    { id: 'a', label: 'New1', text: 't1' },
    { id: 'a', label: 'New2', text: 't2' }
  ], { overwrite: true })
  assert.equal(m2.added, 0)
  assert.equal(m2.updated, 1)
  assert.equal(m2.list[0].label, 'New2')
  // Omitted enabled/pinned in incoming must NOT clobber local state
  assert.equal(m2.list[0].enabled, false)
  assert.equal(m2.list[0].pinned, true)

  // Identical overwrite reports 0 updated
  const m3 = mergeSnippets(m2.list, [{ id: 'a', label: 'New2', text: 't2', tags: [] }], { overwrite: true })
  assert.equal(m3.updated, 0)
})

test('parseQuery, matchesFilter, and rankQuickSnippets (multi-term, #tag, relevance, pin)', () => {
  assert.deepEqual(parseQuery('  code  #Review  strict '), {
    tagTokens: ['review'],
    textTokens: ['code', 'strict']
  })

  const items = [
    { id: '1', label: 'General Helper', description: '', text: 'Can do code review well', tags: ['misc'], enabled: true, pinned: false },
    { id: '2', label: 'Code Review Strict', description: 'Deep audit', text: 'Audit', tags: ['review', 'dev'], enabled: true, pinned: false },
    { id: '3', label: 'Weekly Report', description: 'Work summary', text: 'Report', tags: ['writing'], enabled: true, pinned: true },
    { id: '4', label: 'Retired Review', description: '', text: 'Old', tags: ['review'], enabled: false, pinned: false }
  ]

  assert.equal(matchesFilter(items[1], 'code strict', null, 'all'), true)
  assert.equal(matchesFilter(items[1], '#rev strict', null, 'all'), true)
  assert.equal(matchesFilter(items[0], '#rev', null, 'all'), false)
  assert.equal(matchesFilter(items[3], '', null, 'enabled'), false)
  assert.equal(matchesFilter(items[3], '', null, 'disabled'), true)

  // Empty query in QuickPicker: pinned rises to top, disabled excluded
  const emptyRanked = rankQuickSnippets(items, '')
  assert.deepEqual(emptyRanked.map(x => x.id), ['3', '1', '2'])

  // Query "code review": label match ('2') beats body-only match ('1')
  const queryRanked = rankQuickSnippets(items, 'code review')
  assert.deepEqual(queryRanked.map(x => x.id), ['2', '1'])
  assert.ok(scoreSnippetMatch(items[1], 'code review') > scoreSnippetMatch(items[0], 'code review'))
})

test('template variables detect & expand cleanly', () => {
  const tpl = 'Date {{ date }} {{TIME}}\nWrap:\n{{draft}}\nClip:\n{{clipboard}}'
  assert.deepEqual(detectTemplateVars(tpl), ['date', 'time', 'draft', 'clipboard'])

  const res = expandTemplate(tpl, {
    draft: 'my voice note',
    clipboard: 'Error 500',
    now: new Date(2026, 11, 4, 9, 5)
  })
  assert.equal(res.replacesDraft, true)
  assert.equal(res.text, 'Date 2026-12-04 09:05\nWrap:\nmy voice note\nClip:\nError 500')

  const plain = expandTemplate('No vars here')
  assert.equal(plain.replacesDraft, false)
  assert.equal(plain.text, 'No vars here')
})

test('plugin register directly registers ctrl+s, wires palette action, and contextMenu filters empty selection', () => {
  const registered = []
  const storeData = new Map()
  let disposeCb = null

  const ctx = {
    storage: {
      get: (k, fb) => (storeData.has(k) ? storeData.get(k) : fb),
      set: (k, v) => storeData.set(k, v),
      remove: k => storeData.delete(k)
    },
    i18n: {
      register: () => () => {},
      t: k => k
    },
    register: entry => registered.push(entry),
    onDispose: fn => { disposeCb = fn }
  }

  plugin.register(ctx)

  const areas = new Set(registered.map(r => r.area))
  assert.ok(areas.has('composer.attachments'))
  assert.ok(areas.has('palette'))
  assert.ok(areas.has('keybinds'))
  assert.ok(areas.has('composer.contextMenu'))
  assert.ok(areas.has('composer.top'))

  // Directly registers default ['ctrl+s'] via native KEYBINDS_AREA
  const kb = registered.find(r => r.area === 'keybinds')
  assert.deepEqual(kb.data.defaults, ['ctrl+s'])

  // composer.top renders ONE shared host wrapper (not separate competing hosts)
  const topSlot = registered.find(r => r.area === 'composer.top')
  const hostTree = topSlot.render()
  assert.equal(typeof hostTree.type, 'function')
  assert.equal(hostTree.type.name, 'SnippetsComposerHost')

  // Palette entry links to action id so ⌘K displays the live shortcut
  const pal = registered.find(r => r.area === 'palette')
  assert.equal(pal.data.action, 'prompt-snippets.openManager')

  // Context menu only shows item when user has non-empty selection
  const cm = registered.find(r => r.area === 'composer.contextMenu')
  assert.deepEqual(cm.data.items({ selection: '   ' }), [])
  assert.equal(cm.data.items({ selection: 'hello prompt' }).length, 1)

  assert.equal(typeof disposeCb, 'function')
  disposeCb()
})

test('formatComboToKeys renders macOS and non-macOS keycaps cleanly', () => {
  assert.deepEqual(formatComboToKeys('ctrl+s', true), ['⌃', 'S'])
  assert.deepEqual(formatComboToKeys('ctrl+s', false), ['Ctrl', 'S'])
  assert.deepEqual(formatComboToKeys('mod+shift+k', true), ['⌘', '⇧', 'K'])
  assert.deepEqual(formatComboToKeys('mod+shift+k', false), ['Ctrl', 'Shift', 'K'])
  assert.deepEqual(formatComboToKeys('mod+ctrl+n', true), ['⌃', '⌘', 'N'])
  assert.deepEqual(formatComboToKeys('', true), [])
})

test('computeQuickAnchorMetrics aligns QuickPicker 1:1 with official `/` composer-root box', () => {
  // Case 1: Portal shell with 6px (0.375rem) top drag padding on composer-root
  const portalRoot = {
    clientLeft: 0,
    getBoundingClientRect: () => ({ left: 200, top: 600, width: 640, height: 152, bottom: 752 })
  }
  const portalFade = {
    clientLeft: 0,
    clientTop: 0,
    offsetWidth: 640,
    offsetHeight: 146,
    getBoundingClientRect: () => ({ left: 200, top: 606, width: 640, height: 146, bottom: 752 })
  }
  const portalAnchor = {
    offsetParent: portalFade,
    closest: sel => (sel === '[data-slot="composer-root"]' ? portalRoot : null)
  }
  const m1 = computeQuickAnchorMetrics(portalAnchor)
  assert.deepEqual(m1, { left: 8, top: -6, height: 152, edge: 8, gap: 4 })

  // Case 2: Classic shell with 1px composer-surface border + 32px ComposerCodingStatus
  const classicRoot = {
    clientLeft: 0,
    getBoundingClientRect: () => ({ left: 200, top: 600, width: 640, height: 180, bottom: 780 })
  }
  const classicFade = {
    clientLeft: 0,
    clientTop: 0,
    offsetWidth: 638,
    offsetHeight: 146,
    getBoundingClientRect: () => ({ left: 201, top: 633, width: 638, height: 146, bottom: 779 })
  }
  const classicAnchor = {
    offsetParent: classicFade,
    closest: sel => (sel === '[data-slot="composer-root"]' ? classicRoot : null)
  }
  const m2 = computeQuickAnchorMetrics(classicAnchor)
  assert.deepEqual(m2, { left: 7, top: -33, height: 180, edge: 8, gap: 4 })

  // Case 3: Scaled ancestor (transform: scale(1.25))
  const scaledRoot = {
    clientLeft: 0,
    getBoundingClientRect: () => ({ left: 250, top: 750, width: 800, height: 190, bottom: 940 })
  }
  const scaledFade = {
    clientLeft: 0,
    clientTop: 0,
    offsetWidth: 640,
    offsetHeight: 146,
    getBoundingClientRect: () => ({ left: 250, top: 757.5, width: 800, height: 182.5, bottom: 940 })
  }
  const scaledAnchor = {
    offsetParent: scaledFade,
    closest: sel => (sel === '[data-slot="composer-root"]' ? scaledRoot : null)
  }
  const m3 = computeQuickAnchorMetrics(scaledAnchor)
  assert.deepEqual(m3, { left: 8, top: -6, height: 152, edge: 8, gap: 4 })

  // Case 4: Graceful fallback when anchor is null
  assert.deepEqual(computeQuickAnchorMetrics(null), { left: 8, top: 0, height: 0, edge: 8, gap: 4 })
})

test('isImeComposing detects direct, nativeEvent, and keyCode 229 composition states', () => {
  assert.equal(isImeComposing({ key: 'ArrowDown', isComposing: false }), false)
  assert.equal(isImeComposing({ key: 'ArrowDown', isComposing: true }), true)
  assert.equal(isImeComposing({ key: 'Escape', nativeEvent: { isComposing: true } }), true)
  assert.equal(isImeComposing({ key: 'Process', keyCode: 229 }), true)
  assert.equal(isImeComposing({ key: 'Process', nativeEvent: { keyCode: 229 } }), true)
  assert.equal(isImeComposing(null), false)
})

test('isComposerHostVisible blocks keep-alive hidden panes, inert/modal-covered, zero-size, and detached hosts', () => {
  const makeHost = ({
    connected = true,
    hiddenAttr = false,
    rects = 1,
    rect = { left: 100, top: 500, right: 700, bottom: 650, width: 600, height: 150 }
  } = {}) => {
    const root = {
      closest: sel => (hiddenAttr && sel.includes('data-pane-hidden') ? {} : null),
      getClientRects: () => new Array(rects),
      getBoundingClientRect: () => rect
    }
    return {
      isConnected: connected,
      closest: sel => (sel === '[data-slot="composer-root"]' ? root : null)
    }
  }

  assert.equal(isComposerHostVisible(makeHost()), true)
  assert.equal(isComposerHostVisible(makeHost({ hiddenAttr: true })), false)
  assert.equal(isComposerHostVisible(makeHost({ connected: false })), false)
  assert.equal(isComposerHostVisible(makeHost({ rects: 0 })), false)
  assert.equal(isComposerHostVisible(makeHost({ rect: { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 } })), false)
  assert.equal(isComposerHostVisible(null), false)
})

test('v2.1.0 named slots and cwd variable', () => {
  const txt = '操作 {{操作}} 在 {{cwd}} 耗时 {{时间}}，日期 {{date}}，再次 {{操作}}'
  assert.deepEqual(detectTemplateVars(txt), ['cwd', 'date'])
  assert.deepEqual(detectNamedSlots(txt), ['操作', '时间'])
  const out = expandTemplate(txt, { cwd: '/repo', slots: { 操作: '构建', 时间: '12s' }, now: new Date(2026, 11, 7, 1, 30) })
  assert.equal(out.text, '操作 构建 在 /repo 耗时 12s，日期 2026-12-07，再次 构建')
  assert.equal(out.replacesDraft, false)
})

test('v2.1.0 analyzeImport, batchAddTag, and unused status filter', () => {
  let list = addSnippet([], { label: 'A', text: 'a', tags: ['t1'] }, 100)
  list = addSnippet(list, { label: 'B', text: 'b', tags: [] }, 200)
  list = [{ ...list[0], useCount: 3 }, list[1]]

  assert.equal(matchesFilter(list[0], '', null, 'unused'), false)
  assert.equal(matchesFilter(list[1], '', null, 'unused'), true)

  const tagged = batchAddTag(list, new Set([list[0].id, list[1].id]), '工程', 300)
  assert.deepEqual(tagged[0].tags, ['t1', '工程'])
  assert.deepEqual(tagged[1].tags, ['工程'])

  const incoming = JSON.stringify([
    { id: list[0].id, label: 'A2', text: 'a2' },
    { id: 'brand-new', label: 'C', text: 'c' }
  ])
  assert.deepEqual(analyzeImport(list, incoming), { valid: true, total: 2, added: 1, existing: 1 })
  assert.deepEqual(analyzeImport(list, '{bad json'), { valid: false, total: 0, added: 0, existing: 0 })
})

test('v2.3.0 exposes all 11 built-in variables including project/profile/model/weekday/session', () => {
  assert.deepEqual(
    BUILTIN_VAR_SPECS.map(s => s.key).sort(),
    ['clipboard', 'cwd', 'date', 'datetime', 'draft', 'model', 'profile', 'project', 'session', 'time', 'weekday']
  )
  assert.equal(projectNameFromCwd('/Users/you/Projects/prompt-snippets/'), 'prompt-snippets')
  assert.equal(projectNameFromCwd(''), '')

  const res = expandTemplate(
    'At {{datetime}} ({{weekday}}) in {{project}} [{{cwd}}] profile={{profile}} model={{model}} sid={{session}}',
    {
      cwd: '/Users/you/Projects/demo-app',
      profile: 'chengxuyuan',
      model: 'claude-sonnet',
      session: 'sess-42',
      now: new Date(2026, 11, 11, 8, 5), // 2026-12-11 is Friday
      locale: 'zh'
    }
  )
  assert.equal(
    res.text,
    'At 2026-12-11 08:05 (星期五) in demo-app [/Users/you/Projects/demo-app] profile=chengxuyuan model=claude-sonnet sid=sess-42'
  )
  assert.equal(res.replacesDraft, false)

  const enDay = expandTemplate('{{weekday}}', { now: new Date(2026, 11, 11, 8, 5), locale: 'en' })
  assert.equal(enDay.text, 'Friday')
})

test('v2.4.0 selection-to-slot strips wrapper brackets, preserves spaces, and rejects unsafe selections', () => {
  // Positive cases: angle brackets, Chinese brackets, square brackets, plain words
  assert.equal(extractSlotCandidateFromSelection('<任务名>'), '任务名')
  assert.equal(extractSlotCandidateFromSelection('【目标受众】'), '目标受众')
  assert.equal(extractSlotCandidateFromSelection('[file_path]'), 'file_path')
  assert.equal(extractSlotCandidateFromSelection('某产品名'), '某产品名')

  // Replace preserves surrounding spaces and computes exact caret position
  const src = '新建 ~/tmp/{{date}}-<任务名>/交接.md'
  const start = src.indexOf('<任务名>')
  const res = replaceSelectionWithSlot(src, start, start + '<任务名>'.length)
  assert.equal(res.name, '任务名')
  assert.equal(res.token, '{{任务名}}')
  assert.equal(res.nextText, '新建 ~/tmp/{{date}}-{{任务名}}/交接.md')
  assert.equal(res.caret, start + '{{任务名}}'.length)

  const spaced = replaceSelectionWithSlot('改写 <风格> 文本', 2, 8) // " <风格> "
  assert.equal(spaced.nextText, '改写 {{风格}} 文本')

  // Negative cases: empty, multiline, already {{...}}, built-in var name, >24 chars, modifier chars
  assert.equal(extractSlotCandidateFromSelection('   '), null)
  assert.equal(extractSlotCandidateFromSelection('第一行\n第二行'), null)
  assert.equal(extractSlotCandidateFromSelection('{{date}}'), null)
  assert.equal(extractSlotCandidateFromSelection('date'), null)
  assert.equal(extractSlotCandidateFromSelection('DRAFT'), null)
  assert.equal(extractSlotCandidateFromSelection('这是一段超过二十四个字的非常长的段落文字不能误转为槽位名'), null)
  assert.equal(extractSlotCandidateFromSelection('风格|简洁'), null)
  assert.equal(replaceSelectionWithSlot('hello', 3, 2), null)
})

test('v2.2.0 expandPreviewTemplate simulates slots and keeps built-in vars visible during slot fill', () => {
  const now = new Date(2026, 11, 11, 9, 30)

  // Static text
  const plain = expandPreviewTemplate('纯静态提示词', { now })
  assert.equal(plain.hasDynamic, false)
  assert.equal(plain.text, '纯静态提示词')

  // Named slots only (should still qualify for simulated expand)
  const slotsOnly = expandPreviewTemplate('重点检查 {{重点关注}} 与 {{输出格式}}', { slotPrefix: '待填', now })
  assert.equal(slotsOnly.hasDynamic, true)
  assert.deepEqual(slotsOnly.vars, [])
  assert.deepEqual(slotsOnly.slots, ['重点关注', '输出格式'])
  assert.equal(slotsOnly.text, '重点检查 [待填: 重点关注] 与 [待填: 输出格式]')

  // Mixed built-ins + partially filled slots (must NOT swallow {{draft}} or {{cwd}} to empty string!)
  const mixed = expandPreviewTemplate(
    '日期 {{date}} 目录 {{cwd}}\n草稿：{{draft}}\n剪贴板：{{clipboard}}\n聚焦：{{焦点}} / {{受众}}',
    {
      draftLabel: '[当前草稿]',
      clipLabel: '[剪贴板内容]',
      cwd: '/Users/demo/app',
      slotPrefix: '待填',
      slots: { 焦点: '性能瓶颈', 受众: '' },
      now
    }
  )
  assert.equal(mixed.hasDynamic, true)
  assert.equal(
    mixed.text,
    '日期 2026-12-11 目录 /Users/demo/app\n草稿：[当前草稿]\n剪贴板：[剪贴板内容]\n聚焦：性能瓶颈 / [待填: 受众]'
  )

  // Negative input guard
  assert.equal(expandPreviewTemplate(null).text, '')
  assert.equal(expandPreviewTemplate(null).hasDynamic, false)
})

test('v2.2.0 visibleTagSlice collapses cleanly without horizontal scroll and pins active overflow tag', () => {
  const tags = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10']
  assert.deepEqual(visibleTagSlice(tags.slice(0, 5), false, 8), { shown: ['t1', 't2', 't3', 't4', 't5'], hiddenCount: 0 })
  assert.deepEqual(visibleTagSlice(tags, false, 8), { shown: tags.slice(0, 8), hiddenCount: 2 })
  assert.deepEqual(visibleTagSlice(tags, true, 8), { shown: tags, hiddenCount: 0 })
  // Active tag beyond limit stays visible at the tail of collapsed slice
  const withActive = visibleTagSlice(tags, false, 8, 't10')
  assert.equal(withActive.shown.length, 8)
  assert.equal(withActive.shown[7], 't10')
  assert.equal(withActive.hiddenCount, 2)
})

test('v2.2.0 tokenizeTemplateForHighlight preserves exact text while classifying builtin, slot, and empty braces', () => {
  const src = '审查 {{ cwd }} 里的 {{目标文件}}，留空 {{ }}，时间 {{DATE}}！'
  const segs = tokenizeTemplateForHighlight(src)
  assert.equal(segs.map(s => s.raw).join(''), src)
  assert.deepEqual(
    segs.filter(s => s.kind !== 'text').map(s => [s.kind, s.raw]),
    [
      ['builtin', '{{ cwd }}'],
      ['slot', '{{目标文件}}'],
      ['invalid', '{{ }}'],
      ['builtin', '{{DATE}}']
    ]
  )
  assert.equal(tokenizeTemplateForHighlight('').length, 0)
  assert.deepEqual(tokenizeTemplateForHighlight('纯文本'), [{ kind: 'text', raw: '纯文本' }])
})

test('v2.3.0 enhanced slot specs: defaults, select options, multiline, optional, deduplication, and serializer', () => {
  const tpl = [
    '风格：{{风格|犀利|专业|通俗}}（再次保持 {{风格}}）',
    '格式：{{输出格式=Markdown表格}}',
    '日志：{{报错日志:text}}',
    '补充：{{补充说明?}}',
    '模型选择：{{model|GPT|Claude}}'
  ].join('\n')

  const specs = detectSlotSpecs(tpl)
  assert.deepEqual(specs.map(s => s.name), ['风格', '输出格式', '报错日志', '补充说明', 'model'])
  assert.deepEqual(specs[0], { name: '风格', kind: 'select', options: ['犀利', '专业', '通俗'], defaultValue: '犀利', optional: false })
  assert.deepEqual(specs[1], { name: '输出格式', kind: 'text', options: [], defaultValue: 'Markdown表格', optional: false })
  assert.deepEqual(specs[2], { name: '报错日志', kind: 'multiline', options: [], defaultValue: '', optional: false })
  assert.deepEqual(specs[3], { name: '补充说明', kind: 'text', options: [], defaultValue: '', optional: true })
  // Built-in name with explicit slot modifier is treated as a slot, NOT swallowed as built-in
  assert.equal(specs[4].kind, 'select')
  assert.deepEqual(specs[4].options, ['GPT', 'Claude'])

  // Initial values prefill defaults and first select option
  assert.deepEqual(initialSlotValues(specs), {
    风格: '犀利',
    输出格式: 'Markdown表格',
    报错日志: '',
    补充说明: '',
    model: 'GPT'
  })

  // Expansion replaces BOTH the full spec occurrence AND the short duplicate occurrence
  const out = expandTemplate(tpl, { slots: { 风格: '专业', 输出格式: '列表', 报错日志: 'TypeError', 补充说明: '', model: 'Claude' } })
  assert.equal(
    out.text,
    '风格：专业（再次保持 专业）\n格式：列表\n日志：TypeError\n补充：\n模型选择：Claude'
  )

  // Serializer round-trips cleanly
  assert.equal(formatSlotToken({ name: '语气', kind: 'select', options: ['犀利', '专业'] }), '{{语气|犀利|专业}}')
  assert.equal(formatSlotToken({ name: '备注', kind: 'multiline', optional: true }), '{{备注?:text}}')
  assert.equal(formatSlotToken({ name: '格式', kind: 'text', defaultValue: '表格' }), '{{格式=表格}}')
  assert.equal(parseSlotToken('date'), null)
  assert.equal(parseSlotToken('   '), null)
})

test('v2.4.0 BUILTIN_VAR_SPECS groups everyday variables before workspace/context variables', () => {
  const commonKeys = BUILTIN_VAR_SPECS.filter(s => s.group === 'common').map(s => s.key)
  const contextKeys = BUILTIN_VAR_SPECS.filter(s => s.group === 'context').map(s => s.key)
  assert.deepEqual(commonKeys, ['draft', 'clipboard', 'date', 'time', 'datetime', 'weekday'])
  assert.deepEqual(contextKeys, ['project', 'model', 'cwd', 'profile', 'session'])
})

test('v2.3.0 mergeSlotHistory keeps top-3 recent text values and skips select/multiline/long/default values', () => {
  const specs = [
    { name: '文件', kind: 'text', defaultValue: 'README.md' },
    { name: '风格', kind: 'select', options: ['犀利', '专业'], defaultValue: '犀利' },
    { name: '日志', kind: 'multiline', defaultValue: '' }
  ]
  let h = {}
  h = mergeSlotHistory(h, specs, { 文件: 'a.ts', 风格: '专业', 日志: 'stack trace' })
  assert.deepEqual(h, { 文件: ['a.ts'] })
  // Default value and overly long value are skipped
  h = mergeSlotHistory(h, specs, { 文件: 'README.md' })
  assert.deepEqual(h, { 文件: ['a.ts'] })
  h = mergeSlotHistory(h, specs, { 文件: 'x'.repeat(200) })
  assert.deepEqual(h, { 文件: ['a.ts'] })
  // Deduplicates and caps at 3
  h = mergeSlotHistory(h, specs, { 文件: 'b.ts' })
  h = mergeSlotHistory(h, specs, { 文件: 'c.ts' })
  h = mergeSlotHistory(h, specs, { 文件: 'd.ts' })
  assert.deepEqual(h.文件, ['d.ts', 'c.ts', 'b.ts'])
  h = mergeSlotHistory(h, specs, { 文件: 'b.ts' })
  assert.deepEqual(h.文件, ['b.ts', 'd.ts', 'c.ts'])
})

test('stepQuickActiveIndex clamps at top and bottom without wrapping around', () => {
  assert.equal(stepQuickActiveIndex(0, -1, 5), 0)
  assert.equal(stepQuickActiveIndex(0, 1, 5), 1)
  assert.equal(stepQuickActiveIndex(3, 1, 5), 4)
  assert.equal(stepQuickActiveIndex(4, 1, 5), 4)
  assert.equal(stepQuickActiveIndex(4, -1, 5), 3)
  assert.equal(stepQuickActiveIndex(0, 1, 1), 0)
  assert.equal(stepQuickActiveIndex(0, 1, 0), 0)
})
