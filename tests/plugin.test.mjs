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
        export const useEffect = () => {};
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
  expandTemplate,
  formatComboToKeys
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
