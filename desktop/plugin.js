/**
 * Prompt Snippets v2.1.0 — custom composer prompt snippets for Hermes Desktop.
 * 100% SDK-only (@hermes/plugin-sdk + react), zero build step.
 */
import {
  Badge, Button, Checkbox, Codicon, COMPOSER_AREAS, Dialog, DialogContent,
  DialogDescription, DialogTitle, EmptyState, Input, isSubmitEnter, KbdGroup,
  KEYBINDS_AREA, PALETTE_AREA, Popover, PopoverContent, PopoverTrigger,
  randomUuid, SearchField, SegmentedControl, Streamdown, Switch, Textarea,
  atom, host, useComposerSession, usePluginI18n, useValue, writeClipboardText
} from '@hermes/plugin-sdk'
import { jsx, jsxs } from 'react/jsx-runtime'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

const STORAGE_KEY = 'snippets-v1'
const FILE_SYNC_KEY = 'file-sync-v1'
const FILE_SYNC_NAME = 'snippets.json'
const ID = 'prompt-snippets'
const ARM_DELETE_TIMEOUT_MS = 3500
const UNDO_TOAST_MS = 8000
const KEYBIND_OFFICIAL_KEY = 'hermes.desktop.keybinds'
const KEYBIND_ACTION_ID = 'prompt-snippets.openManager'
const DEFAULT_QUICK_KEYBINDS = ['ctrl+s']

function h(type, props, ...children) {
  const p = props ? { ...props } : {}
  const key = p.key
  if (key !== undefined) delete p.key
  if (children.length === 1) p.children = children[0]
  else if (children.length > 1) p.children = children
  return (children.length > 1 ? jsxs : jsx)(type, p, key)
}

// ── i18n locale bundles (en / zh / zh-hant) ───────────────────────────────
const LOCALES = {
  en: {
    menu: { label: 'My Snippets', saveSelection: 'Save as Snippet' },
    manage: {
      title: 'My Snippets', desc: 'Manage, search, and insert your reusable prompt snippets.',
      countTotal: 'total', countEnabled: 'enabled', shortcutLabel: 'Quick picker',
      shortcutUnbound: 'Unbound', shortcutTip: 'Click to customize shortcut in Settings → Keyboard Shortcuts',
      add: 'New Snippet', emptyTitle: 'No snippets yet',
      emptyDesc: 'Create your first reusable prompt snippet to insert anywhere.',
      noMatchTitle: 'No matching snippets', noMatchDesc: 'Try a different keyword, #tag, or status filter.',
      resetFilters: 'Reset filters', searchPh: 'Search name, #tag, or content…',
      statusAll: 'All', statusEnabled: 'Enabled', statusDisabled: 'Disabled', statusUnused: 'Unused',
      dragDisabledHint: 'Clear filters to drag-reorder',
      editTitle: 'Edit Snippet', addTitle: 'New Snippet', unsavedBadge: 'Unsaved',
      editWrite: 'Write', editPreview: 'Preview',
      formDesc: 'Name and content are required. Click a variable chip below to insert it.',
      fieldLabel: 'Name *', fieldLabelPh: 'e.g. Code review — strict mode',
      fieldDesc: 'Description (optional)', fieldDescPh: 'One line explaining when to use this snippet',
      fieldTags: 'Tags (optional)', fieldTagsPh: 'Type tag and press Enter…', existingTags: 'Existing:',
      fieldText: 'Prompt content *', fieldTextPh: 'Write the prompt text to insert into the composer…',
      varsLabel: 'Variables:', varDraftTip: 'Wraps current composer draft',
      varClipTip: 'Inserts clipboard text', varDateTip: 'Current date (YYYY-MM-DD)',
      varTimeTip: 'Current time (HH:mm)', varCwdTip: 'Current workspace path',
      convertBrackets: 'Convert 【】→{{}}', slotsLabel: 'Slots:',
      formHint: '⌘S / ⌘↵ to save · Esc to cancel',
      unsavedWarn: 'You have unsaved changes. Click again to discard.',
      discardChanges: 'Discard changes', cancel: 'Cancel', save: 'Save',
      placeholderTitle: 'Select a snippet', placeholderDesc: 'Choose a snippet on the left to preview, edit, or insert.',
      contentLabel: 'Prompt content', modeSource: 'Source', modePreview: 'Preview', simulateExpand: 'Simulate',
      dblClickEditHint: 'Double-click to edit',
      charsUnit: 'chars', linesUnit: 'lines', insert: 'Insert', sendNow: 'Send',
      edit: 'Edit', duplicate: 'Duplicate', copySuffix: ' (Copy)',
      del: 'Delete', confirmDel: 'Confirm delete', pin: 'Pin', unpin: 'Unpin',
      pinnedBadge: 'Pinned', on: 'Enabled', off: 'Disabled', toggleLabel: 'Enable or disable this snippet',
      import: 'Import', export: 'Export', copyJson: 'Copy JSON', downloadJson: 'Download .json', chooseFile: 'Choose .json file',
      importTitle: 'Import Snippets', importDesc: 'Paste an exported JSON array or load a .json backup file.',
      importPh: 'Paste an exported JSON array…', importMerge: 'Merge import', importOverwrite: 'Overwrite import',
      importModeMerge: 'Merge', importModeOverwrite: 'Overwrite',
      importModeMergeDesc: 'Keep local versions when ids already exist; only append new snippets.',
      importModeOverwriteDesc: 'Replace matching ids with imported content and append new snippets.',
      importSummaryValid: 'Parsed {total}: {added} new · {existing} existing',
      importSummaryInvalid: 'Invalid JSON array',
      importOverwriteDone: 'Overwrite imported', importUpdatedUnit: 'updated',
      importUpdatedNone: 'No content changes', copy: 'Copy', copied: 'Copied to clipboard',
      select: 'Batch', selectAll: 'All', unselectAll: 'None', cancelSelect: 'Done',
      selectedCount: 'selected', batchDelete: 'Delete', batchConfirmDel: 'Confirm',
      batchAddTag: '+ Tag', batchTagPh: 'Tag name…', batchTagApply: 'Apply',
      batchDeleted: 'snippets deleted', singleDeleted: 'Snippet deleted',
      enableSelected: 'Enable', disableSelected: 'Disable', undo: 'Undo', undone: 'Restored',
      syncOn: 'File sync on', syncOff: 'File sync', syncTip: 'Sync snippets.json in plugin data folder for backup & agent access'
    },
    quick: {
      filterPh: 'Filter by keyword or #tag…', manage: 'Manage', empty: 'No matching snippets',
      previewLabel: 'Preview', willWrapDraft: 'Wraps draft', slotFillHint: '↵ Insert · ⌘↵ Send · Esc Back',
      slotBack: 'Back', slotPh: 'Enter value…',
      hints: '↵ Insert · ⌘↵ Send · ⌥↵ Inline · ⇧↵ Copy · ⌘E Edit'
    },
    row: { dragHint: 'Drag to reorder' },
    notify: {
      insertFailed: 'Insert failed: composer unavailable', submitFailed: 'Send failed: composer unavailable',
      insertDisabled: 'Snippet is disabled — enable it first',
      corrupted: 'Snippet data corrupted — reset to empty', importBad: 'Import failed: not a valid snippets JSON array',
      importDone: 'Imported', importUnit: 'new snippets', importNone: 'Nothing new to import',
      exportDone: 'Exported JSON to clipboard', exportEmpty: 'No snippets to export',
      exportFailed: 'Clipboard copy failed', downloaded: 'Backup .json downloaded',
      duplicated: 'Snippet duplicated', clipboardUnavailable: 'Could not read clipboard for {{clipboard}} — inserted empty',
      syncEnabled: 'Local file sync enabled (snippets.json)', syncDisabled: 'Local file sync disabled',
      syncReloaded: 'Reloaded snippets from snippets.json', syncUnavailable: 'Local file sync unavailable in this build',
      batchTagged: 'Tag added to selected snippets'
    }
  },
  zh: {
    menu: { label: '我的片段', saveSelection: '存为提示词片段' },
    manage: {
      title: '我的片段', desc: '集中管理、检索和插入你的常用提示词片段。',
      countTotal: '共', countEnabled: '已启用', shortcutLabel: '快捷呼出',
      shortcutUnbound: '未绑定', shortcutTip: '点击前往 设置 → 键盘快捷键 自定义键位',
      add: '新增片段', emptyTitle: '还没有提示词片段',
      emptyDesc: '创建你的第一条可复用提示词，随时通过快捷键一键插入。',
      noMatchTitle: '没有匹配的片段', noMatchDesc: '试试更换关键词、#标签或状态筛选条件。',
      resetFilters: '重置筛选', searchPh: '搜索名称、#标签或正文…',
      statusAll: '全部', statusEnabled: '已启用', statusDisabled: '已停用', statusUnused: '未用过',
      dragDisabledHint: '筛选中，清除筛选后可拖拽排序',
      editTitle: '编辑片段', addTitle: '新增片段', unsavedBadge: '未保存',
      editWrite: '编写', editPreview: '预览',
      formDesc: '名称和正文必填。点击下方变量标签可直接插入动态占位符。',
      fieldLabel: '名称 *', fieldLabelPh: '如：代码审查 · 严格模式',
      fieldDesc: '描述（可选）', fieldDescPh: '一句话说明适用场景',
      fieldTags: '标签（可选）', fieldTagsPh: '输入标签后回车添加…', existingTags: '已有：',
      fieldText: '提示词正文 *', fieldTextPh: '编写插入到输入框的完整提示词…',
      varsLabel: '动态变量：', varDraftTip: '包裹输入框当前草稿',
      varClipTip: '自动填入剪贴板内容', varDateTip: '当前日期 (YYYY-MM-DD)',
      varTimeTip: '当前时间 (HH:mm)', varCwdTip: '当前工作区路径',
      convertBrackets: '【】转 {{槽位}}', slotsLabel: '填参槽位：',
      formHint: '⌘S / ⌘↵ 保存 · Esc 取消',
      unsavedWarn: '当前有未保存修改，再点一次放弃更改。',
      discardChanges: '放弃更改', cancel: '取消', save: '保存',
      placeholderTitle: '选择一个片段', placeholderDesc: '在左侧点选任意片段即可预览正文、编辑或插入输入框。',
      contentLabel: '提示词正文', modeSource: '源码', modePreview: '预览', simulateExpand: '模拟展开',
      dblClickEditHint: '双击正文进入编辑',
      charsUnit: '字', linesUnit: '行', insert: '插入输入框', sendNow: '直接发送',
      edit: '编辑', duplicate: '创建副本', copySuffix: ' (副本)',
      del: '删除', confirmDel: '确认删除', pin: '置顶', unpin: '取消置顶',
      pinnedBadge: '置顶', on: '已启用', off: '已停用', toggleLabel: '启用或停用该片段',
      import: '导入', export: '导出', copyJson: '复制 JSON', downloadJson: '下载 .json', chooseFile: '选择 .json 文件',
      importTitle: '导入片段', importDesc: '粘贴导出的 JSON 数组，或直接加载本地 .json 备份文件。',
      importPh: '粘贴导出的 JSON 数组…', importMerge: '合并导入', importOverwrite: '覆盖导入',
      importModeMerge: '合并', importModeOverwrite: '覆盖',
      importModeMergeDesc: '保留本地已有 ID 的改动，仅追加新片段。',
      importModeOverwriteDesc: '用导入内容替换相同 ID 的片段，并追加新片段。',
      importSummaryValid: '已解析 {total} 条：新增 {added} 条 · 已存在 {existing} 条',
      importSummaryInvalid: 'JSON 格式无效（需要数组）',
      importOverwriteDone: '已覆盖导入', importUpdatedUnit: '条已更新',
      importUpdatedNone: '内容一致，无改动', copy: '复制', copied: '已复制到剪贴板',
      select: '批量管理', selectAll: '全选', unselectAll: '取消全选', cancelSelect: '完成',
      selectedCount: '已选', batchDelete: '删除', batchConfirmDel: '确认删除',
      batchAddTag: '+ 标签', batchTagPh: '输入标签名…', batchTagApply: '应用',
      batchDeleted: '条片段已删除', singleDeleted: '片段已删除',
      enableSelected: '启用', disableSelected: '停用', undo: '撤销', undone: '已撤销恢复',
      syncOn: '本地同步中', syncOff: '本地同步', syncTip: '将片段同步至插件目录 snippets.json，方便备份与让 Hermes 直接维护'
    },
    quick: {
      filterPh: '输入关键词或 #标签 过滤…', manage: '管理', empty: '没有匹配的片段',
      previewLabel: '预览', willWrapDraft: '包裹当前草稿', slotFillHint: '↵ 插入 · ⌘↵ 直发 · Esc 返回',
      slotBack: '返回', slotPh: '请输入…',
      hints: '↵ 插入 · ⌘↵ 直发 · ⌥↵ 行内 · ⇧↵ 复制 · ⌘E 编辑'
    },
    row: { dragHint: '拖动排序' },
    notify: {
      insertFailed: '插入失败：输入框不可用', submitFailed: '发送失败：输入框不可用',
      insertDisabled: '该片段已停用，请先启用',
      corrupted: '片段数据损坏，已重置为空', importBad: '导入失败：不是有效的片段 JSON 数组',
      importDone: '已导入', importUnit: '条新片段', importNone: '没有可导入的新片段',
      exportDone: '已导出 JSON 到剪贴板', exportEmpty: '没有可导出的片段',
      exportFailed: '复制失败', downloaded: '已下载 .json 备份文件',
      duplicated: '已创建副本，可直接编辑', clipboardUnavailable: '无法读取剪贴板，{{clipboard}} 已按空文本插入',
      syncEnabled: '已开启本地文件同步（snippets.json）', syncDisabled: '已关闭本地文件同步',
      syncReloaded: '已从 snippets.json 同步最新片段', syncUnavailable: '当前桌面端版本不支持本地文件同步',
      batchTagged: '已为所选片段添加标签'
    }
  },
  'zh-hant': {
    menu: { label: '我的片段', saveSelection: '存為提示詞片段' },
    manage: {
      title: '我的片段', desc: '集中管理、檢索與插入你的常用提示詞片段。',
      countTotal: '共', countEnabled: '已啟用', shortcutLabel: '快捷呼出',
      shortcutUnbound: '未綁定', shortcutTip: '點擊前往 設定 → 鍵盤快速鍵 自訂鍵位',
      add: '新增片段', emptyTitle: '還沒有提示詞片段',
      emptyDesc: '建立你的第一條可重複使用提示詞，隨時透過快捷鍵一鍵插入。',
      noMatchTitle: '沒有符合的片段', noMatchDesc: '試試更換關鍵字、#標籤或狀態篩選條件。',
      resetFilters: '重設篩選', searchPh: '搜尋名稱、#標籤或正文…',
      statusAll: '全部', statusEnabled: '已啟用', statusDisabled: '已停用', statusUnused: '未用過',
      dragDisabledHint: '篩選中，清除篩選後可拖曳排序',
      editTitle: '編輯片段', addTitle: '新增片段', unsavedBadge: '未儲存',
      editWrite: '編寫', editPreview: '預覽',
      formDesc: '名稱與正文必填。點擊下方變數標籤可直接插入動態佔位符。',
      fieldLabel: '名稱 *', fieldLabelPh: '如：代碼審查 · 嚴格模式',
      fieldDesc: '描述（可選）', fieldDescPh: '一句話說明適用場景',
      fieldTags: '標籤（可選）', fieldTagsPh: '輸入標籤後按 Enter 加入…', existingTags: '已有：',
      fieldText: '提示詞正文 *', fieldTextPh: '編寫插入到輸入框的完整提示詞…',
      varsLabel: '動態變數：', varDraftTip: '包裹輸入框目前草稿',
      varClipTip: '自動填入剪貼簿內容', varDateTip: '目前日期 (YYYY-MM-DD)',
      varTimeTip: '目前時間 (HH:mm)', varCwdTip: '目前工作區路徑',
      convertBrackets: '【】轉 {{槽位}}', slotsLabel: '填參槽位：',
      formHint: '⌘S / ⌘↵ 儲存 · Esc 取消',
      unsavedWarn: '目前有未儲存修改，再點一次放棄變更。',
      discardChanges: '放棄變更', cancel: '取消', save: '儲存',
      placeholderTitle: '選擇一個片段', placeholderDesc: '在左側點選任意片段即可預覽正文、編輯或插入輸入框。',
      contentLabel: '提示詞正文', modeSource: '原始碼', modePreview: '預覽', simulateExpand: '模擬展開',
      dblClickEditHint: '雙擊正文進入編輯',
      charsUnit: '字', linesUnit: '行', insert: '插入輸入框', sendNow: '直接發送',
      edit: '編輯', duplicate: '建立副本', copySuffix: ' (副本)',
      del: '刪除', confirmDel: '確認刪除', pin: '置頂', unpin: '取消置頂',
      pinnedBadge: '置頂', on: '已啟用', off: '已停用', toggleLabel: '啟用或停用該片段',
      import: '匯入', export: '匯出', copyJson: '複製 JSON', downloadJson: '下載 .json', chooseFile: '選擇 .json 檔案',
      importTitle: '匯入片段', importDesc: '貼上匯出的 JSON 陣列，或直接載入本地 .json 備份檔。',
      importPh: '貼上匯出的 JSON 陣列…', importMerge: '合併匯入', importOverwrite: '覆蓋匯入',
      importModeMerge: '合併', importModeOverwrite: '覆蓋',
      importModeMergeDesc: '保留本地已有 ID 的改動，僅追加新片段。',
      importModeOverwriteDesc: '用匯入內容取代相同 ID 的片段，並追加新片段。',
      importSummaryValid: '已解析 {total} 條：新增 {added} 條 · 已存在 {existing} 條',
      importSummaryInvalid: 'JSON 格式無效（需要陣列）',
      importOverwriteDone: '已覆蓋匯入', importUpdatedUnit: '條已更新',
      importUpdatedNone: '內容一致，無改動', copy: '複製', copied: '已複製到剪貼簿',
      select: '批次管理', selectAll: '全選', unselectAll: '取消全選', cancelSelect: '完成',
      selectedCount: '已選', batchDelete: '刪除', batchConfirmDel: '確認刪除',
      batchAddTag: '+ 標籤', batchTagPh: '輸入標籤名…', batchTagApply: '套用',
      batchDeleted: '條片段已刪除', singleDeleted: '片段已刪除',
      enableSelected: '啟用', disableSelected: '停用', undo: '復原', undone: '已復原',
      syncOn: '本地同步中', syncOff: '本地同步', syncTip: '將片段同步至外掛目錄 snippets.json，方便備份與讓 Hermes 直接維護'
    },
    quick: {
      filterPh: '輸入關鍵字或 #標籤 過濾…', manage: '管理', empty: '沒有符合的片段',
      previewLabel: '預覽', willWrapDraft: '包裹目前草稿', slotFillHint: '↵ 插入 · ⌘↵ 直發 · Esc 返回',
      slotBack: '返回', slotPh: '請輸入…',
      hints: '↵ 插入 · ⌘↵ 直發 · ⌥↵ 行內 · ⇧↵ 複製 · ⌘E 編輯'
    },
    row: { dragHint: '拖曳排序' },
    notify: {
      insertFailed: '插入失敗：輸入框不可用', submitFailed: '發送失敗：輸入框不可用',
      insertDisabled: '該片段已停用，請先啟用',
      corrupted: '片段資料損壞，已重設為空', importBad: '匯入失敗：不是有效的片段 JSON 陣列',
      importDone: '已匯入', importUnit: '條新片段', importNone: '沒有可匯入的新片段',
      exportDone: '已匯出 JSON 到剪貼簿', exportEmpty: '沒有可匯出的片段',
      exportFailed: '複製失敗', downloaded: '已下載 .json 備份檔',
      duplicated: '已建立副本，可直接編輯', clipboardUnavailable: '無法讀取剪貼簿，{{clipboard}} 已按空文字插入',
      syncEnabled: '已開啟本地檔案同步（snippets.json）', syncDisabled: '已關閉本地檔案同步',
      syncReloaded: '已從 snippets.json 同步最新片段', syncUnavailable: '目前桌面端版本不支援本地檔案同步',
      batchTagged: '已為所選片段加入標籤'
    }
  }
}

// ── Data layer (pure, immutable, indexed for O(N) search & O(1) cache) ────
const SEARCH_INDEX = new WeakMap()
let lastQueryRaw = null
let lastQueryParsed = { tagTokens: [], textTokens: [] }

function makeSnippetId() {
  return typeof randomUuid === 'function' ? `s-${randomUuid()}` : `s-${Date.now()}-${Math.floor(Math.random() * 1e5)}`
}

function getSearchIndex(sn) {
  const cached = SEARCH_INDEX.get(sn)
  if (cached && cached.l === sn.label && cached.d === sn.description && cached.t === sn.text && cached.g === sn.tags) {
    return cached
  }
  const rawTags = sn.tags || []
  const tags = new Array(rawTags.length)
  for (let i = 0; i < rawTags.length; i++) tags[i] = rawTags[i].toLowerCase()
  const entry = {
    l: sn.label, d: sn.description, t: sn.text, g: sn.tags,
    label: (sn.label || '').toLowerCase(),
    desc: (sn.description || '').toLowerCase(),
    text: (sn.text || '').toLowerCase(),
    tags
  }
  SEARCH_INDEX.set(sn, entry)
  return entry
}

export function normalizeTags(input) {
  const arr = Array.isArray(input) ? input : typeof input === 'string' ? input.split(/[,，]/) : []
  const seen = new Set()
  const out = []
  for (let i = 0; i < arr.length; i++) {
    const tag = typeof arr[i] === 'string' ? arr[i].trim() : ''
    if (!tag) continue
    const key = tag.toLowerCase()
    if (!seen.has(key)) { seen.add(key); out.push(tag) }
  }
  return out
}

export function normalizeSnippet(sn) {
  const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
  return {
    id: typeof sn.id === 'string' && sn.id ? sn.id : makeSnippetId(),
    label: sn.label,
    description: typeof sn.description === 'string' ? sn.description : '',
    text: sn.text,
    tags: normalizeTags(sn.tags),
    enabled: sn.enabled !== false,
    pinned: Boolean(sn.pinned),
    useCount: num(sn.useCount),
    lastUsedAt: num(sn.lastUsedAt),
    createdAt: num(sn.createdAt),
    updatedAt: num(sn.updatedAt)
  }
}

export function addSnippet(list, { label, description = '', text, tags, enabled, pinned = false }, now = Date.now()) {
  return [...list, {
    id: makeSnippetId(), label, description, text, tags: normalizeTags(tags),
    enabled: enabled !== false, pinned: Boolean(pinned),
    useCount: 0, lastUsedAt: 0, createdAt: now, updatedAt: now
  }]
}

export function updateSnippet(list, id, patch, now = Date.now()) {
  const next = 'tags' in patch ? { ...patch, tags: normalizeTags(patch.tags), updatedAt: now } : { ...patch, updatedAt: now }
  return list.map(s => (s.id === id ? { ...s, ...next } : s))
}

export function duplicateSnippet(list, id, copySuffix = ' (Copy)', now = Date.now()) {
  const idx = list.findIndex(s => s.id === id)
  if (idx < 0) return { list, createdId: null }
  const src = list[idx]
  const clone = {
    ...src, id: makeSnippetId(), label: `${src.label}${copySuffix}`, tags: [...(src.tags || [])],
    enabled: true, pinned: false, useCount: 0, lastUsedAt: 0, createdAt: now, updatedAt: now
  }
  const next = [...list]
  next.splice(idx + 1, 0, clone)
  return { list: next, createdId: clone.id }
}

export function recordSnippetUsage(list, id, now = Date.now()) {
  return list.map(s => (s.id === id ? { ...s, useCount: (s.useCount || 0) + 1, lastUsedAt: now } : s))
}

function sameTags(a, b) {
  const la = a ? a.length : 0
  const lb = b ? b.length : 0
  if (la !== lb) return false
  for (let i = 0; i < la; i++) if (a[i] !== b[i]) return false
  return true
}

function sameBody(a, b) {
  return a.label === b.label && (a.description || '') === (b.description || '') && a.text === b.text &&
    sameTags(a.tags, b.tags) && (a.enabled !== false) === (b.enabled !== false) && Boolean(a.pinned) === Boolean(b.pinned)
}

export function mergeSnippets(list, incoming, { overwrite = false } = {}) {
  const out = [...list]
  const indexById = new Map(out.map((s, i) => [s.id, i]))
  const updatedIds = new Set()
  const addedIds = new Set()
  const now = Date.now()

  for (const sn of incoming) {
    if (!sn || typeof sn.label !== 'string' || typeof sn.text !== 'string') continue
    const incomingId = typeof sn.id === 'string' && sn.id ? sn.id : null
    if (incomingId && indexById.has(incomingId)) {
      if (!overwrite) continue
      const i = indexById.get(incomingId)
      const patch = { label: sn.label, description: typeof sn.description === 'string' ? sn.description : '', text: sn.text, tags: normalizeTags(sn.tags) }
      if ('enabled' in sn) patch.enabled = sn.enabled !== false
      if ('pinned' in sn) patch.pinned = Boolean(sn.pinned)
      const next = { ...out[i], ...patch, updatedAt: now }
      if (sameBody(out[i], next)) continue
      out[i] = next
      if (!addedIds.has(incomingId)) updatedIds.add(incomingId)
      continue
    }
    const rec = normalizeSnippet({ ...sn, id: incomingId || makeSnippetId(), createdAt: sn.createdAt || now, updatedAt: sn.updatedAt || now })
    indexById.set(rec.id, out.length)
    out.push(rec)
    addedIds.add(rec.id)
  }
  return { list: out, added: addedIds.size, updated: updatedIds.size }
}

export function removeSnippet(list, id) { return list.filter(s => s.id !== id) }

export function reorderSnippet(list, fromId, toId) {
  const from = list.findIndex(s => s.id === fromId)
  const to = list.findIndex(s => s.id === toId)
  if (from < 0 || to < 0 || from === to) return list
  const next = [...list]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

export function parseQuery(raw) {
  const s = typeof raw === 'string' ? raw : String(raw || '')
  if (s === lastQueryRaw) return lastQueryParsed
  const trimmed = s.trim()
  if (!trimmed) {
    lastQueryRaw = s
    lastQueryParsed = { tagTokens: [], textTokens: [] }
    return lastQueryParsed
  }
  const parts = trimmed.toLowerCase().split(/\s+/)
  const tagTokens = []
  const textTokens = []
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]
    if (part.charCodeAt(0) === 35 && part.length > 1) tagTokens.push(part.slice(1))
    else if (part) textTokens.push(part)
  }
  lastQueryRaw = s
  lastQueryParsed = { tagTokens, textTokens }
  return lastQueryParsed
}

function matchAndScoreIndexed(idx, tagTokens, textTokens) {
  const tLen = tagTokens.length
  const xLen = textTokens.length
  const tags = idx.tags
  const gLen = tags.length
  let score = 0

  for (let i = 0; i < tLen; i++) {
    const tk = tagTokens[i]
    let best = 0
    for (let j = 0; j < gLen; j++) {
      const tg = tags[j]
      if (tg === tk) { best = 45; break }
      if (best < 30 && tg.startsWith(tk)) best = 30
      else if (best < 18 && tg.includes(tk)) best = 18
    }
    if (best === 0) return -1
    score += best
  }

  for (let i = 0; i < xLen; i++) {
    const tk = textTokens[i]
    if (idx.label === tk) { score += 100; continue }
    if (idx.label.startsWith(tk)) { score += 60; continue }
    if (idx.label.includes(tk)) { score += 40; continue }
    let tagScore = 0
    for (let j = 0; j < gLen; j++) {
      const tg = tags[j]
      if (tg === tk) { tagScore = 35; break }
      if (tagScore < 22 && tg.includes(tk)) tagScore = 22
    }
    if (tagScore > 0) { score += tagScore; continue }
    if (idx.desc.includes(tk)) { score += 15; continue }
    if (idx.text.includes(tk)) { score += 5; continue }
    return -1
  }
  return score
}

export function matchesFilter(sn, rawQuery, tagFilter = null, statusFilter = 'all') {
  if (statusFilter === 'enabled' && sn.enabled === false) return false
  if (statusFilter === 'disabled' && sn.enabled !== false) return false
  if (statusFilter === 'unused' && (sn.useCount || 0) > 0) return false
  if (tagFilter && !(sn.tags && sn.tags.includes(tagFilter))) return false
  const { tagTokens, textTokens } = parseQuery(rawQuery)
  if (tagTokens.length === 0 && textTokens.length === 0) return true
  return matchAndScoreIndexed(getSearchIndex(sn), tagTokens, textTokens) >= 0
}

export function batchAddTag(list, ids, rawTag, now = Date.now()) {
  const tag = typeof rawTag === 'string' ? rawTag.trim() : ''
  if (!tag || !ids || ids.size === 0) return list
  return list.map(s => (ids.has(s.id) ? { ...s, tags: normalizeTags([...(s.tags || []), tag]), updatedAt: now } : s))
}

export function analyzeImport(list, rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) return null
  let parsed = null
  try { parsed = JSON.parse(rawText) } catch { return { valid: false, total: 0, added: 0, existing: 0 } }
  if (!Array.isArray(parsed)) return { valid: false, total: 0, added: 0, existing: 0 }
  const existingIds = new Set(list.map(s => s.id))
  const seen = new Set()
  let total = 0, added = 0, existing = 0
  for (const sn of parsed) {
    if (!sn || typeof sn.label !== 'string' || typeof sn.text !== 'string') continue
    total++
    const id = typeof sn.id === 'string' && sn.id ? sn.id : null
    if (id && existingIds.has(id)) {
      if (!seen.has(id)) { existing++; seen.add(id) }
    } else if (!id || !seen.has(id)) {
      added++
      if (id) seen.add(id)
    }
  }
  return { valid: true, total, added, existing }
}

export function scoreSnippetMatch(sn, rawQuery) {
  const { tagTokens, textTokens } = parseQuery(rawQuery)
  if (tagTokens.length === 0 && textTokens.length === 0) return 0
  const idx = getSearchIndex(sn)
  const tags = idx.tags
  let score = 0
  for (let i = 0; i < tagTokens.length; i++) {
    const tk = tagTokens[i]
    let best = 0
    for (let j = 0; j < tags.length; j++) {
      if (tags[j] === tk) { best = 45; break }
      if (best < 30 && tags[j].startsWith(tk)) best = 30
      else if (best < 18 && tags[j].includes(tk)) best = 18
    }
    score += best
  }
  for (let i = 0; i < textTokens.length; i++) {
    const tk = textTokens[i]
    if (idx.label === tk) score += 100
    else if (idx.label.startsWith(tk)) score += 60
    else if (idx.label.includes(tk)) score += 40
    else {
      let best = 0
      for (let j = 0; j < tags.length; j++) {
        if (tags[j] === tk) { best = 35; break }
        if (best < 22 && tags[j].includes(tk)) best = 22
      }
      if (best > 0) score += best
      else if (idx.desc.includes(tk)) score += 15
      else if (idx.text.includes(tk)) score += 5
    }
  }
  return score
}

export function rankQuickSnippets(list, rawQuery) {
  const { tagTokens, textTokens } = parseQuery(rawQuery)
  const hasQuery = tagTokens.length > 0 || textTokens.length > 0
  if (!hasQuery) {
    const pinned = []
    const rest = []
    for (let i = 0; i < list.length; i++) {
      const sn = list[i]
      if (sn.enabled === false) continue
      if (sn.pinned) pinned.push(sn)
      else rest.push(sn)
    }
    return pinned.length === 0 ? rest : rest.length === 0 ? pinned : pinned.concat(rest)
  }

  const scored = []
  for (let i = 0; i < list.length; i++) {
    const sn = list[i]
    if (sn.enabled === false) continue
    const score = matchAndScoreIndexed(getSearchIndex(sn), tagTokens, textTokens)
    if (score >= 0) scored.push({ sn, score, pin: sn.pinned ? 1 : 0, used: sn.lastUsedAt || 0, idx: i })
  }
  scored.sort((a, b) => (b.score - a.score) || (b.pin - a.pin) || (b.used - a.used) || (a.idx - b.idx))
  const out = new Array(scored.length)
  for (let i = 0; i < scored.length; i++) out[i] = scored[i].sn
  return out
}

const BUILTIN_VARS = new Set(['draft', 'clipboard', 'date', 'time', 'datetime', 'cwd'])
const TEMPLATE_VAR_RE = /\{\{\s*(draft|clipboard|date|time|datetime|cwd)\s*\}\}/gi
const ANY_TOKEN_RE = /\{\{\s*([^{}\n]+?)\s*\}\}/g
const BRACKET_SLOT_RE = /【([^【】\n]{1,40})】/g

export function detectTemplateVars(text) {
  if (typeof text !== 'string' || !text.includes('{{')) return []
  const found = new Set()
  for (const m of text.matchAll(TEMPLATE_VAR_RE)) found.add(m[1].toLowerCase())
  return [...found]
}

export function detectNamedSlots(text) {
  if (typeof text !== 'string' || !text.includes('{{')) return []
  const found = new Set()
  for (const m of text.matchAll(ANY_TOKEN_RE)) {
    const name = m[1].trim()
    if (name && !BUILTIN_VARS.has(name.toLowerCase())) found.add(name)
  }
  return [...found]
}

export function hasBracketPlaceholders(text) {
  return typeof text === 'string' && BRACKET_SLOT_RE.test(text)
}

export function convertBracketPlaceholders(text) {
  if (typeof text !== 'string') return ''
  return text.replace(BRACKET_SLOT_RE, (_, inner) => `{{${inner.trim()}}}`)
}

const pad2 = n => (n < 10 ? `0${n}` : `${n}`)

export function expandTemplate(text, { draft = '', clipboard = '', cwd = '', slots = null, now = new Date() } = {}) {
  const vars = detectTemplateVars(text)
  const hasSlots = Boolean(slots && typeof slots === 'object' && detectNamedSlots(text).length > 0)
  if (vars.length === 0 && !hasSlots) return { text, replacesDraft: false }
  const date = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
  const time = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`
  const map = {
    draft: String(draft ?? ''),
    clipboard: String(clipboard ?? ''),
    cwd: String(cwd ?? ''),
    date,
    time,
    datetime: `${date} ${time}`
  }
  const out = text.replace(ANY_TOKEN_RE, (raw, inner) => {
    const key = inner.trim()
    const lower = key.toLowerCase()
    if (BUILTIN_VARS.has(lower)) return map[lower] ?? ''
    if (slots && Object.hasOwn(slots, key)) return String(slots[key] ?? '')
    return raw
  })
  return { text: out, replacesDraft: vars.includes('draft') }
}

// ── Host SDK wrappers, clipboard & template resolution ────────────────────
function sdkComposer() {
  const c = host.composer
  return c && typeof c.insertText === 'function' && typeof c.getDraft === 'function' && typeof c.setDraft === 'function' ? c : null
}

function sdkSessionId() {
  try {
    const id = host.state?.focusedSessionId?.get?.()
    return typeof id === 'string' && id ? id : null
  } catch { return null }
}

function sdkCwd() {
  try {
    const cwd = host.state?.cwd?.get?.()
    return typeof cwd === 'string' ? cwd : ''
  } catch { return '' }
}

async function readClipboardSafe() {
  try {
    if (navigator.clipboard?.readText) return await navigator.clipboard.readText()
  } catch { /* Permission denied or unsupported */ }
  return null
}

async function copyTextSafe(text) {
  if (typeof writeClipboardText === 'function') {
    try { await writeClipboardText(text); return true } catch { /* fall through */ }
  }
  if (pluginOs?.writeClipboard) {
    try { if (await pluginOs.writeClipboard(text)) return true } catch { /* fall through */ }
  }
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true }
  } catch { /* ignore */ }
  return false
}

async function resolveSnippetText(sn, sid, t, slots = null) {
  const vars = detectTemplateVars(sn.text)
  const hasSlots = Boolean(slots && Object.keys(slots).length > 0)
  if (vars.length === 0 && !hasSlots) return { text: sn.text, replacesDraft: false }
  let draft = ''
  let clipboard = ''
  const cwd = vars.includes('cwd') ? sdkCwd() : ''
  if (vars.includes('draft')) {
    const c = sdkComposer()
    try { draft = c ? ((await c.getDraft(sid ?? null)) ?? '') : '' } catch { draft = '' }
  }
  if (vars.includes('clipboard')) {
    const clip = await readClipboardSafe()
    if (clip === null) host.notify({ kind: 'warning', message: t('notify.clipboardUnavailable') })
    else clipboard = clip
  }
  return expandTemplate(sn.text, { draft, clipboard, cwd, slots })
}

async function expandAndInsertSnippet(sn, sid, { mode = 'block', slots = null } = {}, t) {
  const c = sdkComposer()
  if (!c) return false
  const { text: finalText, replacesDraft } = await resolveSnippetText(sn, sid, t, slots)
  try {
    if (replacesDraft) return await c.setDraft(sid ?? null, finalText)
    if (await c.insertText(sid ?? null, finalText, { mode })) return true
    const cur = (await c.getDraft(sid ?? null)) ?? ''
    const joined = !cur ? finalText : mode === 'inline' ? `${cur}${finalText}` : mode === 'prefix' ? `${finalText}\n${cur}` : `${cur}\n${finalText}`
    return await c.setDraft(sid ?? null, joined)
  } catch { return false }
}

async function expandAndSubmitSnippet(sn, sid, { slots = null } = {}, t) {
  const c = sdkComposer()
  if (!c || typeof c.submit !== 'function') return false
  const { text: finalText } = await resolveSnippetText(sn, sid, t, slots)
  if (!finalText.trim()) return false
  try {
    return Boolean(c.submit(sid ?? null, finalText))
  } catch { return false }
}

async function expandAndCopySnippet(sn, sid, t, slots = null) {
  const { text } = await resolveSnippetText(sn, sid, t, slots)
  const ok = await copyTextSafe(text)
  host.notify(ok ? { kind: 'success', message: t('manage.copied') } : { kind: 'warning', message: t('notify.exportFailed') })
  return ok
}

function downloadSnippetsFile(list) {
  try {
    const url = URL.createObjectURL(new Blob([JSON.stringify(list, null, 2)], { type: 'application/json;charset=utf-8' }))
    const a = document.createElement('a')
    const now = new Date()
    a.href = url
    a.download = `prompt-snippets-${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return true
  } catch { return false }
}

// ── Module state, storage cache, keybinds & anchor geometry ───────────────
const $managerOpen = atom(false)
const $quickOpen = atom(false)
const $snippetsVersion = atom(0)
const $pendingNewText = atom(null)
const $pendingEditId = atom(null)
const $fileSyncEnabled = atom(false)
const $dragState = atom(null) // { fromId, overId, fromIdx, overIdx } | null
const $activeHostKey = atom(null)

let store = null
let cachedStore = null
let cachedSnippets = null
let pluginOs = null
let pluginFiles = null
let pluginRunAction = null
let lastSyncedMtime = 0
let activeEditSave = null
let openSid = null
let ti18nStatic = null
let nextInstanceSeq = 1
const mountedHosts = new Map()

function canUseFileSync() {
  return Boolean(pluginFiles && typeof pluginFiles.readText === 'function' && typeof pluginFiles.writeText === 'function' && typeof pluginFiles.stat === 'function')
}

async function writeSyncedFile(list) {
  if (!canUseFileSync() || !$fileSyncEnabled.get()) return false
  try {
    const res = await pluginFiles.writeText(pluginFiles.dataFolder || 'data', FILE_SYNC_NAME, JSON.stringify(list, null, 2))
    if (res?.ok && typeof res.mtimeMs === 'number') { lastSyncedMtime = res.mtimeMs; return true }
  } catch { /* ignore */ }
  return false
}

async function syncFromFileIfNewer({ notify = false } = {}) {
  if (!canUseFileSync() || !$fileSyncEnabled.get()) return false
  try {
    const folder = pluginFiles.dataFolder || 'data'
    const st = await pluginFiles.stat(folder, FILE_SYNC_NAME)
    if (!st?.ok || !st.exists) return false
    if (typeof st.mtimeMs === 'number' && st.mtimeMs <= lastSyncedMtime) return false
    const rd = await pluginFiles.readText(folder, FILE_SYNC_NAME)
    if (!rd?.ok || typeof rd.text !== 'string') return false
    const parsed = JSON.parse(rd.text)
    if (!Array.isArray(parsed)) return false
    const normalized = parsed.filter(s => s && typeof s.label === 'string' && typeof s.text === 'string').map(normalizeSnippet)
    lastSyncedMtime = typeof rd.mtimeMs === 'number' ? rd.mtimeMs : Date.now()
    if (store) {
      store.set(STORAGE_KEY, normalized)
      cachedStore = store
      cachedSnippets = normalized
      $snippetsVersion.set($snippetsVersion.get() + 1)
    }
    if (notify && ti18nStatic) host.notify({ kind: 'info', message: ti18nStatic('notify.syncReloaded') })
    return true
  } catch { return false }
}

async function toggleFileSync(t) {
  if (!canUseFileSync()) { host.notify({ kind: 'warning', message: t('notify.syncUnavailable') }); return }
  const next = !$fileSyncEnabled.get()
  $fileSyncEnabled.set(next)
  store?.set(FILE_SYNC_KEY, next)
  if (next) {
    const reloaded = await syncFromFileIfNewer({ notify: false })
    if (!reloaded) await writeSyncedFile(loadSnippets())
    host.notify({ kind: 'success', message: t('notify.syncEnabled') })
  } else {
    host.notify({ kind: 'info', message: t('notify.syncDisabled') })
  }
}

function resolveTargetHostKey(sid, { requireVisible = false } = {}) {
  let visibleFallback = null
  let anyFallback = null
  let hiddenMatch = null
  for (const [key, entry] of mountedHosts.entries()) {
    if (anyFallback === null) anyFallback = key
    const visible = typeof entry.isVisible === 'function' ? entry.isVisible() : true
    const info = entry.getSession()
    const matched = sid
      ? Boolean(info && (info.storedSessionId === sid || info.sessionId === sid))
      : Boolean(info && !info.storedSessionId && !info.sessionId)
    if (visible) {
      if (matched) return key
      if (visibleFallback === null) visibleFallback = key
    } else if (matched && hiddenMatch === null) {
      hiddenMatch = key
    }
  }
  if (visibleFallback !== null) return visibleFallback
  return requireVisible ? null : (hiddenMatch ?? anyFallback)
}

function useComposerHostClaim(hostRef) {
  const session = typeof useComposerSession === 'function' ? useComposerSession() : { sessionId: null, storedSessionId: null }
  const sessionRef = useRef(session)
  sessionRef.current = session
  const idRef = useRef(null)
  if (idRef.current === null) idRef.current = nextInstanceSeq++

  useEffect(() => {
    const id = idRef.current
    mountedHosts.set(id, {
      getSession: () => sessionRef.current,
      isVisible: () => isComposerHostVisible(hostRef?.current)
    })
    return () => {
      mountedHosts.delete(id)
      if ($activeHostKey.get() === id) {
        $activeHostKey.set(null)
        $quickOpen.set(false)
        $managerOpen.set(false)
      }
    }
  }, [])

  const targetKey = useValue($activeHostKey)
  return targetKey === idRef.current || (targetKey === null && mountedHosts.keys().next().value === idRef.current)
}

export function formatComboToKeys(combo, isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform || navigator.userAgent || '')) {
  if (typeof combo !== 'string' || !combo.trim()) return []
  const parts = combo.toLowerCase().split('+').filter(Boolean)
  const base = parts.pop() || ''
  if (isMac && parts[0] === 'mod' && parts[1] === 'ctrl') parts.splice(0, 2, 'ctrl', 'mod')
  const mod = m => (m === 'mod' ? (isMac ? '⌘' : 'Ctrl') : m === 'ctrl' ? (isMac ? '⌃' : 'Ctrl') : m === 'alt' ? (isMac ? '⌥' : 'Alt') : m === 'shift' ? (isMac ? '⇧' : 'Shift') : m.toUpperCase())
  return [...parts.map(mod), base.length === 1 ? base.toUpperCase() : base.charAt(0).toUpperCase() + base.slice(1)]
}

function getEffectiveQuickCombos() {
  try {
    const raw = localStorage.getItem(KEYBIND_OFFICIAL_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    if (parsed && typeof parsed === 'object' && Object.hasOwn(parsed, KEYBIND_ACTION_ID) && Array.isArray(parsed[KEYBIND_ACTION_ID])) {
      return parsed[KEYBIND_ACTION_ID]
    }
  } catch { /* ignore */ }
  return DEFAULT_QUICK_KEYBINDS
}

function refocusComposer() {
  const c = sdkComposer()
  if (c && typeof c.focus === 'function') c.focus(openSid)
}

function handleQuickShortcut() {
  if ($quickOpen.get()) { $quickOpen.set(false); refocusComposer(); return }
  if ($managerOpen.get()) { if (typeof activeEditSave === 'function') activeEditSave(); return }
  openQuickView()
}

function openManagerView({ initialNewText = null, editId = null } = {}) {
  openSid = sdkSessionId()
  $activeHostKey.set(resolveTargetHostKey(openSid, { requireVisible: false }))
  $pendingNewText.set(initialNewText)
  $pendingEditId.set(editId)
  $quickOpen.set(false)
  $managerOpen.set(true)
  void syncFromFileIfNewer({ notify: true })
}

function openQuickView() {
  openSid = sdkSessionId()
  const targetKey = resolveTargetHostKey(openSid, { requireVisible: true })
  if (targetKey === null) return
  $activeHostKey.set(targetKey)
  void syncFromFileIfNewer({ notify: false })
  const list = loadSnippets()
  let hasEnabled = false
  for (let i = 0; i < list.length; i++) if (list[i].enabled !== false) { hasEnabled = true; break }
  if (!hasEnabled) {
    $pendingNewText.set(null)
    $pendingEditId.set(null)
    $quickOpen.set(false)
    $managerOpen.set(true)
    return
  }
  $managerOpen.set(false)
  $quickOpen.set(true)
}

function loadSnippets() {
  if (!store) return []
  if (cachedStore === store && cachedSnippets) return cachedSnippets
  const raw = store.get(STORAGE_KEY, [])
  if (!Array.isArray(raw)) {
    host.notify({ kind: 'error', message: ti18nStatic ? ti18nStatic('notify.corrupted') : '片段数据损坏，已重置为空' })
    store.set(STORAGE_KEY, [])
    cachedStore = store
    cachedSnippets = []
    return cachedSnippets
  }
  cachedStore = store
  cachedSnippets = raw.filter(s => s && typeof s.label === 'string' && typeof s.text === 'string').map(normalizeSnippet)
  return cachedSnippets
}

function saveSnippets(list) {
  if (!store) return
  store.set(STORAGE_KEY, list)
  cachedStore = store
  cachedSnippets = list
  $snippetsVersion.set($snippetsVersion.get() + 1)
  void writeSyncedFile(list)
}

export function isImeComposing(e) {
  if (!e) return false
  const n = e.nativeEvent || e
  return Boolean(n.isComposing || e.isComposing || n.keyCode === 229 || e.keyCode === 229)
}

function isImeSafeEnter(e) {
  return typeof isSubmitEnter === 'function' ? isSubmitEnter(e) : e.key === 'Enter' && !isImeComposing(e)
}

function remToPx(value) {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') return 16 * value
  const rootSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
  return (Number.isFinite(rootSize) ? rootSize : 16) * value
}

// Check whether a mounted composer host is actually visible on screen (skips
// keep-alive inactive tabs with `data-pane-hidden`, CSS-hidden routes, and
// composers obscured behind a modal dialog with `aria-hidden`/`inert`).
export function isComposerHostVisible(el) {
  if (!el || el.isConnected === false) return false
  const root = (typeof el.closest === 'function' && (el.closest('[data-slot="composer-root"]') || el.closest('form'))) || el.parentElement
  if (!root) return false
  if (typeof root.closest === 'function' && root.closest('[data-pane-hidden], [aria-hidden="true"], [inert], [hidden]')) return false
  if (typeof root.getClientRects === 'function' && root.getClientRects().length === 0) return false
  const rect = typeof root.getBoundingClientRect === 'function' ? root.getBoundingClientRect() : null
  if (!rect || rect.width <= 0 || rect.height <= 0) return false
  if (typeof document !== 'undefined' && document.documentElement) {
    const vw = document.documentElement.clientWidth
    const vh = document.documentElement.clientHeight
    if (vw > 0 && vh > 0 && (rect.bottom <= 0 || rect.right <= 0 || rect.top >= vh || rect.left >= vw)) return false
  }
  if (typeof getComputedStyle === 'function') {
    const cs = getComputedStyle(root)
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse' || Number.parseFloat(cs.opacity) === 0) return false
  }
  return true
}

// Sync QuickPicker's invisible PopoverTrigger to `[data-slot="composer-root"]`
// so both `side="top"` and flipped `side="bottom"` match official `/` 1:1.
export function computeQuickAnchorMetrics(anchorEl) {
  const edge = remToPx(0.5)
  const gap = remToPx(0.25)
  if (!anchorEl) return { left: edge, top: 0, height: 0, edge, gap }

  const offsetParent =
    anchorEl.offsetParent && typeof anchorEl.offsetParent.getBoundingClientRect === 'function'
      ? anchorEl.offsetParent
      : anchorEl.parentElement || (typeof document !== 'undefined' ? document.body : null)
  const root =
    (typeof anchorEl.closest === 'function' && (anchorEl.closest('[data-slot="composer-root"]') || anchorEl.closest('form'))) ||
    offsetParent
  if (!offsetParent || !root) return { left: edge, top: 0, height: 0, edge, gap }

  const pRect = offsetParent.getBoundingClientRect()
  const rRect = root.getBoundingClientRect()
  const sx = offsetParent.offsetWidth > 0 ? pRect.width / offsetParent.offsetWidth : 1
  const sy = offsetParent.offsetHeight > 0 ? pRect.height / offsetParent.offsetHeight : 1
  const pX = pRect.left + (offsetParent.clientLeft || 0) * sx
  const pY = pRect.top + (offsetParent.clientTop || 0) * sy
  const rX = rRect.left + (root.clientLeft || 0) * sx
  return { left: (rX - pX) / (sx || 1) + edge, top: (rRect.top - pY) / (sy || 1), height: rRect.height / (sy || 1), edge, gap }
}

// ── Styles (8px spacing rhythm, official `/` composerPanelCard parity) ────
const TRUNC = { overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', minWidth: 0 }
const COL = { display: 'flex', flexDirection: 'column', minHeight: 0 }
const ROW = { display: 'flex', alignItems: 'center' }
const BORDER_T = '1px solid var(--ui-stroke-tertiary)'

const S = {
  dialog: {
    width: '80vw', maxWidth: '80vw', minWidth: 'min(680px, 92vw)',
    height: '80vh', maxHeight: '80vh', minHeight: 'min(480px, 90vh)',
    '--dialog-max-h': '80vh', '--dialog-body-padding': '0px', '--dialog-body-gap': '0px', overflow: 'hidden'
  },
  root: { ...COL, width: '100%', height: '100%', overflow: 'hidden' },
  topHeader: { ...ROW, justifyContent: 'space-between', gap: '16px', height: '52px', padding: '0 48px 0 24px', borderBottom: BORDER_T, flexShrink: 0 },
  split: { display: 'flex', flex: 1, minHeight: 0, width: '100%', overflow: 'hidden' },
  leftPane: { ...COL, width: 'clamp(280px, 31%, 380px)', flexShrink: 0, borderRight: '1px solid var(--ui-stroke-secondary)', background: 'color-mix(in srgb, var(--ui-bg-secondary) 55%, transparent)' },
  leftCtrl: { ...COL, gap: '10px', padding: '16px 20px 12px 24px', flexShrink: 0 },
  leftList: { ...COL, gap: '8px', flex: 1, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', padding: '8px 20px 18px 24px', '--scroll-fade-size': '28px', '--scroll-fade-pad': '4px' },
  leftFoot: { ...ROW, gap: '8px', minHeight: '52px', padding: '10px 20px 10px 24px', borderTop: BORDER_T, flexShrink: 0, flexWrap: 'wrap' },
  rightPane: { ...COL, flex: 1, minWidth: 0, background: 'var(--ui-chat-bubble-background)' },
  rightHead: { ...COL, gap: '8px', padding: '20px 24px 16px 20px', borderBottom: BORDER_T, flexShrink: 0 },
  rightMain: { ...COL, gap: '12px', flex: 1, padding: '20px 24px 20px 20px', overflowY: 'auto', overscrollBehavior: 'contain' },
  rightFoot: { ...ROW, gap: '8px', minHeight: '52px', padding: '10px 24px 10px 20px', borderTop: BORDER_T, flexShrink: 0 },
  card: { flex: 1, minHeight: '160px', overflowY: 'auto', overscrollBehavior: 'contain', borderRadius: 'calc(var(--radius-scalar) * 0.75rem)', border: BORDER_T, background: 'var(--ui-bg-quinary)', padding: '16px 18px' },
  pre: { margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'break-word', fontFamily: 'var(--dt-font-mono)', fontSize: '0.8125rem', lineHeight: 1.65, color: 'var(--foreground)' },
  prose: { fontSize: '0.8125rem', lineHeight: 1.65, color: 'var(--foreground)', overflowWrap: 'break-word' },
  tagBar: { ...ROW, flexWrap: 'nowrap', overflowX: 'auto', gap: '6px', paddingBottom: '2px', scrollbarWidth: 'none' },
  tagChip: { cursor: 'pointer', font: 'inherit', borderRadius: '4px', border: BORDER_T, background: 'transparent', color: 'var(--ui-text-tertiary)', fontSize: '0.6875rem', lineHeight: 1.4, padding: '2px 7px', maxWidth: '112px', flexShrink: 0, ...TRUNC, transition: 'background-color 120ms, color 120ms, border-color 120ms' },
  tagChipOn: { borderColor: 'var(--foreground)', color: 'var(--foreground)', background: 'var(--ui-row-active-background)', fontWeight: 500 },
  row: { position: 'relative', ...ROW, width: '100%', gap: '10px', borderRadius: 'calc(var(--radius-scalar) * 0.5rem)', padding: '10px 12px', textAlign: 'left', background: 'transparent', color: 'var(--ui-text-secondary)', cursor: 'pointer', transition: 'background-color 100ms ease-out, transform 150ms ease' },
  rowHover: { background: 'var(--ui-row-hover-background)' },
  rowSel: { background: 'var(--ui-row-active-background)', color: 'var(--foreground)', boxShadow: 'inset 2.5px 0 0 0 var(--primary)' },
  rowDrag: { opacity: 0.92, boxShadow: '0 8px 24px rgba(0,0,0,0.22)', background: 'var(--ui-bg-elevated)', zIndex: 10 },
  rowLabel: { fontSize: '0.8125rem', fontWeight: 500, lineHeight: 1.4, color: 'var(--foreground)', flex: 1, ...TRUNC },
  rowLabelOff: { fontSize: '0.8125rem', fontWeight: 400, lineHeight: 1.4, color: 'color-mix(in srgb, var(--ui-text-tertiary) 68%, transparent)', flex: 1, ...TRUNC },
  rowDesc: { fontSize: '0.72rem', lineHeight: 1.45, color: 'var(--ui-text-tertiary)', ...TRUNC },
  rowTagRow: { ...ROW, flexWrap: 'wrap', gap: '5px', marginTop: '2px' },
  rowTag: { display: 'inline-flex', alignItems: 'center', flexShrink: 0, maxWidth: '96px', ...TRUNC, padding: '1px 6px', borderRadius: '4px', border: BORDER_T, background: 'color-mix(in srgb, var(--ui-bg-elevated) 72%, transparent)', color: 'var(--ui-text-secondary)', fontSize: '0.6875rem', fontWeight: 500, lineHeight: 1.45 },
  rowOff: { display: 'inline-flex', alignItems: 'center', flexShrink: 0, padding: '1px 6px', borderRadius: '4px', border: BORDER_T, color: 'var(--ui-text-tertiary)', fontSize: '0.6875rem', fontWeight: 400, lineHeight: 1.4 },
  rowUse: { fontSize: '0.65rem', color: 'var(--ui-text-tertiary)', fontVariantNumeric: 'tabular-nums', flexShrink: 0, opacity: 0.78 },
  handle: { cursor: 'grab', color: 'var(--ui-text-tertiary)', fontSize: '14px', lineHeight: 1, padding: '4px 2px', flexShrink: 0, userSelect: 'none', opacity: 0.7 },
  shortcutBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 8px', borderRadius: '6px', border: BORDER_T, background: 'transparent', color: 'var(--ui-text-tertiary)', fontSize: '0.7rem' },
  formLabel: { fontSize: '0.75rem', fontWeight: 500, color: 'var(--ui-text-secondary)' },
  varChip: { cursor: 'pointer', fontFamily: 'var(--dt-font-mono)', fontSize: '0.6875rem', padding: '2px 6px', borderRadius: '4px', border: BORDER_T, background: 'var(--ui-bg-quinary)', color: 'var(--ui-text-secondary)' },
  tokBuiltin: { display: 'inline', padding: '0.5px 4px', borderRadius: '4px', background: 'color-mix(in srgb, var(--primary) 16%, transparent)', color: 'var(--primary)', fontFamily: 'var(--dt-font-mono)', fontSize: '0.92em', fontWeight: 500 },
  tokSlot: { display: 'inline', padding: '0.5px 4px', borderRadius: '4px', background: 'color-mix(in srgb, var(--warning, #d97706) 16%, transparent)', border: '1px dashed color-mix(in srgb, var(--warning, #d97706) 55%, transparent)', color: 'var(--warning, #d97706)', fontFamily: 'var(--dt-font-mono)', fontSize: '0.92em', fontWeight: 500 },
  tagInputWrap: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '5px', minHeight: '34px', padding: '4px 8px', borderRadius: 'calc(var(--radius-scalar) * 0.5rem)', border: BORDER_T, background: 'var(--ui-bg-quinary)' },
  tagPillEdit: { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '1px 6px', borderRadius: '4px', background: 'var(--ui-row-active-background)', color: 'var(--foreground)', fontSize: '0.72rem', lineHeight: 1.4 },
  tagInlineInput: { flex: 1, minWidth: '88px', border: 'none', outline: 'none', background: 'transparent', color: 'var(--foreground)', fontSize: '0.78rem', padding: '2px 0' },
  monoTa: { flex: 1, minHeight: '180px', resize: 'none', fontFamily: 'var(--dt-font-mono)', fontSize: '0.8125rem', lineHeight: 1.65, padding: '12px 14px' },
  qpPopover: {
    ...COL, width: '23rem', maxWidth: 'calc(100vw - 1rem)',
    maxHeight: 'min(27rem, var(--radix-popover-content-available-height, calc(100vh - 1rem)))',
    overflow: 'hidden', padding: '4px', borderRadius: 'calc(var(--radius-scalar) * 1rem)',
    border: '1px solid color-mix(in oklab, var(--dt-border) 65%, transparent)',
    background: 'color-mix(in srgb, var(--dt-card) 78%, transparent)',
    backdropFilter: 'blur(0.75rem) saturate(1.12)', WebkitBackdropFilter: 'blur(0.75rem) saturate(1.12)',
    fontSize: 'var(--conversation-tool-font-size)', color: 'var(--popover-foreground)'
  },
  qpInputRow: { ...ROW, gap: '8px', flexShrink: 0, padding: '4px 8px 6px', borderBottom: '1px solid color-mix(in oklab, var(--dt-border) 65%, transparent)' },
  qpTagStrip: { ...ROW, gap: '4px', flexShrink: 0, overflowX: 'auto', scrollbarWidth: 'none', padding: '4px 6px 2px' },
  qpTagChip: { cursor: 'pointer', font: 'inherit', fontSize: '0.68rem', lineHeight: 1.35, padding: '1px 6px', borderRadius: '4px', border: BORDER_T, background: 'transparent', color: 'var(--ui-text-tertiary)', flexShrink: 0 },
  qpTagChipOn: { borderColor: 'var(--primary)', color: 'var(--primary)', background: 'color-mix(in srgb, var(--primary) 12%, transparent)', fontWeight: 500 },
  qpInput: { flex: 1, minWidth: 0, font: 'inherit', color: 'var(--foreground)', background: 'transparent', border: 'none', outline: 'none', padding: 0 },
  qpList: { ...COL, gap: '2px', flex: 1, marginTop: '2px', overflowY: 'auto', overscrollBehavior: 'contain', minHeight: '88px' },
  qpRow: { ...ROW, gap: '8px', width: '100%', padding: '5px 8px', borderRadius: 'calc(var(--radius-scalar) * 0.625rem)', background: 'transparent', border: 'none', cursor: 'default', userSelect: 'none', textAlign: 'left', font: 'inherit', color: 'inherit', transition: 'background-color 100ms ease-out, color 100ms ease-out' },
  qpRowOn: { background: 'var(--ui-bg-tertiary)', color: 'var(--foreground)' },
  qpIcon: { display: 'grid', placeItems: 'center', width: '16px', height: '16px', flexShrink: 0, color: 'var(--ui-text-tertiary)' },
  qpName: { flexShrink: 1, fontWeight: 500, lineHeight: '1.25rem', color: 'var(--foreground)', ...TRUNC },
  qpDesc: { flex: 1, lineHeight: '1.25rem', color: 'var(--ui-text-tertiary)', ...TRUNC },
  qpMicro: { fontSize: '0.62rem', padding: '0 4px', borderRadius: '3px', border: BORDER_T, color: 'var(--ui-text-tertiary)', flexShrink: 0, lineHeight: 1.4 },
  qpPreview: { flexShrink: 0, marginTop: '4px', padding: '6px 8px', borderRadius: 'calc(var(--radius-scalar) * 0.5rem)', background: 'color-mix(in srgb, var(--ui-bg-secondary) 72%, transparent)', border: BORDER_T, fontSize: '0.72rem', lineHeight: 1.45, color: 'var(--ui-text-secondary)', maxHeight: '4.6rem', overflow: 'hidden' },
  qpPreviewText: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', whiteSpace: 'pre-wrap', wordBreak: 'break-word' },
  qpHints: { ...ROW, justifyContent: 'space-between', gap: '8px', flexShrink: 0, marginTop: '4px', padding: '4px 8px 2px', borderTop: '1px solid color-mix(in oklab, var(--dt-border) 50%, transparent)', fontSize: '0.65rem', color: 'var(--ui-text-tertiary)' },
  qpIconBtn: { background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--ui-text-tertiary)', display: 'inline-flex', alignItems: 'center', padding: '2px', borderRadius: '4px', flexShrink: 0 }
}

function renderHighlightedLabel(label, tokens) {
  if (!tokens || tokens.length === 0 || !label) return label
  const escaped = tokens.filter(Boolean).map(tk => tk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (escaped.length === 0) return label
  const re = new RegExp(`(${escaped.join('|')})`, 'gi')
  const parts = label.split(re)
  return parts.map((p, i) => (i % 2 === 1 ? h('mark', { key: i, style: { background: 'color-mix(in srgb, var(--primary) 22%, transparent)', color: 'var(--foreground)', borderRadius: '2px', padding: '0 1px' } }, p) : p))
}

function renderTextWithTokenPills(text) {
  if (typeof text !== 'string' || !text.includes('{{')) return text
  const out = []
  let last = 0
  let idx = 0
  for (const m of text.matchAll(ANY_TOKEN_RE)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const name = m[1].trim()
    const isBuiltin = BUILTIN_VARS.has(name.toLowerCase())
    out.push(h('span', { key: `t-${idx++}`, style: isBuiltin ? S.tokBuiltin : S.tokSlot }, `{{${name}}}`))
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

// ── SnippetRow (memoized master row with O(1) drag shift + FLIP drop) ─────
const SnippetRow = memo(function SnippetRow({ snippet, listRef, index, dispatch, t, selected, canDrag, selectMode, checked, onToggleCheck }) {
  const [hover, setHover] = useState(false)
  const [dragging, setDragging] = useState(false)
  const rowRef = useRef(null)
  const drag = useValue($dragState)
  const isDragging = drag?.fromId === snippet.id
  let shift = 0
  if (drag && !isDragging) {
    if (drag.fromIdx < drag.overIdx && index > drag.fromIdx && index <= drag.overIdx) shift = -1
    else if (drag.fromIdx > drag.overIdx && index >= drag.overIdx && index < drag.fromIdx) shift = 1
  }
  const tags = snippet.tags || []
  const off = snippet.enabled === false

  const startDrag = e => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const row = rowRef.current
    const box = listRef.current
    if (!row || !box) return

    const slots = Array.from(box.children).map((node, i) => {
      const r = node.getBoundingClientRect()
      return { id: node.getAttribute('data-snippet-id'), idx: i, midY: r.top + r.height / 2 }
    })
    const startX = e.clientX, startY = e.clientY
    let engaged = false, cancelled = false, lastOver = snippet.id, prevCursor = null, prevSelect = null

    const blockWheel = ev => { ev.preventDefault(); ev.stopPropagation() }
    const onMove = ev => {
      if (!engaged) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 4) return
        engaged = true
        try { row.setPointerCapture(e.pointerId) } catch { /* ignore */ }
        setDragging(true)
        $dragState.set({ fromId: snippet.id, overId: snippet.id, fromIdx: index, overIdx: index })
        prevCursor = document.body.style.cursor
        prevSelect = document.body.style.userSelect
        document.body.style.cursor = 'grabbing'
        document.body.style.userSelect = 'none'
        document.addEventListener('wheel', blockWheel, { passive: false, capture: true })
      }
      row.style.transform = `translateY(${ev.clientY - startY}px)`
      row.style.zIndex = '10'
      let target = null, best = Infinity
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i]
        if (!s.id) continue
        const d = Math.abs(ev.clientY - s.midY)
        if (d < best) { best = d; target = s }
      }
      if (target && target.id !== lastOver) {
        lastOver = target.id
        $dragState.set({ fromId: snippet.id, overId: target.id, fromIdx: index, overIdx: target.idx })
      }
    }

    const finish = isCancel => {
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('pointerup', onUp, true)
      window.removeEventListener('pointercancel', onCancel, true)
      window.removeEventListener('keydown', onEsc, true)
      document.removeEventListener('wheel', blockWheel, { capture: true })
      if (prevCursor !== null) document.body.style.cursor = prevCursor
      if (prevSelect !== null) document.body.style.userSelect = prevSelect
      if (!engaged) return
      if (row.hasPointerCapture?.(e.pointerId)) { try { row.releasePointerCapture(e.pointerId) } catch { /* ignore */ } }

      const st = $dragState.get()
      const commit = !isCancel && !cancelled && st && st.fromId !== st.overId
      const rectBefore = row.getBoundingClientRect()
      if (commit) {
        document.body.dataset.snippetsCommitting = '1'
        dispatch({ type: 'reorder', fromId: st.fromId, toId: st.overId })
      }
      $dragState.set(null)
      setDragging(false)
      if (!commit) {
        row.style.transform = row.style.zIndex = row.style.transition = ''
        delete document.body.dataset.snippetsCommitting
        return
      }
      requestAnimationFrame(() => {
        const dy = rectBefore.top - row.getBoundingClientRect().top
        if (Math.abs(dy) < 1) {
          row.style.transform = row.style.zIndex = row.style.transition = ''
          delete document.body.dataset.snippetsCommitting
          return
        }
        row.style.transition = 'none'
        row.style.transform = `translateY(${dy}px)`
        delete document.body.dataset.snippetsCommitting
        requestAnimationFrame(() => {
          row.style.transition = 'transform 160ms ease'
          row.style.transform = ''
          const clean = () => { row.style.transition = row.style.zIndex = '' }
          row.addEventListener('transitionend', clean, { once: true })
          setTimeout(clean, 200)
        })
      })
    }
    const onUp = () => finish(false)
    const onCancel = () => { cancelled = true; finish(true) }
    const onEsc = ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); cancelled = true; finish(true) } }
    window.addEventListener('pointermove', onMove, true)
    window.addEventListener('pointerup', onUp, true)
    window.addEventListener('pointercancel', onCancel, true)
    window.addEventListener('keydown', onEsc, true)
  }

  return h('div', {
    ref: rowRef,
    'data-snippet-id': snippet.id,
    style: {
      ...S.row,
      ...(hover && !selected ? S.rowHover : null),
      ...(selected ? S.rowSel : null),
      ...(isDragging && dragging ? S.rowDrag : null),
      transform: shift && !dragging ? `translateY(calc(${shift} * (100% + 8px)))` : undefined,
      transition: typeof document !== 'undefined' && document.body.dataset.snippetsCommitting ? 'none' : 'background-color 100ms ease-out, transform 150ms ease'
    },
    onMouseEnter: () => { if (!drag) setHover(true) },
    onMouseLeave: () => { if (!drag) setHover(false) },
    onClick: () => (selectMode ? onToggleCheck?.(snippet.id) : dispatch({ type: 'select', id: snippet.id })),
    onDoubleClick: () => { if (!selectMode) dispatch({ type: 'insert', id: snippet.id }) }
  },
    selectMode ? h('div', { key: 'chk', onClick: e => e.stopPropagation(), style: { ...ROW, flexShrink: 0 } },
      h(Checkbox, { checked, onCheckedChange: () => onToggleCheck?.(snippet.id) })
    ) : null,
    h('div', { key: 'body', style: { ...COL, gap: '5px', minWidth: 0, flex: 1 } },
      h('div', { key: 'top', style: { ...ROW, gap: '6px', minWidth: 0 } },
        snippet.pinned ? h(Codicon, { key: 'pin', name: 'pinned', size: '0.75rem', style: { color: 'var(--primary)', flexShrink: 0 } }) : null,
        h('span', { key: 'lbl', style: off ? S.rowLabelOff : S.rowLabel }, snippet.label),
        snippet.useCount > 0 ? h('span', { key: 'uc', style: S.rowUse }, `×${snippet.useCount}`) : null,
        off ? h('span', { key: 'off', style: S.rowOff }, t('manage.off')) : null
      ),
      snippet.description ? h('div', { key: 'desc', style: S.rowDesc }, snippet.description) : null,
      tags.length > 0 ? h('div', { key: 'tags', style: S.rowTagRow },
        ...tags.slice(0, 3).map(tag => h('span', { key: tag, style: S.rowTag, title: tag }, tag)),
        tags.length > 3 ? h('span', { key: 'more', style: { ...S.rowTag, color: 'var(--ui-text-tertiary)', background: 'transparent' } }, `+${tags.length - 3}`) : null
      ) : null
    ),
    canDrag ? h('span', {
      key: 'drag', style: S.handle, title: t('row.dragHint'),
      onClick: e => e.stopPropagation(), onDoubleClick: e => e.stopPropagation(), onPointerDown: startDrag
    }, '⠿') : null
  )
})

// ── SnippetForm ───────────────────────────────────────────────────────────
const VAR_CHIPS = [
  ['{{draft}}', 'manage.varDraftTip'], ['{{clipboard}}', 'manage.varClipTip'],
  ['{{date}}', 'manage.varDateTip'], ['{{time}}', 'manage.varTimeTip'],
  ['{{cwd}}', 'manage.varCwdTip']
]

function SnippetForm({ draft, onDraft, t, onSubmit, allTags = [], editMode = 'write' }) {
  const taRef = useRef(null)
  const [tagDraft, setTagDraft] = useState('')
  const curTags = useMemo(() => normalizeTags(draft.tags), [draft.tags])
  const curTagSet = useMemo(() => new Set(curTags.map(x => x.toLowerCase())), [curTags])
  const suggestedTags = useMemo(() => allTags.filter(tg => !curTagSet.has(tg.toLowerCase())), [allTags, curTagSet])

  const commitTags = nextArr => onDraft({ ...draft, tags: normalizeTags(nextArr).join(', ') })
  const addTag = raw => {
    const clean = raw.trim()
    if (!clean) return
    commitTags([...curTags, clean])
    setTagDraft('')
  }
  const removeTag = tg => commitTags(curTags.filter(x => x !== tg))

  const insertVar = token => {
    const el = taRef.current
    const cur = draft.text || ''
    if (el && typeof el.selectionStart === 'number') {
      const s = el.selectionStart, e = el.selectionEnd
      onDraft({ ...draft, text: cur.slice(0, s) + token + cur.slice(e) })
      requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + token.length, s + token.length) })
    } else onDraft({ ...draft, text: cur ? `${cur}${token}` : token })
  }

  const text = draft.text || ''
  const namedSlots = useMemo(() => detectNamedSlots(text), [text])
  const hasBrackets = useMemo(() => hasBracketPlaceholders(text), [text])

  return h('div', {
    style: { ...COL, gap: '12px', flex: 1 },
    onKeyDown: e => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'Enter' || e.key.toLowerCase() === 's')) {
        e.preventDefault(); e.stopPropagation(); onSubmit()
      }
    }
  },
    h('div', { key: 'r1', style: { display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: '12px', flexShrink: 0 } },
      h('div', { key: 'name', style: { ...COL, gap: '5px' } },
        h('label', { key: 'l', style: S.formLabel }, t('manage.fieldLabel')),
        h(Input, { key: 'i', value: draft.label, onChange: e => onDraft({ ...draft, label: e.target.value }), placeholder: t('manage.fieldLabelPh'), autoFocus: true })
      ),
      h('div', { key: 'desc', style: { ...COL, gap: '5px' } },
        h('label', { key: 'l', style: S.formLabel }, t('manage.fieldDesc')),
        h(Input, { key: 'i', value: draft.description, onChange: e => onDraft({ ...draft, description: e.target.value }), placeholder: t('manage.fieldDescPh') })
      )
    ),
    h('div', { key: 'tags', style: { ...COL, gap: '6px', flexShrink: 0 } },
      h('label', { key: 'l', style: S.formLabel }, t('manage.fieldTags')),
      h('div', { key: 'box', style: S.tagInputWrap },
        ...curTags.map(tg => h('span', { key: tg, style: S.tagPillEdit },
          `#${tg}`,
          h('button', { key: 'x', type: 'button', style: { ...S.qpIconBtn, padding: 0 }, onClick: () => removeTag(tg) }, h(Codicon, { name: 'close', size: '0.65rem' }))
        )),
        h('input', {
          key: 'in', value: tagDraft, placeholder: curTags.length === 0 ? t('manage.fieldTagsPh') : '', style: S.tagInlineInput,
          onChange: e => {
            const v = e.target.value
            if (/[,，]$/.test(v)) addTag(v.slice(0, -1))
            else setTagDraft(v)
          },
          onKeyDown: e => {
            if (isImeComposing(e)) return
            if (e.key === 'Enter') { e.preventDefault(); addTag(tagDraft) }
            else if (e.key === 'Backspace' && !tagDraft && curTags.length > 0) removeTag(curTags[curTags.length - 1])
          },
          onBlur: () => { if (tagDraft.trim()) addTag(tagDraft) }
        })
      ),
      suggestedTags.length > 0 ? h('div', { key: 'pool', style: { ...ROW, gap: '5px', flexWrap: 'wrap' } },
        h('span', { key: 'el', style: { fontSize: '0.68rem', color: 'var(--ui-text-tertiary)' } }, t('manage.existingTags')),
        ...suggestedTags.slice(0, 12).map(tg => h('button', { key: tg, type: 'button', style: S.tagChip, onClick: () => addTag(tg) }, `+ ${tg}`))
      ) : null
    ),
    h('div', { key: 'text', style: { ...COL, gap: '8px', flex: 1 } },
      h('div', { key: 'bar', style: { ...ROW, justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' } },
        h('div', { key: 'left', style: { ...ROW, gap: '8px', flexWrap: 'wrap' } },
          h('label', { key: 'l', style: S.formLabel }, t('manage.fieldText')),
          h('span', { key: 'st', style: { fontSize: '0.6875rem', color: 'var(--ui-text-tertiary)' } }, `${text.length} ${t('manage.charsUnit')} · ${text.split('\n').length} ${t('manage.linesUnit')}`),
          namedSlots.length > 0 ? h('span', { key: 'sl', style: { ...ROW, gap: '4px', flexWrap: 'wrap' } },
            ...namedSlots.map(s => h('span', { key: s, style: { ...S.tokSlot, fontSize: '0.66rem' } }, `{{${s}}}`))
          ) : null
        ),
        h('div', { key: 'vars', style: { ...ROW, gap: '5px', flexWrap: 'wrap' } },
          hasBrackets ? h('button', {
            key: 'conv', type: 'button',
            style: { ...S.varChip, borderColor: 'var(--warning, #d97706)', color: 'var(--warning, #d97706)' },
            onClick: () => onDraft({ ...draft, text: convertBracketPlaceholders(text) })
          }, t('manage.convertBrackets')) : null,
          ...VAR_CHIPS.map(([tok, tip]) => h('button', { key: tok, type: 'button', title: t(tip), onClick: () => insertVar(tok), style: S.varChip }, tok))
        )
      ),
      editMode === 'preview'
        ? h('div', { key: 'pv', style: S.card },
            typeof Streamdown === 'function'
              ? h('div', { style: S.prose }, h(Streamdown, { mode: 'static', controls: false, parseIncompleteMarkdown: false }, text))
              : h('pre', { style: S.pre }, renderTextWithTokenPills(text))
          )
        : h(Textarea, { key: 'ta', ref: taRef, value: draft.text, onChange: e => onDraft({ ...draft, text: e.target.value }), placeholder: t('manage.fieldTextPh'), style: S.monoTa })
    )
  )
}

// ── QuickPicker (1:1 parity with official `/` trigger-popover drawer) ─────
function QuickPicker({ claimed }) {
  const t = usePluginI18n(ID)
  const open = useValue($quickOpen)
  const version = useValue($snippetsVersion)
  const show = Boolean(open && claimed)

  const [query, setQuery] = useState('')
  const [activeTag, setActiveTag] = useState(null)
  const [active, setActive] = useState(0)
  const [slotTarget, setSlotTarget] = useState(null) // { sn, slots: string[], values: Record<string,string>, mode, copyOnly, submit }
  const [anchorBox, setAnchorBox] = useState(null)
  const anchorRef = useRef(null)
  const inputRef = useRef(null)
  const slotFirstRef = useRef(null)
  const listRef = useRef(null)
  const outsideRef = useRef(false)

  const snippets = useMemo(() => (show ? loadSnippets() : []), [show, version])
  const quickTags = useMemo(() => {
    const seen = new Set(), out = []
    for (let i = 0; i < snippets.length; i++) {
      const sn = snippets[i]
      if (sn.enabled === false) continue
      for (const tg of (sn.tags || [])) if (!seen.has(tg)) { seen.add(tg); out.push(tg) }
    }
    return out
  }, [snippets])

  const effectiveQuery = activeTag ? `#${activeTag} ${query}`.trim() : query
  const items = useMemo(() => (show ? rankQuickSnippets(snippets, effectiveQuery) : []), [show, snippets, effectiveQuery])
  const queryTokens = useMemo(() => parseQuery(query).textTokens, [query])

  const measureAnchor = useCallback(() => {
    const el = anchorRef.current
    if (!el) return
    if (!isComposerHostVisible(el)) { $quickOpen.set(false); return }
    const n = computeQuickAnchorMetrics(el)
    setAnchorBox(p => (p && p.left === n.left && p.top === n.top && p.height === n.height && p.edge === n.edge && p.gap === n.gap ? p : n))
  }, [])

  useLayoutEffect(() => {
    if (!show) { setAnchorBox(null); return }
    measureAnchor()
  }, [show, measureAnchor])

  useEffect(() => {
    if (!show) return
    setQuery(''); setActiveTag(null); setActive(0); setSlotTarget(null); outsideRef.current = false
  }, [show])

  useEffect(() => {
    if (slotTarget) requestAnimationFrame(() => slotFirstRef.current?.focus())
  }, [slotTarget])

  useEffect(() => {
    if (!show) return
    window.addEventListener('resize', measureAnchor)
    window.addEventListener('scroll', measureAnchor, true)
    let ro = null
    if (typeof ResizeObserver !== 'undefined' && anchorRef.current) {
      const el = anchorRef.current
      const root = el.closest?.('[data-slot="composer-root"]') || el.closest?.('form') || null
      const parent = el.offsetParent?.getBoundingClientRect ? el.offsetParent : null
      ro = new ResizeObserver(measureAnchor)
      if (root) ro.observe(root)
      if (parent && parent !== root) ro.observe(parent)
    }
    return () => {
      window.removeEventListener('resize', measureAnchor)
      window.removeEventListener('scroll', measureAnchor, true)
      ro?.disconnect()
    }
  }, [show, measureAnchor])

  useEffect(() => {
    if (active >= items.length && items.length > 0) setActive(items.length - 1)
  }, [items.length, active])

  if (!show) return null

  const close = ({ refocus = true } = {}) => { $quickOpen.set(false); if (refocus) refocusComposer() }

  const executePick = async (sn, { mode = 'block', copyOnly = false, submit = false, slots = null } = {}) => {
    $quickOpen.set(false)
    if (copyOnly) { await expandAndCopySnippet(sn, openSid, t, slots); refocusComposer(); return }
    if (submit) {
      if (!(await expandAndSubmitSnippet(sn, openSid, { slots }, t))) {
        host.notify({ kind: 'error', message: t('notify.submitFailed') })
        return
      }
      saveSnippets(recordSnippetUsage(loadSnippets(), sn.id))
      refocusComposer()
      return
    }
    if (!(await expandAndInsertSnippet(sn, openSid, { mode, slots }, t))) {
      host.notify({ kind: 'error', message: t('notify.insertFailed') })
      return
    }
    saveSnippets(recordSnippetUsage(loadSnippets(), sn.id))
    refocusComposer()
  }

  const pick = (sn, opts = {}) => {
    const named = detectNamedSlots(sn.text)
    if (named.length > 0) {
      const values = {}
      for (const k of named) values[k] = ''
      setSlotTarget({ sn, slots: named, values, ...opts })
      return
    }
    void executePick(sn, opts)
  }

  const scrollActive = idx => {
    const list = listRef.current
    const node = list?.children[idx]
    if (!node || !list) return
    const lr = list.getBoundingClientRect(), rr = node.getBoundingClientRect()
    const td = rr.top - lr.top, bd = rr.bottom - lr.bottom
    if ((td < 0) !== (bd > 0)) list.scrollTop += Math.abs(td) < Math.abs(bd) ? td : bd
  }

  const currentItem = items[active] || null
  const currentHasDraft = Boolean(currentItem && detectTemplateVars(currentItem.text).includes('draft'))
  const box = anchorBox

  return h(Popover, {
    key: 'popover',
    open: Boolean(box),
    onOpenChange: o => { if (!o) { const refocus = !outsideRef.current; outsideRef.current = false; close({ refocus }) } }
  },
    h('span', {
      ref: anchorRef,
      style: { position: 'absolute', left: `${box ? box.left : 8}px`, top: `${box ? box.top : 0}px`, width: '0px', height: `${box ? box.height : 0}px`, pointerEvents: 'none' }
    },
      h(PopoverTrigger, { key: 'anchor', asChild: true, tabIndex: -1, 'aria-hidden': true },
        h('span', { style: { display: 'block', width: '0px', height: '100%' } })
      ),
      h(PopoverContent, {
        key: 'content', variant: 'menu', className: 'shadow-nous z-(--z-modal-popover)',
        align: 'start', side: 'top', sideOffset: box ? box.gap : 4, collisionPadding: box ? box.edge : 8,
        style: S.qpPopover,
        onOpenAutoFocus: e => { e.preventDefault(); (slotTarget ? slotFirstRef.current : inputRef.current)?.focus() },
        onCloseAutoFocus: e => e.preventDefault(),
        onInteractOutside: () => { outsideRef.current = true },
        onEscapeKeyDown: e => {
          if (isImeComposing(e)) { e.preventDefault(); return }
          if (slotTarget) { e.preventDefault(); setSlotTarget(null); requestAnimationFrame(() => inputRef.current?.focus()) }
        }
      },
        slotTarget
          ? h('div', { key: 'slot-view', style: { ...COL, gap: '8px', padding: '4px 6px' } },
              h('div', { key: 'sh', style: { ...ROW, gap: '6px', borderBottom: BORDER_T, paddingBottom: '6px' } },
                h('button', { key: 'bk', type: 'button', title: t('quick.slotBack'), style: S.qpIconBtn, onClick: () => { setSlotTarget(null); requestAnimationFrame(() => inputRef.current?.focus()) } }, h(Codicon, { name: 'arrow-left', size: '0.8rem' })),
                h('span', { key: 'ttl', style: { ...S.qpName, flex: 1 } }, slotTarget.sn.label)
              ),
              h('div', { key: 'fields', style: { ...COL, gap: '6px', maxHeight: '11rem', overflowY: 'auto' } },
                ...slotTarget.slots.map((name, idx) => h('div', { key: name, style: { ...COL, gap: '3px' } },
                  h('label', { key: 'l', style: { fontSize: '0.68rem', color: 'var(--ui-text-secondary)', fontWeight: 500 } }, name),
                  h(Input, {
                    key: 'i', ref: idx === 0 ? slotFirstRef : null, value: slotTarget.values[name] || '', placeholder: t('quick.slotPh'),
                    onChange: e => setSlotTarget(prev => (prev ? { ...prev, values: { ...prev.values, [name]: e.target.value } } : prev)),
                    onKeyDown: e => {
                      if (isImeComposing(e)) return
                      if (isImeSafeEnter(e)) {
                        e.preventDefault()
                        void executePick(slotTarget.sn, { mode: slotTarget.mode, copyOnly: slotTarget.copyOnly, submit: Boolean(e.metaKey || e.ctrlKey || slotTarget.submit), slots: slotTarget.values })
                      }
                    }
                  })
                ))
              ),
              h('div', { key: 'spv', style: S.qpPreview },
                h('div', { style: S.qpPreviewText }, expandTemplate(slotTarget.sn.text, { slots: slotTarget.values }).text)
              ),
              h('div', { key: 'sft', style: S.qpHints },
                h('span', { key: 'h' }, t('quick.slotFillHint')),
                h('div', { key: 'btns', style: { ...ROW, gap: '6px' } },
                  h(Button, { key: 'ins', variant: 'outline', size: 'xs', onClick: () => void executePick(slotTarget.sn, { mode: slotTarget.mode, slots: slotTarget.values }) }, t('manage.insert')),
                  h(Button, { key: 'snd', variant: 'default', size: 'xs', onClick: () => void executePick(slotTarget.sn, { submit: true, slots: slotTarget.values }) }, t('manage.sendNow'))
                )
              )
            )
          : [
              h('div', { key: 'filter', style: S.qpInputRow },
                h('span', { key: 'ic', 'aria-hidden': 'true', style: S.qpIcon }, h(Codicon, { name: 'comment-discussion', size: '0.875rem' })),
                h('input', {
                  key: 'in', ref: inputRef, value: query, placeholder: t('quick.filterPh'), spellCheck: false, style: S.qpInput,
                  onChange: e => { setQuery(e.target.value); setActive(0) },
                  onKeyDown: e => {
                    if (isImeComposing(e)) return
                    if (e.key === 'Tab' && quickTags.length > 0) {
                      e.preventDefault()
                      const idx = activeTag ? quickTags.indexOf(activeTag) : -1
                      const nextIdx = e.shiftKey ? (idx <= 0 ? -1 : idx - 1) : (idx + 1 >= quickTags.length ? -1 : idx + 1)
                      setActiveTag(nextIdx < 0 ? null : quickTags[nextIdx])
                      setActive(0)
                      return
                    }
                    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
                      e.preventDefault()
                      if (currentItem) openManagerView({ editId: currentItem.id })
                      return
                    }
                    const nextDir = e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n') ? 1 : e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p') ? -1 : 0
                    if (nextDir) {
                      e.preventDefault()
                      if (items.length) { const next = (active + nextDir + items.length) % items.length; setActive(next); requestAnimationFrame(() => scrollActive(next)) }
                    } else if (isImeSafeEnter(e)) {
                      e.preventDefault()
                      const sn = items[active]
                      if (sn) {
                        if (e.metaKey || e.ctrlKey) pick(sn, { submit: true })
                        else if (e.shiftKey) pick(sn, { copyOnly: true })
                        else pick(sn, { mode: e.altKey ? 'inline' : 'block' })
                      }
                    }
                  }
                }),
                (query || activeTag) ? h('button', { key: 'clr', type: 'button', style: S.qpIconBtn, onClick: () => { setQuery(''); setActiveTag(null); setActive(0); inputRef.current?.focus() } }, h(Codicon, { name: 'close', size: '0.75rem' })) : null,
                h('button', { key: 'mgr', type: 'button', title: t('quick.manage'), style: S.qpIconBtn, onClick: () => openManagerView() }, h(Codicon, { name: 'settings-gear', size: '0.8rem' }))
              ),
              quickTags.length > 0 ? h('div', { key: 'tags', style: S.qpTagStrip },
                ...quickTags.map(tg => h('button', {
                  key: tg, type: 'button',
                  style: activeTag === tg ? { ...S.qpTagChip, ...S.qpTagChipOn } : S.qpTagChip,
                  onClick: () => { setActiveTag(activeTag === tg ? null : tg); setActive(0); inputRef.current?.focus() }
                }, `#${tg}`))
              ) : null,
              h('div', { key: 'list', ref: listRef, style: S.qpList },
                items.length === 0
                  ? h('div', { key: 'empty', style: { padding: '14px 0', textAlign: 'center', fontSize: '0.75rem', color: 'var(--ui-text-tertiary)' } }, t('quick.empty'))
                  : items.map((sn, i) => {
                      const hasDraft = detectTemplateVars(sn.text).includes('draft')
                      const hasSlots = detectNamedSlots(sn.text).length > 0
                      return h('button', {
                        key: sn.id, type: 'button', title: sn.description || sn.label,
                        style: i === active ? { ...S.qpRow, ...S.qpRowOn } : S.qpRow,
                        onMouseMove: () => { if (active !== i) setActive(i) },
                        onClick: e => {
                          if (e.metaKey || e.ctrlKey) pick(sn, { submit: true })
                          else if (e.shiftKey) pick(sn, { copyOnly: true })
                          else pick(sn, { mode: e.altKey ? 'inline' : 'block' })
                        }
                      },
                        h('span', { key: 'ic', 'aria-hidden': 'true', style: { ...S.qpIcon, color: sn.pinned ? 'var(--primary)' : 'var(--ui-text-tertiary)' } },
                          h(Codicon, { name: sn.pinned ? 'pinned' : 'comment-discussion', size: '0.875rem' })
                        ),
                        h('span', { key: 'name', style: S.qpName }, renderHighlightedLabel(sn.label, queryTokens)),
                        sn.description ? h('span', { key: 'desc', style: S.qpDesc }, sn.description) : null,
                        hasDraft ? h('span', { key: 'md', style: S.qpMicro }, 'draft') : null,
                        hasSlots ? h('span', { key: 'ms', style: { ...S.qpMicro, borderColor: 'color-mix(in srgb, var(--warning, #d97706) 55%, transparent)', color: 'var(--warning, #d97706)' } }, '{{ }}') : null
                      )
                    })
              ),
              currentItem ? h('div', { key: 'preview', style: S.qpPreview },
                h('div', { key: 'pt', style: S.qpPreviewText }, renderTextWithTokenPills(currentItem.text)),
                currentHasDraft ? h('div', { key: 'dw', style: { fontSize: '0.64rem', color: 'var(--primary)', marginTop: '2px' } }, `↳ ${t('quick.willWrapDraft')}`) : null
              ) : null,
              h('div', { key: 'hints', style: S.qpHints }, h('span', { key: 'ht' }, t('quick.hints')))
            ]
      )
    )
  )
}

// ── ManagerDialog (80vw × 80vh Master-Detail) ─────────────────────────────
function ManagerDialog({ claimed }) {
  const open = useValue($managerOpen)
  const pendingNewText = useValue($pendingNewText)
  const pendingEditId = useValue($pendingEditId)
  const snippetsVersion = useValue($snippetsVersion)
  const fileSyncOn = useValue($fileSyncEnabled)
  const show = Boolean(open && claimed)
  const t = usePluginI18n(ID)

  const [list, setList] = useState([])
  const [view, setView] = useState('preview')
  const [selectedId, setSelectedId] = useState(null)
  const [editing, setEditing] = useState(null)
  const [editInitial, setEditInitial] = useState(null)
  const [editMode, setEditMode] = useState('write')
  const [discardArm, setDiscardArm] = useState(false)
  const [previewMode, setPreviewMode] = useState('source')
  const [simulateExpand, setSimulateExpand] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState(null)
  const [pendingDel, setPendingDel] = useState(null)
  const [selectMode, setSelectMode] = useState(false)
  const [checkedIds, setCheckedIds] = useState(() => new Set())
  const [batchArm, setBatchArm] = useState(false)
  const [batchTagOpen, setBatchTagOpen] = useState(false)
  const [batchTagVal, setBatchTagVal] = useState('')
  const [importMode, setImportMode] = useState('merge')
  const [importText, setImportText] = useState('')

  const listRef = useRef(null)
  const searchInputRef = useRef(null)
  const fileInputRef = useRef(null)
  const saveDraftRef = useRef(null)

  const scrollToSnippet = useCallback(id => {
    requestAnimationFrame(() => {
      const node = listRef.current?.querySelector?.(`[data-snippet-id="${id}"]`)
      node?.scrollIntoView?.({ block: 'nearest' })
    })
  }, [])

  useEffect(() => {
    if (!show) return
    const loaded = loadSnippets()
    setList(loaded); setSearch(''); setStatusFilter('all'); setTagFilter(null)
    setPendingDel(null); setSelectMode(false); setCheckedIds(new Set()); setBatchArm(false)
    setBatchTagOpen(false); setBatchTagVal('')
    setImportMode('merge'); setImportText(''); setDiscardArm(false)
    setPreviewMode('source'); setSimulateExpand(false); setEditMode('write')
    if (typeof pendingNewText === 'string' && pendingNewText.trim()) {
      const init = { id: null, label: '', description: '', text: pendingNewText, tags: '', pinned: false }
      setEditing(init); setEditInitial(init); setSelectedId(null); setView('edit')
      $pendingNewText.set(null); $pendingEditId.set(null)
    } else if (typeof pendingEditId === 'string' && pendingEditId) {
      const target = loaded.find(s => s.id === pendingEditId)
      if (target) {
        const init = { id: target.id, label: target.label, description: target.description || '', text: target.text, tags: (target.tags || []).join(', '), pinned: Boolean(target.pinned) }
        setSelectedId(target.id); setEditing(init); setEditInitial(init); setView('edit')
        scrollToSnippet(target.id)
      } else {
        setEditing(null); setEditInitial(null); setSelectedId(loaded[0]?.id ?? null); setView('preview')
      }
      $pendingEditId.set(null)
    } else {
      setEditing(null); setEditInitial(null); setSelectedId(loaded[0]?.id ?? null); setView('preview')
    }
  }, [show])

  useEffect(() => {
    if (!show) return
    setList(loadSnippets())
  }, [show, snippetsVersion])

  useEffect(() => {
    if (!show || typeof pendingNewText !== 'string' || !pendingNewText.trim()) return
    const init = { id: null, label: '', description: '', text: pendingNewText, tags: '', pinned: false }
    setEditing(init); setEditInitial(init); setSelectedId(null); setView('edit'); setEditMode('write')
    setPendingDel(null); setSelectMode(false); setDiscardArm(false)
    $pendingNewText.set(null)
  }, [show, pendingNewText])

  useEffect(() => { if (!pendingDel) return; const id = setTimeout(() => setPendingDel(null), ARM_DELETE_TIMEOUT_MS); return () => clearTimeout(id) }, [pendingDel])
  useEffect(() => { if (!batchArm) return; const id = setTimeout(() => setBatchArm(false), ARM_DELETE_TIMEOUT_MS); return () => clearTimeout(id) }, [batchArm])

  const { allTags, enabledCount } = useMemo(() => {
    const seen = new Set(), tags = []
    let en = 0
    for (let i = 0; i < list.length; i++) {
      const sn = list[i]
      if (sn.enabled !== false) en++
      const st = sn.tags || []
      for (let j = 0; j < st.length; j++) if (!seen.has(st[j])) { seen.add(st[j]); tags.push(st[j]) }
    }
    return { allTags: tags, enabledCount: en }
  }, [list])

  useEffect(() => { if (tagFilter && !allTags.includes(tagFilter)) setTagFilter(null) }, [allTags, tagFilter])

  const filtered = useMemo(() => {
    const { tagTokens, textTokens } = parseQuery(search)
    const hasQ = tagTokens.length > 0 || textTokens.length > 0
    const out = []
    for (let i = 0; i < list.length; i++) {
      const sn = list[i]
      if (statusFilter === 'enabled' && sn.enabled === false) continue
      if (statusFilter === 'disabled' && sn.enabled !== false) continue
      if (statusFilter === 'unused' && (sn.useCount || 0) > 0) continue
      if (tagFilter && !(sn.tags && sn.tags.includes(tagFilter))) continue
      if (hasQ && matchAndScoreIndexed(getSearchIndex(sn), tagTokens, textTokens) < 0) continue
      out.push(sn)
    }
    return out
  }, [list, search, tagFilter, statusFilter])

  const importSummary = useMemo(() => (view === 'import' ? analyzeImport(list, importText) : null), [view, list, importText])

  useEffect(() => {
    if (!selectMode) return
    setCheckedIds(prev => {
      const vis = new Set(filtered.map(s => s.id))
      const next = new Set([...prev].filter(id => vis.has(id)))
      return next.size === prev.size ? prev : next
    })
  }, [selectMode, filtered])

  const isEditDirty = Boolean(
    view === 'edit' && editing && editInitial &&
    (editing.label !== editInitial.label || editing.description !== editInitial.description || editing.tags !== editInitial.tags || editing.text !== editInitial.text || Boolean(editing.pinned) !== Boolean(editInitial.pinned))
  )
  useEffect(() => { if (discardArm) setDiscardArm(false) }, [editing])
  useEffect(() => {
    activeEditSave = show && view === 'edit' ? () => saveDraftRef.current?.() : null
    return () => { activeEditSave = null }
  }, [show, view])

  const onToggleCheck = useCallback(id => setCheckedIds(prev => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id); else next.add(id)
    return next
  }), [])

  if (!show) return null

  const dragEnabled = search.trim() === '' && tagFilter === null && statusFilter === 'all' && !selectMode
  const selected = list.find(s => s.id === selectedId) || null
  const draftValid = Boolean(editing && editing.label.trim() !== '' && editing.text.trim() !== '')
  const commit = next => { setList(next); saveSnippets(next) }

  const guardDirty = proceed => {
    if (!isEditDirty || discardArm) { setDiscardArm(false); proceed(); return }
    setDiscardArm(true)
    host.notify({ kind: 'warning', message: t('manage.unsavedWarn') })
  }
  const startNew = (initialText = '') => guardDirty(() => {
    const init = { id: null, label: '', description: '', text: initialText, tags: '', pinned: false }
    setEditing(init); setEditInitial(init); setView('edit'); setEditMode('write'); setPendingDel(null); setSelectMode(false)
  })
  const openEdit = sn => guardDirty(() => {
    const init = { id: sn.id, label: sn.label, description: sn.description || '', text: sn.text, tags: (sn.tags || []).join(', '), pinned: Boolean(sn.pinned) }
    setSelectedId(sn.id); setEditing(init); setEditInitial(init); setView('edit'); setEditMode('write'); setPendingDel(null)
  })

  const insertSnippet = async sn => {
    if (sn.enabled === false) { host.notify({ kind: 'info', message: t('notify.insertDisabled') }); return }
    if (await expandAndInsertSnippet(sn, openSid, { mode: 'block' }, t)) {
      commit(recordSnippetUsage(list, sn.id))
      $managerOpen.set(false)
      refocusComposer()
    } else host.notify({ kind: 'error', message: t('notify.insertFailed') })
  }

  const submitSnippet = async sn => {
    if (sn.enabled === false) { host.notify({ kind: 'info', message: t('notify.insertDisabled') }); return }
    if (await expandAndSubmitSnippet(sn, openSid, {}, t)) {
      commit(recordSnippetUsage(list, sn.id))
      $managerOpen.set(false)
      refocusComposer()
    } else host.notify({ kind: 'error', message: t('notify.submitFailed') })
  }

  const exportCopy = async () => {
    if (list.length === 0) { host.notify({ kind: 'info', message: t('notify.exportEmpty') }); return }
    const ok = await copyTextSafe(JSON.stringify(list, null, 2))
    host.notify(ok ? { kind: 'success', message: t('notify.exportDone') } : { kind: 'warning', message: t('notify.exportFailed') })
  }

  const exportDownload = () => {
    if (list.length === 0) { host.notify({ kind: 'info', message: t('notify.exportEmpty') }); return }
    if (downloadSnippetsFile(list)) host.notify({ kind: 'success', message: t('notify.downloaded') })
    else host.notify({ kind: 'warning', message: t('notify.exportFailed') })
  }

  const importFrom = (text, overwrite) => {
    let parsed = null
    try { parsed = JSON.parse(text) } catch { /* invalid */ }
    if (!Array.isArray(parsed)) { host.notify({ kind: 'error', message: t('notify.importBad') }); return }
    const { list: merged, added, updated } = mergeSnippets(list, parsed, { overwrite })
    if (overwrite) {
      if (added === 0 && updated === 0) host.notify({ kind: 'info', message: t('manage.importUpdatedNone') })
      else {
        commit(merged)
        host.notify({ kind: 'success', message: updated === 0 ? `${t('notify.importDone')} ${added} ${t('notify.importUnit')}` : `${t('manage.importOverwriteDone')}：${t('notify.importDone')} ${added} ${t('notify.importUnit')}，${updated} ${t('manage.importUpdatedUnit')}` })
      }
    } else if (added === 0) host.notify({ kind: 'info', message: t('notify.importNone') })
    else { commit(merged); host.notify({ kind: 'success', message: `${t('notify.importDone')} ${added} ${t('notify.importUnit')}` }) }
    if (!selectedId && merged.length > 0) setSelectedId(merged[0].id)
    setView('preview')
  }

  const restoreDeleted = entries => {
    const cur = loadSnippets()
    const seen = new Set(cur.map(s => s.id))
    const merged = [...cur]
    for (const { item, index } of entries) {
      if (seen.has(item.id)) continue
      merged.splice(Math.min(index, merged.length), 0, item)
      seen.add(item.id)
    }
    commit(merged)
    if (entries.length > 0) setSelectedId(entries[0].item.id)
    host.notify({ kind: 'success', message: t('manage.undone') })
  }

  const dispatch = action => {
    switch (action.type) {
      case 'insert': { const sn = list.find(s => s.id === action.id); if (sn) void insertSnippet(sn); return }
      case 'select': guardDirty(() => { setSelectedId(action.id); setEditing(null); setEditInitial(null); setView('preview'); setPendingDel(null) }); return
      case 'delete': {
        const idx = list.findIndex(s => s.id === action.id)
        if (idx < 0) return
        const removed = list[idx], next = removeSnippet(list, action.id)
        commit(next)
        if (selectedId === action.id) { setSelectedId(next[Math.min(idx, next.length - 1)]?.id ?? null); setView('preview') }
        setPendingDel(null)
        host.notify({ kind: 'info', message: t('manage.singleDeleted'), durationMs: UNDO_TOAST_MS, action: { label: t('manage.undo'), onClick: () => restoreDeleted([{ item: removed, index: idx }]) } })
        return
      }
      case 'batch-delete': {
        const entries = [], next = []
        list.forEach((item, index) => (checkedIds.has(item.id) ? entries.push({ item, index }) : next.push(item)))
        if (entries.length === 0) return
        commit(next)
        if (selectedId && checkedIds.has(selectedId)) { setSelectedId(next[0]?.id ?? null); setView('preview') }
        setCheckedIds(new Set()); setSelectMode(false); setBatchArm(false); setBatchTagOpen(false)
        host.notify({ kind: 'info', message: `${entries.length} ${t('manage.batchDeleted')}`, durationMs: UNDO_TOAST_MS, action: { label: t('manage.undo'), onClick: () => restoreDeleted(entries) } })
        return
      }
      case 'batch-toggle': {
        const now = Date.now()
        commit(list.map(s => (checkedIds.has(s.id) ? { ...s, enabled: action.enabled !== false, updatedAt: now } : s)))
        setBatchArm(false)
        return
      }
      case 'batch-tag': {
        const cleanTag = (action.tag || '').trim()
        if (!cleanTag || checkedIds.size === 0) return
        commit(batchAddTag(list, checkedIds, cleanTag))
        setBatchTagOpen(false); setBatchTagVal('')
        host.notify({ kind: 'success', message: `${t('notify.batchTagged')} (#${cleanTag})` })
        return
      }
      case 'arm-batch-delete': setBatchArm(true); return
      case 'arm-delete': setPendingDel(pendingDel === action.id ? null : action.id); return
      case 'toggle': { const sn = list.find(x => x.id === action.id); if (sn) commit(updateSnippet(list, sn.id, { enabled: sn.enabled === false })); return }
      case 'pin': { const sn = list.find(x => x.id === action.id); if (sn) commit(updateSnippet(list, sn.id, { pinned: !sn.pinned })); return }
      case 'duplicate': {
        const { list: next, createdId } = duplicateSnippet(list, action.id, t('manage.copySuffix'))
        if (!createdId) return
        commit(next)
        const clone = next.find(s => s.id === createdId)
        setSelectedId(createdId)
        if (clone) {
          const init = { id: clone.id, label: clone.label, description: clone.description || '', text: clone.text, tags: (clone.tags || []).join(', '), pinned: false }
          setEditing(init); setEditInitial(init); setView('edit'); setEditMode('write')
        } else {
          setView('preview')
        }
        scrollToSnippet(createdId)
        host.notify({ kind: 'success', message: t('notify.duplicated') })
        return
      }
      case 'reorder': commit(reorderSnippet(list, action.fromId, action.toId))
    }
  }

  const saveDraft = () => {
    if (!draftValid || !saveDraftRef.current) return
    saveDraftRef.current = null
    activeEditSave = null
    const clean = { label: editing.label.trim(), description: editing.description.trim(), text: editing.text, tags: editing.tags, pinned: Boolean(editing.pinned) }
    let savedId = editing.id
    const isNew = !editing.id
    if (editing.id) commit(updateSnippet(list, editing.id, clean))
    else { const next = addSnippet(list, clean); savedId = next[next.length - 1].id; commit(next) }
    setSelectedId(savedId); setEditing(null); setEditInitial(null); setDiscardArm(false); setView('preview')
    if (isNew) scrollToSnippet(savedId)
  }
  saveDraftRef.current = view === 'edit' ? saveDraft : null

  const quickCombos = getEffectiveQuickCombos()
  const quickKeys = quickCombos.length > 0 ? formatComboToKeys(quickCombos[0]) : []
  const canOpenKb = typeof pluginRunAction === 'function'
  const fileSyncSupported = canUseFileSync()
  const allChecked = filtered.length > 0 && filtered.every(sn => checkedIds.has(sn.id))
  const selectedVars = selected ? detectTemplateVars(selected.text) : []
  const selectedSlots = selected ? detectNamedSlots(selected.text) : []
  const previewText = selected
    ? (simulateExpand ? expandTemplate(selected.text, { draft: '[当前草稿]', clipboard: '[剪贴板内容]', cwd: sdkCwd() || '/path/to/workspace' }).text : selected.text)
    : ''

  const rightPane = view === 'edit' && editing
    ? h('main', { key: 'edit', style: S.rightPane },
        h('div', { key: 'eh', style: { ...S.rightHead, padding: '14px 24px 12px 20px' } },
          h('div', { key: 'er', style: { ...ROW, justifyContent: 'space-between', gap: '12px' } },
            h('div', { key: 'el', style: { ...ROW, gap: '8px' } },
              h('h3', { key: 't', style: { fontSize: '0.95rem', fontWeight: 600, margin: 0, color: 'var(--foreground)' } }, editing.id ? t('manage.editTitle') : t('manage.addTitle')),
              isEditDirty ? h(Badge, { key: 'dirty', variant: 'muted', size: 'xs' }, `• ${t('manage.unsavedBadge')}`) : null
            ),
            h('div', { key: 'er2', style: { ...ROW, gap: '10px' } },
              h(Button, { key: 'epin', variant: editing.pinned ? 'secondary' : 'ghost', size: 'xs', onClick: () => setEditing({ ...editing, pinned: !editing.pinned }) },
                h(Codicon, { key: 'i', name: editing.pinned ? 'pinned' : 'pin', size: '0.75rem', style: editing.pinned ? { color: 'var(--primary)' } : null }),
                editing.pinned ? t('manage.unpin') : t('manage.pin')
              ),
              h(SegmentedControl, { key: 'em', value: editMode, onChange: setEditMode, sizing: 'content', options: [{ id: 'write', label: t('manage.editWrite') }, { id: 'preview', label: t('manage.editPreview') }] })
            )
          )
        ),
        h('div', { key: 'em', style: S.rightMain }, h(SnippetForm, { draft: editing, onDraft: setEditing, t, onSubmit: saveDraft, allTags, editMode })),
        h('div', { key: 'ef', style: S.rightFoot },
          h('span', { key: 'hint', style: { fontSize: '0.72rem', color: 'var(--ui-text-tertiary)', marginRight: 'auto' } }, t('manage.formHint')),
          h(Button, { key: 'cancel', variant: discardArm ? 'destructiveOutline' : 'outline', size: 'sm', onClick: () => guardDirty(() => { setEditing(null); setEditInitial(null); setView('preview') }) }, discardArm ? t('manage.discardChanges') : t('manage.cancel')),
          h(Button, { key: 'save', variant: 'default', size: 'sm', disabled: !draftValid, onClick: saveDraft }, t('manage.save'))
        )
      )
    : view === 'import'
      ? h('main', { key: 'import', style: S.rightPane },
          h('div', { key: 'ih', style: S.rightHead },
            h('h3', { key: 't', style: { fontSize: '1rem', fontWeight: 600, margin: 0, color: 'var(--foreground)' } }, t('manage.importTitle')),
            h('p', { key: 'd', style: { fontSize: '0.75rem', margin: 0, color: 'var(--ui-text-tertiary)' } }, t('manage.importDesc'))
          ),
          h('div', { key: 'im', style: S.rightMain },
            h('div', { key: 'bar', style: { ...ROW, justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', flexShrink: 0 } },
              h(SegmentedControl, { key: 'seg', value: importMode, onChange: setImportMode, sizing: 'content', options: [{ id: 'merge', label: t('manage.importModeMerge') }, { id: 'overwrite', label: t('manage.importModeOverwrite') }] }),
              h('div', { key: 'files', style: { ...ROW, gap: '8px' } },
                h('input', { key: 'file', ref: fileInputRef, type: 'file', accept: '.json,application/json', style: { display: 'none' }, onChange: ev => { const f = ev.target.files?.[0]; ev.target.value = ''; if (!f) return; const r = new FileReader(); r.onload = () => { if (typeof r.result === 'string') setImportText(r.result) }; r.readAsText(f) } }),
                h(Button, { key: 'pick', variant: 'outline', size: 'xs', onClick: () => fileInputRef.current?.click() }, h(Codicon, { key: 'i', name: 'folder-opened', size: '0.75rem' }), t('manage.chooseFile'))
              )
            ),
            h('p', { key: 'mdesc', style: { fontSize: '0.75rem', margin: 0, color: 'var(--ui-text-tertiary)', flexShrink: 0 } }, importMode === 'overwrite' ? t('manage.importModeOverwriteDesc') : t('manage.importModeMergeDesc')),
            h(Textarea, { key: 'box', value: importText, onChange: e => setImportText(e.target.value), placeholder: t('manage.importPh'), style: { ...S.monoTa, minHeight: '200px', fontSize: '0.78rem', lineHeight: 1.6 } }),
            importSummary ? h('div', {
              key: 'sum',
              style: { fontSize: '0.75rem', color: importSummary.valid ? 'var(--primary)' : 'var(--destructive, #ef4444)', flexShrink: 0 }
            }, importSummary.valid
              ? t('manage.importSummaryValid').replace('{total}', String(importSummary.total)).replace('{added}', String(importSummary.added)).replace('{existing}', String(importSummary.existing))
              : t('manage.importSummaryInvalid')
            ) : null
          ),
          h('div', { key: 'if', style: { ...S.rightFoot, justifyContent: 'flex-end' } },
            h(Button, { key: 'cancel', variant: 'outline', size: 'sm', onClick: () => setView('preview') }, t('manage.cancel')),
            h(Button, { key: 'go', variant: 'default', size: 'sm', disabled: !importSummary?.valid, onClick: () => importFrom(importText, importMode === 'overwrite') }, importMode === 'overwrite' ? t('manage.importOverwrite') : t('manage.importMerge'))
          )
        )
      : selected
        ? h('main', { key: 'detail', style: S.rightPane },
            h('div', { key: 'dh', style: S.rightHead },
              h('div', { key: 'top', style: { ...ROW, justifyContent: 'space-between', gap: '12px', minWidth: 0 } },
                h('div', { key: 'tl', style: { ...ROW, gap: '8px', minWidth: 0, flex: 1 } },
                  h('h3', { key: 'title', style: { margin: 0, fontSize: '1.05rem', fontWeight: 600, letterSpacing: '-0.01em', ...TRUNC, color: selected.enabled === false ? 'color-mix(in srgb, var(--ui-text-tertiary) 68%, transparent)' : 'var(--foreground)' } }, selected.label),
                  selected.pinned ? h(Badge, { key: 'pb', variant: 'default', size: 'xs' }, t('manage.pinnedBadge')) : null
                ),
                h('div', { key: 'tr', style: { ...ROW, gap: '6px', flexShrink: 0 } },
                  h(Button, { key: 'ed', variant: 'outline', size: 'xs', onClick: () => openEdit(selected) }, h(Codicon, { key: 'i', name: 'edit', size: '0.75rem' }), t('manage.edit')),
                  h(Button, { key: 'dup', variant: 'ghost', size: 'xs', title: t('manage.duplicate'), onClick: () => dispatch({ type: 'duplicate', id: selected.id }) }, h(Codicon, { key: 'i', name: 'files', size: '0.75rem' })),
                  h(Button, { key: 'pinbtn', variant: selected.pinned ? 'secondary' : 'ghost', size: 'xs', title: selected.pinned ? t('manage.unpin') : t('manage.pin'), onClick: () => dispatch({ type: 'pin', id: selected.id }) },
                    h(Codicon, { key: 'i', name: selected.pinned ? 'pinned' : 'pin', size: '0.75rem', style: selected.pinned ? { color: 'var(--primary)' } : null })
                  ),
                  h('label', { key: 'en', style: { display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer', padding: '0 4px' }, title: t('manage.toggleLabel') },
                    h(Switch, { key: 'sw', size: 'xs', checked: selected.enabled !== false, onCheckedChange: () => dispatch({ type: 'toggle', id: selected.id }) })
                  ),
                  h(Button, {
                    key: 'del', variant: pendingDel === selected.id ? 'destructiveOutline' : 'ghost', size: 'xs',
                    title: t('manage.del'),
                    style: pendingDel === selected.id ? null : { color: 'var(--ui-text-tertiary)' },
                    onClick: () => dispatch({ type: pendingDel === selected.id ? 'delete' : 'arm-delete', id: selected.id })
                  }, h(Codicon, { key: 'i', name: 'trash', size: '0.75rem' }), pendingDel === selected.id ? t('manage.confirmDel') : null)
                )
              ),
              selected.description ? h('p', { key: 'desc', style: { margin: 0, fontSize: '0.78rem', lineHeight: 1.5, color: 'var(--ui-text-secondary)' } }, selected.description) : null,
              (selected.tags || []).length > 0 ? h('div', { key: 'tags', style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '2px' } },
                ...selected.tags.map(tag => h('button', {
                  key: tag, type: 'button',
                  style: tagFilter === tag ? { ...S.tagChip, ...S.tagChipOn } : S.tagChip,
                  onClick: () => setTagFilter(tagFilter === tag ? null : tag)
                }, `#${tag}`))
              ) : null
            ),
            h('div', { key: 'dm', style: S.rightMain },
              h('div', { key: 'subbar', style: { ...ROW, justifyContent: 'space-between', gap: '10px', flexShrink: 0, flexWrap: 'wrap' } },
                h('div', { key: 'meta', style: { ...ROW, gap: '6px', flexWrap: 'wrap' } },
                  h('span', { key: 'cl', style: S.formLabel }, t('manage.contentLabel')),
                  h('span', { key: 'stats', style: { fontSize: '0.7rem', color: 'var(--ui-text-tertiary)' } }, `${selected.text.length} ${t('manage.charsUnit')} · ${selected.text.split('\n').length} ${t('manage.linesUnit')}`),
                  ...selectedVars.map(v => h('span', { key: `v-${v}`, style: { ...S.tokBuiltin, fontSize: '0.66rem' } }, `{{${v}}}`)),
                  ...selectedSlots.map(s => h('span', { key: `s-${s}`, style: { ...S.tokSlot, fontSize: '0.66rem' } }, `{{${s}}}`))
                ),
                h('div', { key: 'acts', style: { ...ROW, gap: '6px' } },
                  selectedVars.length > 0 ? h(Button, { key: 'sim', variant: simulateExpand ? 'secondary' : 'ghost', size: 'xs', onClick: () => setSimulateExpand(!simulateExpand) }, t('manage.simulateExpand')) : null,
                  h(SegmentedControl, { key: 'pm', value: previewMode, onChange: setPreviewMode, sizing: 'content', options: [{ id: 'source', label: t('manage.modeSource') }, { id: 'markdown', label: t('manage.modePreview') }] }),
                  h(Button, { key: 'cp', variant: 'ghost', size: 'xs', onClick: () => void expandAndCopySnippet(selected, openSid, t) }, h(Codicon, { key: 'i', name: 'copy', size: '0.75rem' }), t('manage.copy'))
                )
              ),
              h('div', { key: 'card', style: { ...S.card, cursor: 'text' }, title: t('manage.dblClickEditHint'), onDoubleClick: () => openEdit(selected) },
                previewMode === 'markdown' && typeof Streamdown === 'function'
                  ? h('div', { style: S.prose }, h(Streamdown, { mode: 'static', controls: false, parseIncompleteMarkdown: false }, previewText))
                  : h('pre', { style: S.pre }, simulateExpand ? previewText : renderTextWithTokenPills(previewText))
              )
            ),
            h('div', { key: 'df', style: S.rightFoot },
              h(Button, { key: 'ins', variant: 'default', size: 'sm', disabled: selected.enabled === false, onClick: () => void insertSnippet(selected) }, h(Codicon, { key: 'i', name: 'arrow-right', size: '0.8rem' }), t('manage.insert')),
              h(Button, { key: 'snd', variant: 'outline', size: 'sm', disabled: selected.enabled === false, onClick: () => void submitSnippet(selected) }, h(Codicon, { key: 'i', name: 'send', size: '0.78rem' }), t('manage.sendNow')),
              h('span', { key: 'dhint', style: { fontSize: '0.7rem', color: 'var(--ui-text-tertiary)', marginLeft: 'auto' } }, t('manage.dblClickEditHint'))
            )
          )
        : h('main', { key: 'empty', style: { ...S.rightPane, justifyContent: 'center', alignItems: 'center', padding: '24px' } },
            h(EmptyState, { title: t('manage.placeholderTitle'), description: t('manage.placeholderDesc') })
          )

  return h(Dialog, {
    open: true,
    onOpenChange: o => { if (!o) { if (isEditDirty) guardDirty(() => $managerOpen.set(false)); else $managerOpen.set(false) } }
  },
    h(DialogContent, {
      style: S.dialog,
      bodyClassName: 'overflow-hidden p-0 flex flex-1 flex-col h-full gap-0',
      onOpenAutoFocus: e => e.preventDefault(),
      onEscapeKeyDown: e => {
        if (view === 'edit') { e.preventDefault(); guardDirty(() => { setEditing(null); setEditInitial(null); setView('preview') }) }
        else if (view === 'import') { e.preventDefault(); setView('preview') }
      }
    },
      h('div', {
        style: S.root,
        onKeyDown: e => {
          if (isImeComposing(e)) return
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); searchInputRef.current?.focus(); return }
          const tag = e.target?.tagName?.toLowerCase()
          const inField = tag === 'input' || tag === 'textarea' || e.target?.isContentEditable
          if (inField || view !== 'preview' || selectMode) return
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (filtered.length === 0) return
            e.preventDefault()
            const curIdx = filtered.findIndex(s => s.id === selectedId)
            const nextIdx = e.key === 'ArrowDown' ? (curIdx + 1) % filtered.length : (curIdx <= 0 ? filtered.length - 1 : curIdx - 1)
            const nextSn = filtered[nextIdx]
            if (nextSn) { setSelectedId(nextSn.id); scrollToSnippet(nextSn.id) }
          } else if (e.key.toLowerCase() === 'e' && !e.metaKey && !e.ctrlKey && !e.altKey && selected) {
            e.preventDefault(); openEdit(selected)
          } else if (isImeSafeEnter(e) && selected) {
            e.preventDefault()
            if (e.metaKey || e.ctrlKey) void submitSnippet(selected)
            else void insertSnippet(selected)
          }
        }
      },
        h('header', { key: 'header', style: S.topHeader },
          h('div', { key: 'left', style: { ...ROW, gap: '10px', minWidth: 0 } },
            h(Codicon, { key: 'ic', name: 'sparkle', size: '1rem', style: { color: 'var(--primary)', flexShrink: 0 } }),
            h(DialogTitle, { key: 'ttl', style: { fontSize: '1rem', fontWeight: 600 } }, t('manage.title')),
            h(Badge, { key: 'cnt', variant: 'muted' }, `${t('manage.countTotal')} ${list.length} · ${t('manage.countEnabled')} ${enabledCount}`),
            h(DialogDescription, { key: 'desc', className: 'sr-only' }, t('manage.desc'))
          ),
          h('div', { key: 'right', style: { ...ROW, gap: '8px', flexShrink: 0 } },
            fileSyncSupported ? h('button', {
              key: 'sync', type: 'button', title: t('manage.syncTip'),
              style: { ...S.shortcutBtn, cursor: 'pointer', borderColor: fileSyncOn ? 'var(--primary)' : undefined, color: fileSyncOn ? 'var(--primary)' : 'var(--ui-text-tertiary)' },
              onClick: () => void toggleFileSync(t)
            },
              h('span', { key: 'dot', style: { width: '6px', height: '6px', borderRadius: '999px', background: fileSyncOn ? 'var(--primary)' : 'var(--ui-text-tertiary)', opacity: fileSyncOn ? 1 : 0.45 } }),
              h('span', { key: 'sl' }, fileSyncOn ? t('manage.syncOn') : t('manage.syncOff'))
            ) : null,
            h('button', {
              key: 'shortcut', type: 'button', title: t('manage.shortcutTip'),
              style: { ...S.shortcutBtn, cursor: canOpenKb ? 'pointer' : 'default' },
              onClick: () => { if (canOpenKb) guardDirty(() => { $managerOpen.set(false); pluginRunAction('keybinds.openPanel') }) }
            },
              h('span', { key: 'sl' }, t('manage.shortcutLabel')),
              quickKeys.length > 0 && typeof KbdGroup === 'function'
                ? h(KbdGroup, { key: 'kbd', keys: quickKeys, size: 'sm', variant: 'ghost' })
                : h('span', { key: 'fb', style: { color: 'var(--ui-text-secondary)', fontWeight: 500 } }, quickKeys.length > 0 ? quickKeys.join('+') : t('manage.shortcutUnbound'))
            ),
            h(Button, { key: 'new', variant: 'default', size: 'sm', onClick: () => startNew('') }, h(Codicon, { key: 'i', name: 'add', size: '0.8rem' }), t('manage.add'))
          )
        ),
        h('div', { key: 'split', style: S.split },
          h('aside', { key: 'left', style: S.leftPane },
            selectMode
              ? h('div', { key: 'bctrl', style: { ...S.leftCtrl, borderBottom: BORDER_T } },
                  h('div', { key: 'br', style: { ...ROW, justifyContent: 'space-between', gap: '8px' } },
                    h('span', { key: 'cnt', style: { fontSize: '0.78rem', fontWeight: 500, color: 'var(--foreground)' } }, `${t('manage.selectedCount')} ${checkedIds.size}`),
                    h('div', { key: 'ba', style: { ...ROW, gap: '6px' } },
                      h(Button, { key: 'all', variant: 'ghost', size: 'xs', disabled: filtered.length === 0, onClick: () => setCheckedIds(allChecked ? new Set() : new Set(filtered.map(s => s.id))) }, allChecked ? t('manage.unselectAll') : t('manage.selectAll')),
                      h(Button, { key: 'done', variant: 'outline', size: 'xs', onClick: () => { setSelectMode(false); setCheckedIds(new Set()); setBatchArm(false); setBatchTagOpen(false) } }, t('manage.cancelSelect'))
                    )
                  )
                )
              : h('div', { key: 'controls', style: S.leftCtrl },
                  h(SearchField, { key: 'search', variant: 'box', value: search, onChange: setSearch, placeholder: t('manage.searchPh'), inputRef: searchInputRef, escapeClears: true }),
                  h(SegmentedControl, { key: 'status', value: statusFilter, onChange: setStatusFilter, sizing: 'equal', className: 'w-full', options: [{ id: 'all', label: t('manage.statusAll') }, { id: 'enabled', label: t('manage.statusEnabled') }, { id: 'disabled', label: t('manage.statusDisabled') }, { id: 'unused', label: t('manage.statusUnused') }] }),
                  allTags.length > 0 ? h('div', { key: 'tags', style: S.tagBar }, ...allTags.map(tag => h('button', { key: tag, type: 'button', style: tagFilter === tag ? { ...S.tagChip, ...S.tagChipOn } : S.tagChip, onClick: () => setTagFilter(tagFilter === tag ? null : tag) }, `#${tag}`))) : null,
                  !dragEnabled && list.length > 1 ? h('div', { key: 'dh', style: { fontSize: '0.68rem', color: 'var(--ui-text-tertiary)' } }, t('manage.dragDisabledHint')) : null
                ),
            h('div', { key: 'list', ref: listRef, className: 'scroll-fade-y', style: S.leftList },
              list.length === 0
                ? h(EmptyState, { key: 'empty', title: t('manage.emptyTitle'), description: t('manage.emptyDesc'), action: h(Button, { variant: 'outline', size: 'sm', onClick: () => startNew('') }, t('manage.add')) })
                : filtered.length === 0
                  ? h(EmptyState, { key: 'nomatch', title: t('manage.noMatchTitle'), description: t('manage.noMatchDesc'), action: h(Button, { variant: 'outline', size: 'sm', onClick: () => { setSearch(''); setTagFilter(null); setStatusFilter('all') } }, t('manage.resetFilters')) })
                  : filtered.map((sn, i) => h(SnippetRow, {
                      key: sn.id, snippet: sn, listRef, index: i, dispatch, t,
                      selected: sn.id === selectedId && view !== 'import', canDrag: dragEnabled,
                      selectMode, checked: checkedIds.has(sn.id), onToggleCheck
                    }))
            ),
            h('div', { key: 'lfooter', style: S.leftFoot }, ...(selectMode ? (
              batchTagOpen
                ? [
                    h(Input, {
                      key: 'bti', value: batchTagVal, placeholder: t('manage.batchTagPh'), autoFocus: true,
                      style: { flex: 1, minWidth: '80px', height: '28px', fontSize: '0.75rem' },
                      onChange: e => setBatchTagVal(e.target.value),
                      onKeyDown: e => { if (isImeSafeEnter(e)) { e.preventDefault(); dispatch({ type: 'batch-tag', tag: batchTagVal }) } else if (e.key === 'Escape') { e.stopPropagation(); setBatchTagOpen(false) } }
                    }),
                    h(Button, { key: 'btok', variant: 'default', size: 'xs', disabled: !batchTagVal.trim(), onClick: () => dispatch({ type: 'batch-tag', tag: batchTagVal }) }, t('manage.batchTagApply')),
                    h(Button, { key: 'btc', variant: 'ghost', size: 'xs', onClick: () => { setBatchTagOpen(false); setBatchTagVal('') } }, t('manage.cancel'))
                  ]
                : [
                    h(Button, { key: 'en', variant: 'ghost', size: 'xs', disabled: checkedIds.size === 0, onClick: () => dispatch({ type: 'batch-toggle', enabled: true }) }, t('manage.enableSelected')),
                    h(Button, { key: 'dis', variant: 'ghost', size: 'xs', disabled: checkedIds.size === 0, onClick: () => dispatch({ type: 'batch-toggle', enabled: false }) }, t('manage.disableSelected')),
                    h(Button, { key: 'tag', variant: 'ghost', size: 'xs', disabled: checkedIds.size === 0, onClick: () => setBatchTagOpen(true) }, t('manage.batchAddTag')),
                    h(Button, { key: 'del', variant: batchArm ? 'destructiveOutline' : 'ghost', size: 'xs', style: { marginLeft: 'auto' }, disabled: checkedIds.size === 0, onClick: () => dispatch({ type: batchArm ? 'batch-delete' : 'arm-batch-delete' }) }, batchArm ? t('manage.batchConfirmDel') : t('manage.batchDelete'))
                  ]
            ) : [
              h(Button, { key: 'sel', variant: 'ghost', size: 'xs', disabled: list.length === 0, onClick: () => { setSelectMode(true); setCheckedIds(new Set()); setBatchArm(false); setPendingDel(null) } }, h(Codicon, { key: 'i', name: 'checklist', size: '0.78rem' }), t('manage.select')),
              h('span', { key: 'sp', style: { flex: 1 } }),
              h(Button, { key: 'imp', variant: 'ghost', size: 'xs', onClick: () => guardDirty(() => { setImportText(''); setImportMode('merge'); setView('import') }) }, h(Codicon, { key: 'i', name: 'cloud-download', size: '0.78rem' }), t('manage.import')),
              h(Button, { key: 'expcp', variant: 'ghost', size: 'xs', title: t('manage.copyJson'), disabled: list.length === 0, onClick: () => void exportCopy() }, h(Codicon, { key: 'i', name: 'copy', size: '0.76rem' }), t('manage.export')),
              h(Button, { key: 'expdl', variant: 'ghost', size: 'xs', title: t('manage.downloadJson'), disabled: list.length === 0, onClick: exportDownload }, h(Codicon, { key: 'i', name: 'desktop-download', size: '0.78rem' }))
            ]))
          ),
          rightPane
        )
      )
    )
  )
}

function SnippetsComposerHost() {
  const hostRef = useRef(null)
  const claimed = useComposerHostClaim(hostRef)
  return h('span', { ref: hostRef, style: { display: 'contents' } }, h(ManagerDialog, { key: 'mgr', claimed }), h(QuickPicker, { key: 'qp', claimed }))
}

// ── Plugin Entry Point ────────────────────────────────────────────────────
export default {
  id: ID,
  name: 'Prompt Snippets',
  description: 'Prompt snippet library for Hermes Desktop: official `/` drawer-matched quick-picker (Ctrl+S), 80% Master-Detail manager with template variables, Markdown preview, drag reordering, #tag search, and right-click save.',
  register(ctx) {
    store = ctx.storage
    cachedStore = null
    cachedSnippets = null
    pluginOs = ctx.os || null
    pluginFiles = ctx.files || null
    pluginRunAction = typeof ctx.runAction === 'function' ? ctx.runAction : null
    lastSyncedMtime = 0
    $fileSyncEnabled.set(Boolean(store?.get?.(FILE_SYNC_KEY, false) && canUseFileSync()))
    if ($fileSyncEnabled.get()) void syncFromFileIfNewer({ notify: false })

    const disposeI18n = ctx.i18n.register(LOCALES)
    const ti18n = ctx.i18n.t
    ti18nStatic = ti18n

    const registerStatic = () => {
      ctx.register({ id: 'my-snippets-menu-row', area: COMPOSER_AREAS.attachments, data: { label: ti18n('menu.label'), icon: 'wand', run: () => openManagerView() } })
      ctx.register({ id: 'open-my-snippets', area: PALETTE_AREA, data: { id: KEYBIND_ACTION_ID, action: KEYBIND_ACTION_ID, label: ti18n('menu.label'), keywords: ['snippet', 'snippets', '片段', '提示词', 'prompt'], run: () => openManagerView() } })
      ctx.register({ id: 'my-snippets-keybind', area: KEYBINDS_AREA, data: { id: KEYBIND_ACTION_ID, category: 'composer', defaults: DEFAULT_QUICK_KEYBINDS, label: ti18n('menu.label'), run: () => handleQuickShortcut() } })
      if (COMPOSER_AREAS.contextMenu) {
        ctx.register({
          id: 'save-selection-as-snippet',
          area: COMPOSER_AREAS.contextMenu,
          data: {
            items: context => {
              const sel = typeof context?.selection === 'string' ? context.selection.trim() : ''
              return sel ? [{ label: ti18n('menu.saveSelection'), onSelect: () => openManagerView({ initialNewText: sel }) }] : []
            }
          }
        })
      }
    }

    registerStatic()
    ctx.register({ id: 'snippets-manager-host', area: COMPOSER_AREAS.top, render: () => jsx(SnippetsComposerHost, {}) })

    let lastLang = typeof document !== 'undefined' ? document.documentElement.lang : ''
    const langObserver = typeof MutationObserver !== 'undefined' && typeof document !== 'undefined'
      ? new MutationObserver(() => { const l = document.documentElement.lang; if (l && l !== lastLang) { lastLang = l; registerStatic() } })
      : null
    langObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })

    ctx.onDispose?.(() => {
      langObserver?.disconnect()
      store = cachedStore = cachedSnippets = pluginOs = pluginFiles = pluginRunAction = activeEditSave = ti18nStatic = openSid = null
      lastSyncedMtime = 0
      $activeHostKey.set(null); $pendingNewText.set(null); $pendingEditId.set(null); $fileSyncEnabled.set(false)
      $quickOpen.set(false); $managerOpen.set(false); $dragState.set(null)
      mountedHosts.clear()
      if (typeof document !== 'undefined') delete document.body.dataset.snippetsCommitting
      disposeI18n?.()
    })
  }
}
