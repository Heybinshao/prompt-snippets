/**
 * Prompt Snippets v2.0.0 — custom composer prompt snippets for Hermes Desktop.
 *
 * Highlights:
 *   - 80vw × 80vh Master-Detail manager dialog with symmetric 24px/20px spacing,
 *     CRAP hierarchy, official SDK primitives (SearchField / Badge / Checkbox /
 *     Switch / SegmentedControl / EmptyState / Streamdown), source/markdown
 *     preview toggle, duplicate, file + clipboard import/export, undoable delete.
 *   - Official `/` slash-drawer QuickPicker: exact 20rem glassy rounded-2xl
 *     composerPanelCard surface (no arrow, border-border/65, backdrop-blur,
 *     shadow-nous, compact px-2 py-1 rows), IME-safe Enter, multi-term + #tag
 *     search, relevance ranking, and pin priority.
 *   - Lightweight client-side template variables: {{draft}}, {{clipboard}},
 *     {{date}}, {{time}}, {{datetime}}.
 *   - Composer right-click context menu ("Save as Snippet") when text is selected.
 *   - 100% SDK-only (useComposerSession, host.composer, isSubmitEnter,
 *     writeClipboardText) — zero app DOM probing, zero backend, zero build step.
 */
import {
  Badge,
  Button,
  Checkbox,
  Codicon,
  COMPOSER_AREAS,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  EmptyState,
  Input,
  isSubmitEnter,
  KbdGroup,
  KEYBINDS_AREA,
  PALETTE_AREA,
  Popover,
  PopoverContent,
  PopoverTrigger,
  randomUuid,
  SearchField,
  SegmentedControl,
  Streamdown,
  Switch,
  Textarea,
  atom,
  host,
  useComposerSession,
  usePluginI18n,
  useValue,
  writeClipboardText
} from '@hermes/plugin-sdk'
import { jsx, jsxs } from 'react/jsx-runtime'
import { useEffect, useMemo, useRef, useState } from 'react'

const STORAGE_KEY = 'snippets-v1'
const ID = 'prompt-snippets'
const ARM_DELETE_TIMEOUT_MS = 3500
const UNDO_TOAST_MS = 8000

// ── i18n locale bundles (follows app language: locale → en → key) ─────────
const LOCALES = {
  en: {
    menu: { label: 'My Snippets', saveSelection: 'Save as Snippet' },
    manage: {
      title: 'My Snippets',
      desc: 'Manage, search, and insert your reusable prompt snippets.',
      countTotal: 'total',
      countEnabled: 'enabled',
      shortcutLabel: 'Quick picker',
      shortcutUnbound: 'Unbound',
      shortcutTip: 'Click to customize shortcut in Settings → Keyboard Shortcuts',
      add: 'New Snippet',
      emptyTitle: 'No snippets yet',
      emptyDesc: 'Create your first reusable prompt snippet to insert anywhere.',
      noMatchTitle: 'No matching snippets',
      noMatchDesc: 'Try a different keyword, #tag, or status filter.',
      resetFilters: 'Reset filters',
      searchPh: 'Search name, #tag, or content…',
      statusAll: 'All',
      statusEnabled: 'Enabled',
      statusDisabled: 'Disabled',
      editTitle: 'Edit Snippet',
      addTitle: 'New Snippet',
      formDesc: 'Name and content are required. Click a variable chip below to insert it.',
      fieldLabel: 'Name *',
      fieldLabelPh: 'e.g. Code review — strict mode',
      fieldDesc: 'Description (optional)',
      fieldDescPh: 'One line explaining when to use this snippet',
      fieldTags: 'Tags (optional, comma-separated)',
      fieldTagsPh: 'e.g. coding, review',
      fieldText: 'Prompt content *',
      fieldTextPh: 'Write the prompt text to insert into the composer…',
      varsLabel: 'Variables:',
      varDraftTip: 'Wraps current composer draft',
      varClipTip: 'Inserts clipboard text',
      varDateTip: 'Current date (YYYY-MM-DD)',
      varTimeTip: 'Current time (HH:mm)',
      formHint: '⌘S / ⌘↵ to save · Esc to cancel',
      unsavedWarn: 'You have unsaved changes. Click again to discard.',
      discardChanges: 'Discard changes',
      cancel: 'Cancel',
      save: 'Save',
      placeholderTitle: 'Select a snippet',
      placeholderDesc: 'Choose a snippet on the left to preview, edit, or insert.',
      contentLabel: 'Prompt content',
      modeSource: 'Source',
      modePreview: 'Preview',
      charsUnit: 'chars',
      linesUnit: 'lines',
      insert: 'Insert to Composer',
      edit: 'Edit',
      duplicate: 'Duplicate',
      copySuffix: ' (Copy)',
      del: 'Delete',
      confirmDel: 'Confirm delete',
      pin: 'Pin to top',
      unpin: 'Unpin',
      pinnedBadge: 'Pinned',
      on: 'Enabled',
      off: 'Disabled',
      toggleLabel: 'Enable or disable this snippet',
      import: 'Import',
      export: 'Export',
      downloadJson: 'Download .json',
      chooseFile: 'Choose .json file',
      importTitle: 'Import Snippets',
      importDesc: 'Paste an exported JSON array or load a .json backup file.',
      importPh: 'Paste an exported JSON array…',
      importMerge: 'Merge import',
      importOverwrite: 'Overwrite import',
      importModeMerge: 'Merge',
      importModeOverwrite: 'Overwrite',
      importModeMergeDesc: 'Keep local versions when ids already exist; only append new snippets.',
      importModeOverwriteDesc: 'Replace matching ids with imported content and append new snippets.',
      importOverwriteDone: 'Overwrite imported',
      importUpdatedUnit: 'updated',
      importUpdatedNone: 'No content changes',
      copy: 'Copy',
      copied: 'Copied to clipboard',
      select: 'Batch',
      selectAll: 'Select all',
      unselectAll: 'Clear',
      cancelSelect: 'Done',
      selectedCount: 'selected',
      batchDelete: 'Delete',
      batchConfirmDel: 'Confirm delete',
      batchDeleted: 'snippets deleted',
      singleDeleted: 'Snippet deleted',
      enableSelected: 'Enable',
      disableSelected: 'Disable',
      undo: 'Undo',
      undone: 'Restored'
    },
    quick: {
      filterPh: 'Filter by keyword or #tag…',
      manage: 'Manage',
      empty: 'No matching snippets',
      previewLabel: 'Preview',
      hints: '↑↓ Move · ↵ Insert · ⌥↵ Inline · ⇧↵ Copy · Esc Close'
    },
    row: { dragHint: 'Drag to reorder' },
    notify: {
      insertFailed: 'Insert failed: composer unavailable',
      insertDisabled: 'Snippet is disabled — enable it first',
      corrupted: 'Snippet data corrupted — reset to empty',
      importBad: 'Import failed: not a valid snippets JSON array',
      importDone: 'Imported',
      importUnit: 'new snippets',
      importNone: 'Nothing new to import',
      exportDone: 'Exported JSON to clipboard',
      exportEmpty: 'No snippets to export',
      exportFailed: 'Clipboard copy failed',
      downloaded: 'Backup .json downloaded',
      duplicated: 'Snippet duplicated',
      clipboardUnavailable: 'Could not read clipboard for {{clipboard}} — inserted empty'
    }
  },
  zh: {
    menu: { label: '我的片段', saveSelection: '存为提示词片段' },
    manage: {
      title: '我的片段',
      desc: '集中管理、检索和插入你的常用提示词片段。',
      countTotal: '共',
      countEnabled: '已启用',
      shortcutLabel: '快捷呼出',
      shortcutUnbound: '未绑定',
      shortcutTip: '点击前往 设置 → 键盘快捷键 自定义键位',
      add: '新增片段',
      emptyTitle: '还没有提示词片段',
      emptyDesc: '创建你的第一条可复用提示词，随时通过快捷键一键插入。',
      noMatchTitle: '没有匹配的片段',
      noMatchDesc: '试试更换关键词、#标签或状态筛选条件。',
      resetFilters: '重置筛选',
      searchPh: '搜索名称、#标签或正文…',
      statusAll: '全部',
      statusEnabled: '已启用',
      statusDisabled: '已停用',
      editTitle: '编辑片段',
      addTitle: '新增片段',
      formDesc: '名称和正文必填。点击下方变量标签可直接插入动态占位符。',
      fieldLabel: '名称 *',
      fieldLabelPh: '如：代码审查 · 严格模式',
      fieldDesc: '描述（可选）',
      fieldDescPh: '一句话说明适用场景',
      fieldTags: '标签（可选，逗号分隔）',
      fieldTagsPh: '如：写作, 审查',
      fieldText: '提示词正文 *',
      fieldTextPh: '编写插入到输入框的完整提示词…',
      varsLabel: '动态变量：',
      varDraftTip: '包裹输入框当前草稿',
      varClipTip: '自动填入剪贴板内容',
      varDateTip: '当前日期 (YYYY-MM-DD)',
      varTimeTip: '当前时间 (HH:mm)',
      formHint: '⌘S / ⌘↵ 保存 · Esc 取消',
      unsavedWarn: '当前有未保存修改，再点一次放弃更改。',
      discardChanges: '放弃更改',
      cancel: '取消',
      save: '保存',
      placeholderTitle: '选择一个片段',
      placeholderDesc: '在左侧点选任意片段即可预览正文、编辑或插入输入框。',
      contentLabel: '提示词正文',
      modeSource: '源码',
      modePreview: '预览',
      charsUnit: '字',
      linesUnit: '行',
      insert: '插入输入框',
      edit: '编辑',
      duplicate: '复制一份',
      copySuffix: ' (副本)',
      del: '删除',
      confirmDel: '确认删除',
      pin: '置顶',
      unpin: '取消置顶',
      pinnedBadge: '置顶',
      on: '已启用',
      off: '已停用',
      toggleLabel: '启用或停用该片段',
      import: '导入',
      export: '导出',
      downloadJson: '下载 .json',
      chooseFile: '选择 .json 文件',
      importTitle: '导入片段',
      importDesc: '粘贴导出的 JSON 数组，或直接加载本地 .json 备份文件。',
      importPh: '粘贴导出的 JSON 数组…',
      importMerge: '合并导入',
      importOverwrite: '覆盖导入',
      importModeMerge: '合并',
      importModeOverwrite: '覆盖',
      importModeMergeDesc: '保留本地已有 ID 的改动，仅追加新片段。',
      importModeOverwriteDesc: '用导入内容替换相同 ID 的片段，并追加新片段。',
      importOverwriteDone: '已覆盖导入',
      importUpdatedUnit: '条已更新',
      importUpdatedNone: '内容一致，无改动',
      copy: '复制',
      copied: '已复制到剪贴板',
      select: '批量管理',
      selectAll: '全选',
      unselectAll: '取消全选',
      cancelSelect: '完成',
      selectedCount: '已选',
      batchDelete: '删除所选',
      batchConfirmDel: '确认删除',
      batchDeleted: '条片段已删除',
      singleDeleted: '片段已删除',
      enableSelected: '启用',
      disableSelected: '停用',
      undo: '撤销',
      undone: '已撤销恢复'
    },
    quick: {
      filterPh: '输入关键词或 #标签 过滤…',
      manage: '管理',
      empty: '没有匹配的片段',
      previewLabel: '预览',
      hints: '↑↓ 选择 · ↵ 插入 · ⌥↵ 行内插入 · ⇧↵ 复制 · Esc 关闭'
    },
    row: { dragHint: '拖动排序' },
    notify: {
      insertFailed: '插入失败：输入框不可用',
      insertDisabled: '该片段已停用，请先启用',
      corrupted: '片段数据损坏，已重置为空',
      importBad: '导入失败：不是有效的片段 JSON 数组',
      importDone: '已导入',
      importUnit: '条新片段',
      importNone: '没有可导入的新片段',
      exportDone: '已导出 JSON 到剪贴板',
      exportEmpty: '没有可导出的片段',
      exportFailed: '复制失败',
      downloaded: '已下载 .json 备份文件',
      duplicated: '已复制一份新片段',
      clipboardUnavailable: '无法读取剪贴板，{{clipboard}} 已按空文本插入'
    }
  },
  'zh-hant': {
    menu: { label: '我的片段', saveSelection: '存為提示詞片段' },
    manage: {
      title: '我的片段',
      desc: '集中管理、檢索與插入你的常用提示詞片段。',
      countTotal: '共',
      countEnabled: '已啟用',
      shortcutLabel: '快捷呼出',
      shortcutUnbound: '未綁定',
      shortcutTip: '點擊前往 設定 → 鍵盤快速鍵 自訂鍵位',
      add: '新增片段',
      emptyTitle: '還沒有提示詞片段',
      emptyDesc: '建立你的第一條可重複使用提示詞，隨時透過快捷鍵一鍵插入。',
      noMatchTitle: '沒有符合的片段',
      noMatchDesc: '試試更換關鍵字、#標籤或狀態篩選條件。',
      resetFilters: '重設篩選',
      searchPh: '搜尋名稱、#標籤或正文…',
      statusAll: '全部',
      statusEnabled: '已啟用',
      statusDisabled: '已停用',
      editTitle: '編輯片段',
      addTitle: '新增片段',
      formDesc: '名稱與正文必填。點擊下方變數標籤可直接插入動態佔位符。',
      fieldLabel: '名稱 *',
      fieldLabelPh: '如：代碼審查 · 嚴格模式',
      fieldDesc: '描述（可選）',
      fieldDescPh: '一句話說明適用場景',
      fieldTags: '標籤（可選，逗號分隔）',
      fieldTagsPh: '如：寫作, 審查',
      fieldText: '提示詞正文 *',
      fieldTextPh: '編寫插入到輸入框的完整提示詞…',
      varsLabel: '動態變數：',
      varDraftTip: '包裹輸入框目前草稿',
      varClipTip: '自動填入剪貼簿內容',
      varDateTip: '目前日期 (YYYY-MM-DD)',
      varTimeTip: '目前時間 (HH:mm)',
      formHint: '⌘S / ⌘↵ 儲存 · Esc 取消',
      unsavedWarn: '目前有未儲存修改，再點一次放棄變更。',
      discardChanges: '放棄變更',
      cancel: '取消',
      save: '儲存',
      placeholderTitle: '選擇一個片段',
      placeholderDesc: '在左側點選任意片段即可預覽正文、編輯或插入輸入框。',
      contentLabel: '提示詞正文',
      modeSource: '原始碼',
      modePreview: '預覽',
      charsUnit: '字',
      linesUnit: '行',
      insert: '插入輸入框',
      edit: '編輯',
      duplicate: '複製一份',
      copySuffix: ' (副本)',
      del: '刪除',
      confirmDel: '確認刪除',
      pin: '置頂',
      unpin: '取消置頂',
      pinnedBadge: '置頂',
      on: '已啟用',
      off: '已停用',
      toggleLabel: '啟用或停用該片段',
      import: '匯入',
      export: '匯出',
      downloadJson: '下載 .json',
      chooseFile: '選擇 .json 檔案',
      importTitle: '匯入片段',
      importDesc: '貼上匯出的 JSON 陣列，或直接載入本地 .json 備份檔。',
      importPh: '貼上匯出的 JSON 陣列…',
      importMerge: '合併匯入',
      importOverwrite: '覆蓋匯入',
      importModeMerge: '合併',
      importModeOverwrite: '覆蓋',
      importModeMergeDesc: '保留本地已有 ID 的改動，僅追加新片段。',
      importModeOverwriteDesc: '用匯入內容取代相同 ID 的片段，並追加新片段。',
      importOverwriteDone: '已覆蓋匯入',
      importUpdatedUnit: '條已更新',
      importUpdatedNone: '內容一致，無改動',
      copy: '複製',
      copied: '已複製到剪貼簿',
      select: '批次管理',
      selectAll: '全選',
      unselectAll: '取消全選',
      cancelSelect: '完成',
      selectedCount: '已選',
      batchDelete: '刪除所選',
      batchConfirmDel: '確認刪除',
      batchDeleted: '條片段已刪除',
      singleDeleted: '片段已刪除',
      enableSelected: '啟用',
      disableSelected: '停用',
      undo: '復原',
      undone: '已復原'
    },
    quick: {
      filterPh: '輸入關鍵字或 #標籤 過濾…',
      manage: '管理',
      empty: '沒有符合的片段',
      previewLabel: '預覽',
      hints: '↑↓ 選擇 · ↵ 插入 · ⌥↵ 行內插入 · ⇧↵ 複製 · Esc 關閉'
    },
    row: { dragHint: '拖曳排序' },
    notify: {
      insertFailed: '插入失敗：輸入框不可用',
      insertDisabled: '該片段已停用，請先啟用',
      corrupted: '片段資料損壞，已重設為空',
      importBad: '匯入失敗：不是有效的片段 JSON 陣列',
      importDone: '已匯入',
      importUnit: '條新片段',
      importNone: '沒有可匯入的新片段',
      exportDone: '已匯出 JSON 到剪貼簿',
      exportEmpty: '沒有可匯出的片段',
      exportFailed: '複製失敗',
      downloaded: '已下載 .json 備份檔',
      duplicated: '已複製一份新片段',
      clipboardUnavailable: '無法讀取剪貼簿，{{clipboard}} 已按空文字插入'
    }
  }
}

// ── Data layer (pure functions, immutable, unit-tested) ───────────────────

function makeSnippetId() {
  if (typeof randomUuid === 'function') {
    return `s-${randomUuid()}`
  }
  return `s-${Date.now()}-${Math.floor(Math.random() * 100000)}`
}

export function normalizeTags(input) {
  const arr = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(/[,，]/)
      : []
  const seen = new Set()
  const out = []
  for (const raw of arr) {
    const tag = typeof raw === 'string' ? raw.trim() : ''
    if (tag && !seen.has(tag.toLowerCase())) {
      seen.add(tag.toLowerCase())
      out.push(tag)
    }
  }
  return out
}

export function normalizeSnippet(sn) {
  return {
    id: typeof sn.id === 'string' && sn.id ? sn.id : makeSnippetId(),
    label: sn.label,
    description: typeof sn.description === 'string' ? sn.description : '',
    text: sn.text,
    tags: normalizeTags(sn.tags),
    enabled: sn.enabled !== false,
    pinned: Boolean(sn.pinned),
    useCount: typeof sn.useCount === 'number' && Number.isFinite(sn.useCount) ? sn.useCount : 0,
    lastUsedAt: typeof sn.lastUsedAt === 'number' && Number.isFinite(sn.lastUsedAt) ? sn.lastUsedAt : 0,
    createdAt: typeof sn.createdAt === 'number' && Number.isFinite(sn.createdAt) ? sn.createdAt : 0,
    updatedAt: typeof sn.updatedAt === 'number' && Number.isFinite(sn.updatedAt) ? sn.updatedAt : 0
  }
}

export function addSnippet(list, { label, description = '', text, tags, enabled, pinned = false }, now = Date.now()) {
  const id = makeSnippetId()
  return [
    ...list,
    {
      id,
      label,
      description,
      text,
      tags: normalizeTags(tags),
      enabled: enabled !== false,
      pinned: Boolean(pinned),
      useCount: 0,
      lastUsedAt: 0,
      createdAt: now,
      updatedAt: now
    }
  ]
}

export function updateSnippet(list, id, patch, now = Date.now()) {
  const next = { ...patch, updatedAt: now }
  if ('tags' in next) next.tags = normalizeTags(next.tags)
  return list.map(s => (s.id === id ? { ...s, ...next } : s))
}

export function duplicateSnippet(list, id, copySuffix = ' (Copy)', now = Date.now()) {
  const idx = list.findIndex(s => s.id === id)
  if (idx < 0) return { list, createdId: null }
  const src = list[idx]
  const clone = {
    ...src,
    id: makeSnippetId(),
    label: `${src.label}${copySuffix}`,
    tags: [...(src.tags || [])],
    enabled: true,
    pinned: false,
    useCount: 0,
    lastUsedAt: 0,
    createdAt: now,
    updatedAt: now
  }
  const next = [...list]
  next.splice(idx + 1, 0, clone)
  return { list: next, createdId: clone.id }
}

export function recordSnippetUsage(list, id, now = Date.now()) {
  return list.map(s =>
    s.id === id ? { ...s, useCount: (s.useCount || 0) + 1, lastUsedAt: now } : s
  )
}

function sameBody(a, b) {
  return (
    a.label === b.label &&
    (a.description || '') === (b.description || '') &&
    a.text === b.text &&
    JSON.stringify(a.tags || []) === JSON.stringify(b.tags || []) &&
    (a.enabled !== false) === (b.enabled !== false) &&
    Boolean(a.pinned) === Boolean(b.pinned)
  )
}

export function mergeSnippets(list, incoming, { overwrite = false } = {}) {
  const out = [...list]
  const indexById = new Map(out.map((s, i) => [s.id, i]))
  const updatedIds = new Set()
  const addedIds = new Set()

  for (const sn of incoming) {
    if (!sn || typeof sn.label !== 'string' || typeof sn.text !== 'string') continue
    const incomingId = typeof sn.id === 'string' && sn.id ? sn.id : null

    if (incomingId && indexById.has(incomingId)) {
      if (!overwrite) continue
      const i = indexById.get(incomingId)
      const patch = {
        label: sn.label,
        description: typeof sn.description === 'string' ? sn.description : '',
        text: sn.text,
        tags: normalizeTags(sn.tags)
      }
      if ('enabled' in sn) patch.enabled = sn.enabled !== false
      if ('pinned' in sn) patch.pinned = Boolean(sn.pinned)
      const next = { ...out[i], ...patch, updatedAt: Date.now() }
      if (sameBody(out[i], next)) continue
      out[i] = next
      if (!addedIds.has(incomingId)) updatedIds.add(incomingId)
      continue
    }

    const rec = normalizeSnippet({
      ...sn,
      id: incomingId || makeSnippetId(),
      createdAt: sn.createdAt || Date.now(),
      updatedAt: sn.updatedAt || Date.now()
    })
    indexById.set(rec.id, out.length)
    out.push(rec)
    addedIds.add(rec.id)
  }

  return { list: out, added: addedIds.size, updated: updatedIds.size }
}

export function removeSnippet(list, id) {
  return list.filter(s => s.id !== id)
}

export function reorderSnippet(list, fromId, toId) {
  const from = list.findIndex(s => s.id === fromId)
  const to = list.findIndex(s => s.id === toId)
  if (from < 0 || to < 0 || from === to) return list
  const next = [...list]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

// Parse query into whitespace-separated AND terms, splitting `#tag` filters out.
export function parseQuery(raw) {
  const parts = String(raw || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
  const tagTokens = []
  const textTokens = []
  for (const part of parts) {
    if (part.startsWith('#') && part.length > 1) {
      tagTokens.push(part.slice(1))
    } else {
      textTokens.push(part)
    }
  }
  return { tagTokens, textTokens }
}

export function matchesFilter(sn, rawQuery, tagFilter = null, statusFilter = 'all') {
  if (statusFilter === 'enabled' && sn.enabled === false) return false
  if (statusFilter === 'disabled' && sn.enabled !== false) return false
  const tags = sn.tags || []
  if (tagFilter && !tags.includes(tagFilter)) return false

  const { tagTokens, textTokens } = parseQuery(rawQuery)
  if (tagTokens.length > 0) {
    const lowerTags = tags.map(t => t.toLowerCase())
    for (const tk of tagTokens) {
      if (!lowerTags.some(t => t.includes(tk))) return false
    }
  }
  if (textTokens.length === 0) return true

  const label = (sn.label || '').toLowerCase()
  const desc = (sn.description || '').toLowerCase()
  const text = (sn.text || '').toLowerCase()
  const lowerTags = tags.map(t => t.toLowerCase())

  for (const tk of textTokens) {
    const hit =
      label.includes(tk) ||
      desc.includes(tk) ||
      lowerTags.some(t => t.includes(tk)) ||
      text.includes(tk)
    if (!hit) return false
  }
  return true
}

// Relevance score for QuickPicker ranking (label > tag > description > body).
export function scoreSnippetMatch(sn, rawQuery) {
  const { tagTokens, textTokens } = parseQuery(rawQuery)
  if (tagTokens.length === 0 && textTokens.length === 0) return 0

  const label = (sn.label || '').toLowerCase()
  const desc = (sn.description || '').toLowerCase()
  const text = (sn.text || '').toLowerCase()
  const tags = (sn.tags || []).map(t => t.toLowerCase())
  let score = 0

  for (const tk of tagTokens) {
    if (tags.some(t => t === tk)) score += 45
    else if (tags.some(t => t.startsWith(tk))) score += 30
    else if (tags.some(t => t.includes(tk))) score += 18
  }
  for (const tk of textTokens) {
    if (label === tk) score += 100
    else if (label.startsWith(tk)) score += 60
    else if (label.includes(tk)) score += 40
    else if (tags.some(t => t === tk)) score += 35
    else if (tags.some(t => t.includes(tk))) score += 22
    else if (desc.includes(tk)) score += 15
    else if (text.includes(tk)) score += 5
  }
  return score
}

export function rankQuickSnippets(list, rawQuery) {
  const filtered = list.filter(sn => matchesFilter(sn, rawQuery, null, 'enabled'))
  const { tagTokens, textTokens } = parseQuery(rawQuery)
  const hasQuery = tagTokens.length > 0 || textTokens.length > 0
  const indexMap = new Map(list.map((s, i) => [s.id, i]))

  return [...filtered].sort((a, b) => {
    if (hasQuery) {
      const diff = scoreSnippetMatch(b, rawQuery) - scoreSnippetMatch(a, rawQuery)
      if (diff !== 0) return diff
    }
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)
    if (pinDiff !== 0) return pinDiff
    if (hasQuery) {
      const useDiff = (b.lastUsedAt || 0) - (a.lastUsedAt || 0)
      if (useDiff !== 0) return useDiff
    }
    return (indexMap.get(a.id) ?? 0) - (indexMap.get(b.id) ?? 0)
  })
}

const TEMPLATE_VAR_RE = /\{\{\s*(draft|clipboard|date|time|datetime)\s*\}\}/gi

export function detectTemplateVars(text) {
  const found = new Set()
  if (typeof text !== 'string') return []
  for (const m of text.matchAll(TEMPLATE_VAR_RE)) {
    found.add(m[1].toLowerCase())
  }
  return [...found]
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

export function expandTemplate(text, { draft = '', clipboard = '', now = new Date() } = {}) {
  const vars = detectTemplateVars(text)
  if (vars.length === 0) return { text, replacesDraft: false }
  const y = now.getFullYear()
  const mo = pad2(now.getMonth() + 1)
  const d = pad2(now.getDate())
  const h = pad2(now.getHours())
  const mi = pad2(now.getMinutes())
  const map = {
    draft: String(draft ?? ''),
    clipboard: String(clipboard ?? ''),
    date: `${y}-${mo}-${d}`,
    time: `${h}:${mi}`,
    datetime: `${y}-${mo}-${d} ${h}:${mi}`
  }
  const expanded = text.replace(TEMPLATE_VAR_RE, (_, name) => map[name.toLowerCase()] ?? '')
  return { text: expanded, replacesDraft: vars.includes('draft') }
}

// ── Host SDK wrappers & session routing ───────────────────────────────────

function sdkComposer() {
  const c = host.composer
  return c && typeof c.insertText === 'function' && typeof c.getDraft === 'function' && typeof c.setDraft === 'function'
    ? c
    : null
}

function sdkSessionId() {
  try {
    const id = host.state?.focusedSessionId?.get?.()
    return typeof id === 'string' && id ? id : null
  } catch {
    return null
  }
}

async function readClipboardSafe() {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
      return await navigator.clipboard.readText()
    }
  } catch {
    // Permission denied or unsupported
  }
  return null
}

async function copyTextSafe(text) {
  if (typeof writeClipboardText === 'function') {
    try {
      await writeClipboardText(text)
      return true
    } catch {
      // Fall through to ctx.os or navigator.clipboard
    }
  }
  if (pluginOs && typeof pluginOs.writeClipboard === 'function') {
    try {
      if (await pluginOs.writeClipboard(text)) return true
    } catch {
      // Fall through
    }
  }
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Ignore
  }
  return false
}

async function expandAndInsertSnippet(sn, sid, { mode = 'block' } = {}, t) {
  const c = sdkComposer()
  if (!c) return false

  const vars = detectTemplateVars(sn.text)
  let draft = ''
  let clipboard = ''

  if (vars.includes('draft')) {
    try {
      draft = (await c.getDraft(sid ?? null)) ?? ''
    } catch {
      draft = ''
    }
  }
  if (vars.includes('clipboard')) {
    const clip = await readClipboardSafe()
    if (clip === null) {
      host.notify({ kind: 'warning', message: t('notify.clipboardUnavailable') })
      clipboard = ''
    } else {
      clipboard = clip
    }
  }

  const { text: finalText, replacesDraft } = expandTemplate(sn.text, { draft, clipboard })

  try {
    if (replacesDraft) {
      return await c.setDraft(sid ?? null, finalText)
    }
    if (await c.insertText(sid ?? null, finalText, { mode })) return true
    const current = (await c.getDraft(sid ?? null)) ?? ''
    const joined =
      !current
        ? finalText
        : mode === 'inline'
          ? `${current}${finalText}`
          : mode === 'prefix'
            ? `${finalText}\n${current}`
            : `${current}\n${finalText}`
    return await c.setDraft(sid ?? null, joined)
  } catch {
    return false
  }
}

async function expandAndCopySnippet(sn, sid, t) {
  const vars = detectTemplateVars(sn.text)
  let draft = ''
  let clipboard = ''
  if (vars.includes('draft')) {
    const c = sdkComposer()
    try {
      draft = c ? ((await c.getDraft(sid ?? null)) ?? '') : ''
    } catch {
      draft = ''
    }
  }
  if (vars.includes('clipboard')) {
    const clip = await readClipboardSafe()
    clipboard = clip ?? ''
  }
  const { text } = expandTemplate(sn.text, { draft, clipboard })
  const ok = await copyTextSafe(text)
  host.notify(
    ok
      ? { kind: 'success', message: t('manage.copied') }
      : { kind: 'warning', message: t('notify.exportFailed') }
  )
  return ok
}

function downloadSnippetsFile(list) {
  try {
    const json = JSON.stringify(list, null, 2)
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const now = new Date()
    const stamp = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
    a.href = url
    a.download = `prompt-snippets-${stamp}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return true
  } catch {
    return false
  }
}

// ── Module-level state ────────────────────────────────────────────────────

const $managerOpen = atom(false)
const $quickOpen = atom(false)
const $snippetsVersion = atom(0)
const $pendingNewText = atom(null)
const $dragFromId = atom(null)
const $dragOverId = atom(null)
// Target composer instance id chosen when opening ManagerDialog or QuickPicker.
// Guaranteed to match exactly one mounted composer.top instance (never 0, never 2).
const $activeHostKey = atom(null)

let store = null
let pluginOs = null
let pluginRunAction = null
let activeEditSave = null
let openSid = null
let ti18nStatic = null
let nextInstanceSeq = 1
const mountedHosts = new Map() // instanceId -> { getSession: () => ComposerSessionInfo }

function resolveTargetHostKey(sid) {
  let fallback = null
  for (const [key, entry] of mountedHosts.entries()) {
    if (fallback === null) fallback = key
    const info = entry.getSession()
    if (sid) {
      if (info && (info.storedSessionId === sid || info.sessionId === sid)) return key
    } else if (info && !info.storedSessionId && !info.sessionId) {
      return key
    }
  }
  return fallback
}

function useComposerHostClaim() {
  const session = typeof useComposerSession === 'function' ? useComposerSession() : { sessionId: null, storedSessionId: null }
  const sessionRef = useRef(session)
  sessionRef.current = session
  const idRef = useRef(null)
  if (idRef.current === null) idRef.current = nextInstanceSeq++

  useEffect(() => {
    const id = idRef.current
    mountedHosts.set(id, { getSession: () => sessionRef.current })
    return () => {
      mountedHosts.delete(id)
    }
  }, [])

  const targetKey = useValue($activeHostKey)
  return targetKey === idRef.current || (targetKey === null && mountedHosts.keys().next().value === idRef.current)
}

// ── Keybind constants & live display helpers ──────────────────────────────
const KEYBIND_OFFICIAL_KEY = 'hermes.desktop.keybinds'
const KEYBIND_ACTION_ID = 'prompt-snippets.openManager'
const DEFAULT_QUICK_KEYBINDS = ['ctrl+s']

function readOfficialKeybindMap() {
  try {
    const raw = localStorage.getItem(KEYBIND_OFFICIAL_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export function formatComboToKeys(combo, isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform || navigator.userAgent || '')) {
  if (typeof combo !== 'string' || !combo.trim()) return []
  const parts = combo.toLowerCase().split('+').filter(Boolean)
  const base = parts.pop() || ''
  if (isMac && parts[0] === 'mod' && parts[1] === 'ctrl') {
    parts.splice(0, 2, 'ctrl', 'mod')
  }
  const modLabel = m => {
    if (m === 'mod') return isMac ? '⌘' : 'Ctrl'
    if (m === 'ctrl') return isMac ? '⌃' : 'Ctrl'
    if (m === 'alt') return isMac ? '⌥' : 'Alt'
    if (m === 'shift') return isMac ? '⇧' : 'Shift'
    return m.toUpperCase()
  }
  const baseLabel = base.length === 1 ? base.toUpperCase() : base.charAt(0).toUpperCase() + base.slice(1)
  return [...parts.map(modLabel), baseLabel]
}

function getEffectiveQuickCombos() {
  const official = readOfficialKeybindMap()
  if (official && Object.hasOwn(official, KEYBIND_ACTION_ID) && Array.isArray(official[KEYBIND_ACTION_ID])) {
    return official[KEYBIND_ACTION_ID]
  }
  return DEFAULT_QUICK_KEYBINDS
}

function handleQuickShortcut() {
  // 1. Toggle closed when QuickPicker is already open.
  if ($quickOpen.get()) {
    $quickOpen.set(false)
    const c = sdkComposer()
    if (c && typeof c.focus === 'function') c.focus(openSid)
    return
  }
  // 2. When ManagerDialog is open: save if editing (prevents Ctrl+S from
  //    abruptly closing the modal and losing unsaved work); otherwise ignore.
  if ($managerOpen.get()) {
    if (typeof activeEditSave === 'function') activeEditSave()
    return
  }
  // 3. Normal chat state: open QuickPicker (or ManagerDialog if 0 enabled).
  openQuickView()
}

function openManagerView({ initialNewText = null } = {}) {
  openSid = sdkSessionId()
  $activeHostKey.set(resolveTargetHostKey(openSid))
  $pendingNewText.set(initialNewText)
  $quickOpen.set(false)
  $managerOpen.set(true)
}

function openQuickView() {
  openSid = sdkSessionId()
  $activeHostKey.set(resolveTargetHostKey(openSid))
  const enabled = loadSnippets().filter(sn => sn.enabled !== false)
  if (enabled.length === 0) {
    $pendingNewText.set(null)
    $quickOpen.set(false)
    $managerOpen.set(true)
    return
  }
  $managerOpen.set(false)
  $quickOpen.set(true)
}

function notifyCorrupted() {
  host.notify({ kind: 'error', message: ti18nStatic ? ti18nStatic('notify.corrupted') : '片段数据损坏，已重置为空' })
}

function loadSnippets() {
  if (!store) return []
  const raw = store.get(STORAGE_KEY, [])
  if (!Array.isArray(raw)) {
    notifyCorrupted()
    store.set(STORAGE_KEY, [])
    return []
  }
  return raw
    .filter(s => s && typeof s.label === 'string' && typeof s.text === 'string')
    .map(normalizeSnippet)
}

function saveSnippets(list) {
  if (!store) return
  store.set(STORAGE_KEY, list)
  $snippetsVersion.set($snippetsVersion.get() + 1)
}

function isImeSafeEnter(e) {
  if (typeof isSubmitEnter === 'function') return isSubmitEnter(e)
  const native = e.nativeEvent || e
  return e.key === 'Enter' && !native.isComposing && !e.isComposing && native.keyCode !== 229 && e.keyCode !== 229
}

// ── Shared Visual Tokens & Styles (8px spacing rhythm, equal margins) ─────

const DIALOG_SHELL_STYLE = {
  width: '80vw',
  maxWidth: '80vw',
  minWidth: 'min(680px, 92vw)',
  height: '80vh',
  maxHeight: '80vh',
  minHeight: 'min(480px, 90vh)',
  '--dialog-max-h': '80vh',
  '--dialog-body-padding': '0px',
  '--dialog-body-gap': '0px',
  overflow: 'hidden'
}

const SHELL_ROOT_STYLE = {
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  height: '100%',
  minHeight: 0,
  overflow: 'hidden'
}

// Unified Top Header Bar: 52px height (matches 52px footer bars + aligns
// cleanly with DialogCloseButton at top: 10px, right: 10px).
const TOP_HEADER_STYLE = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '16px',
  height: '52px',
  padding: '0 48px 0 24px',
  borderBottom: '1px solid var(--ui-stroke-tertiary)',
  flexShrink: 0
}

const SPLIT_BODY_STYLE = {
  display: 'flex',
  flex: 1,
  minHeight: 0,
  width: '100%',
  overflow: 'hidden'
}

// Left Master Rail: recessed tonal surface for clear Contrast against Detail pane.
const LEFT_PANE_STYLE = {
  display: 'flex',
  flexDirection: 'column',
  width: 'clamp(280px, 31%, 380px)',
  flexShrink: 0,
  minHeight: 0,
  borderRight: '1px solid var(--ui-stroke-secondary)',
  background: 'color-mix(in srgb, var(--ui-bg-secondary) 55%, transparent)'
}

const LEFT_CONTROLS_STYLE = {
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
  padding: '16px 20px 12px 24px',
  flexShrink: 0
}

const LEFT_LIST_STYLE = {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  overflowX: 'hidden',
  overscrollBehavior: 'contain',
  padding: '8px 20px 18px 24px',
  // Official scroll-fade-y edge-aware translucent gradient (styles.css)
  '--scroll-fade-size': '28px',
  '--scroll-fade-pad': '4px'
}

// Both footers share exact 52px height (symmetric with 52px top header).
// Outer horizontal margin = 24px on both panes; inner seam margin = 20px on both sides.
const LEFT_FOOTER_STYLE = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  minHeight: '52px',
  padding: '10px 20px 10px 24px',
  borderTop: '1px solid var(--ui-stroke-tertiary)',
  flexShrink: 0,
  flexWrap: 'wrap'
}

const RIGHT_PANE_STYLE = {
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minWidth: 0,
  minHeight: 0,
  background: 'var(--ui-chat-bubble-background)'
}

const RIGHT_HEADER_STYLE = {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  padding: '20px 24px 16px 20px',
  borderBottom: '1px solid var(--ui-stroke-tertiary)',
  flexShrink: 0
}

const RIGHT_MAIN_STYLE = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
  flex: 1,
  minHeight: 0,
  padding: '20px 24px 20px 20px',
  overflowY: 'auto',
  overscrollBehavior: 'contain'
}

const RIGHT_FOOTER_STYLE = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  minHeight: '52px',
  padding: '10px 24px 10px 20px',
  borderTop: '1px solid var(--ui-stroke-tertiary)',
  flexShrink: 0
}

const CONTENT_CARD_STYLE = {
  flex: 1,
  minHeight: '160px',
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  borderRadius: 'calc(var(--radius-scalar) * 0.75rem)',
  border: '1px solid var(--ui-stroke-tertiary)',
  background: 'var(--ui-bg-quinary)',
  padding: '16px 18px'
}

const SOURCE_PRE_STYLE = {
  margin: 0,
  whiteSpace: 'pre-wrap',
  overflowWrap: 'break-word',
  fontFamily: 'var(--dt-font-mono)',
  fontSize: '0.8125rem',
  lineHeight: 1.65,
  color: 'var(--foreground)'
}

const PREVIEW_PROSE_STYLE = {
  fontSize: '0.8125rem',
  lineHeight: 1.65,
  color: 'var(--foreground)',
  overflowWrap: 'break-word'
}

const TAG_BAR_STYLE = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '6px',
  alignItems: 'center'
}

const TAG_CHIP_BTN_STYLE = {
  cursor: 'pointer',
  font: 'inherit',
  borderRadius: '4px',
  border: '1px solid var(--ui-stroke-tertiary)',
  background: 'transparent',
  color: 'var(--ui-text-tertiary)',
  fontSize: '0.6875rem',
  lineHeight: 1.4,
  padding: '2px 7px',
  maxWidth: '112px',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
  transition: 'background-color 120ms, color 120ms, border-color 120ms'
}

const TAG_CHIP_BTN_ACTIVE_STYLE = {
  borderColor: 'var(--foreground)',
  color: 'var(--foreground)',
  background: 'var(--ui-row-active-background)',
  fontWeight: 500
}

const ROW_BASE_STYLE = {
  position: 'relative',
  display: 'flex',
  width: '100%',
  alignItems: 'center',
  gap: '10px',
  borderRadius: 'calc(var(--radius-scalar) * 0.5rem)',
  padding: '10px 12px',
  textAlign: 'left',
  background: 'transparent',
  color: 'var(--ui-text-secondary)',
  cursor: 'pointer',
  transition: 'background-color 100ms ease-out, transform 150ms ease'
}

const ROW_HOVER_STYLE = {
  background: 'var(--ui-row-hover-background)'
}

const ROW_SELECTED_STYLE = {
  background: 'var(--ui-row-active-background)',
  color: 'var(--foreground)',
  boxShadow: 'inset 2.5px 0 0 0 var(--primary)'
}

const ROW_LABEL_STYLE = {
  fontSize: '0.8125rem',
  fontWeight: 500,
  lineHeight: 1.4,
  color: 'var(--foreground)',
  minWidth: 0,
  flex: 1,
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis'
}

const ROW_LABEL_OFF_STYLE = {
  ...ROW_LABEL_STYLE,
  fontWeight: 400,
  color: 'color-mix(in srgb, var(--ui-text-tertiary) 68%, transparent)'
}

const ROW_DESC_STYLE = {
  fontSize: '0.72rem',
  lineHeight: 1.45,
  color: 'var(--ui-text-tertiary)',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
  minWidth: 0
}

// Dedicated row-level tag pill: CJK-friendly 11px + 1.45 line-height + crisp
// hairline border so tags stay legible on both recessed rail & active row.
const ROW_TAG_ROW_STYLE = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '5px',
  marginTop: '2px'
}

const ROW_TAG_STYLE = {
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
  maxWidth: '96px',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
  padding: '1px 6px',
  borderRadius: '4px',
  border: '1px solid var(--ui-stroke-tertiary)',
  background: 'color-mix(in srgb, var(--ui-bg-elevated) 72%, transparent)',
  color: 'var(--ui-text-secondary)',
  fontSize: '0.6875rem',
  fontWeight: 500,
  lineHeight: 1.45
}

const ROW_TAG_MORE_STYLE = {
  ...ROW_TAG_STYLE,
  color: 'var(--ui-text-tertiary)',
  background: 'transparent'
}

const ROW_OFF_BADGE_STYLE = {
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
  padding: '1px 6px',
  borderRadius: '4px',
  border: '1px solid var(--ui-stroke-tertiary)',
  color: 'var(--ui-text-tertiary)',
  fontSize: '0.6875rem',
  fontWeight: 400,
  lineHeight: 1.4
}

const DRAG_HANDLE_STYLE = {
  cursor: 'grab',
  color: 'var(--ui-text-tertiary)',
  fontSize: '14px',
  lineHeight: 1,
  padding: '4px 2px',
  flexShrink: 0,
  userSelect: 'none',
  opacity: 0.7
}

// ── QuickPicker styles (1:1 parity with official `/` trigger-popover.tsx) ──
// Matches composerPanelCard (composer-dock.ts) + PORTAL_DRAWER_CLASS + ROW_CLASS:
// 20rem glassy rounded-2xl card, border-border/65, backdrop-blur 0.75rem,
// p-1 padding, compact px-2 py-1 rows, no popover arrow.

const QUICK_POPOVER_STYLE = {
  width: '20rem',
  maxWidth: 'calc(100vw - 1rem)',
  padding: '4px',
  borderRadius: 'calc(var(--radius-scalar) * 1rem)',
  border: '1px solid color-mix(in oklab, var(--dt-border) 65%, transparent)',
  background: 'color-mix(in srgb, var(--dt-card) 72%, transparent)',
  backdropFilter: 'blur(0.75rem) saturate(1.12)',
  WebkitBackdropFilter: 'blur(0.75rem) saturate(1.12)',
  fontSize: 'var(--conversation-tool-font-size)',
  color: 'var(--popover-foreground)'
}

const QUICK_INPUT_ROW_STYLE = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '4px 8px 6px',
  borderBottom: '1px solid color-mix(in oklab, var(--dt-border) 65%, transparent)'
}

const QUICK_LIST_STYLE = {
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
  marginTop: '2px',
  maxHeight: 'min(20rem, calc(100vh - 14rem))',
  overflowY: 'auto',
  overscrollBehavior: 'contain'
}

const QUICK_ROW_STYLE = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  width: '100%',
  padding: '4px 8px',
  borderRadius: 'calc(var(--radius-scalar) * 0.625rem)',
  background: 'transparent',
  border: 'none',
  cursor: 'default',
  userSelect: 'none',
  textAlign: 'left',
  font: 'inherit',
  color: 'inherit',
  transition: 'background-color 100ms ease-out, color 100ms ease-out'
}

const QUICK_ROW_ACTIVE_STYLE = {
  background: 'var(--ui-bg-tertiary)',
  color: 'var(--foreground)'
}

const QUICK_ICON_STYLE = {
  display: 'grid',
  placeItems: 'center',
  width: '16px',
  height: '16px',
  flexShrink: 0,
  color: 'var(--ui-text-tertiary)'
}

const QUICK_NAME_STYLE = {
  minWidth: 0,
  flexShrink: 1,
  fontWeight: 500,
  lineHeight: '1.25rem',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
  color: 'var(--foreground)'
}

const QUICK_DESC_STYLE = {
  flex: 1,
  minWidth: 0,
  lineHeight: '1.25rem',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
  color: 'var(--ui-text-tertiary)'
}

// ── SnippetRow (Master List Item with geometry-accurate drag & drop) ──────

function SnippetRow({
  snippet,
  list,
  listRef,
  index,
  dispatch,
  t,
  selected,
  canDrag,
  selectMode = false,
  checked = false,
  onToggleCheck = null
}) {
  const [hover, setHover] = useState(false)
  const [pointerDragging, setPointerDragging] = useState(false)
  const rowRef = useRef(null)
  const fromId = useValue($dragFromId)
  const overId = useValue($dragOverId)
  const isDragging = fromId === snippet.id
  const fromIdx = fromId ? list.findIndex(s => s.id === fromId) : -1
  const overIdx = overId ? list.findIndex(s => s.id === overId) : -1
  let shift = 0
  if (fromIdx >= 0 && overIdx >= 0 && index >= 0 && !isDragging) {
    if (fromIdx < overIdx && index > fromIdx && index <= overIdx) shift = -1
    else if (fromIdx > overIdx && index >= overIdx && index < fromIdx) shift = 1
  }

  const tags = snippet.tags || []
  const off = snippet.enabled === false

  return jsxs('div', {
    ref: rowRef,
    'data-snippet-id': snippet.id,
    style: {
      ...ROW_BASE_STYLE,
      ...(hover && !selected ? ROW_HOVER_STYLE : null),
      ...(selected ? ROW_SELECTED_STYLE : null),
      ...(isDragging && pointerDragging
        ? {
            opacity: 0.92,
            boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
            background: 'var(--ui-bg-elevated)',
            zIndex: 10
          }
        : null),
      transform: shift && !pointerDragging ? `translateY(calc(${shift} * (100% + 8px)))` : undefined,
      transition: document.body.dataset.snippetsCommitting ? 'none' : 'background-color 100ms ease-out, transform 150ms ease'
    },
    onMouseEnter: () => {
      if (!fromId) setHover(true)
    },
    onMouseLeave: () => {
      if (!fromId) setHover(false)
    },
    onClick: () => {
      if (selectMode) onToggleCheck && onToggleCheck(snippet.id)
      else dispatch({ type: 'select', id: snippet.id })
    },
    onDoubleClick: () => {
      if (!selectMode) dispatch({ type: 'insert', id: snippet.id })
    },
    children: [
      selectMode
        ? jsx(
            'div',
            {
              onClick: e => e.stopPropagation(),
              style: { display: 'flex', alignItems: 'center', flexShrink: 0 },
              children: jsx(Checkbox, {
                checked,
                onCheckedChange: () => onToggleCheck && onToggleCheck(snippet.id)
              })
            },
            'chk'
          )
        : null,
      jsxs(
        'div',
        {
          style: { display: 'flex', flexDirection: 'column', gap: '5px', minWidth: 0, flex: 1 },
          children: [
            jsxs(
              'div',
              {
                style: { display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 },
                children: [
                  snippet.pinned
                    ? jsx(Codicon, {
                        name: 'pinned',
                        size: '0.75rem',
                        style: { color: 'var(--primary)', flexShrink: 0 }
                      }, 'pin')
                    : null,
                  jsx('span', { style: off ? ROW_LABEL_OFF_STYLE : ROW_LABEL_STYLE, children: snippet.label }, 'lbl'),
                  off
                    ? jsx('span', { style: ROW_OFF_BADGE_STYLE, children: t('manage.off') }, 'off')
                    : null
                ]
              },
              'top'
            ),
            snippet.description
              ? jsx('div', { style: ROW_DESC_STYLE, children: snippet.description }, 'desc')
              : null,
            tags.length > 0
              ? jsxs(
                  'div',
                  {
                    style: ROW_TAG_ROW_STYLE,
                    children: [
                      ...tags.slice(0, 3).map(tag =>
                        jsx('span', { style: ROW_TAG_STYLE, title: tag, children: tag }, tag)
                      ),
                      tags.length > 3
                        ? jsx('span', { style: ROW_TAG_MORE_STYLE, children: `+${tags.length - 3}` }, 'more')
                        : null
                    ]
                  },
                  'tags'
                )
              : null
          ]
        },
        'body'
      ),
      canDrag
        ? jsx(
            'span',
            {
              style: DRAG_HANDLE_STYLE,
              title: t('row.dragHint'),
              onClick: e => e.stopPropagation(),
              onDoubleClick: e => e.stopPropagation(),
              onPointerDown: e => {
                if (e.button !== 0) return
                e.preventDefault()
                e.stopPropagation()
                const row = rowRef.current
                const container = listRef.current
                if (!row || !container) return

                // Snapshot every visible row's midpoint once so mixed row heights
                // and inter-row gaps produce exact drop targets without drift.
                const slots = Array.from(container.children).map(node => {
                  const r = node.getBoundingClientRect()
                  return { id: node.getAttribute('data-snippet-id'), midY: r.top + r.height / 2 }
                })

                const startY = e.clientY
                const startX = e.clientX
                let engaged = false
                let cancelled = false
                let lastOver = snippet.id
                let restoreCursor = null
                let restoreSelect = null

                function blockWheel(ev) {
                  ev.preventDefault()
                  ev.stopPropagation()
                }

                function engage() {
                  engaged = true
                  try {
                    row.setPointerCapture(e.pointerId)
                  } catch {
                    // Ignore capture failures
                  }
                  setPointerDragging(true)
                  $dragFromId.set(snippet.id)
                  $dragOverId.set(snippet.id)
                  restoreCursor = document.body.style.cursor
                  restoreSelect = document.body.style.userSelect
                  document.body.style.cursor = 'grabbing'
                  document.body.style.userSelect = 'none'
                  document.addEventListener('wheel', blockWheel, { passive: false, capture: true })
                }

                function onMove(ev) {
                  if (!engaged) {
                    if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 4) return
                    engage()
                  }
                  const dy = ev.clientY - startY
                  row.style.transform = `translateY(${dy}px)`
                  row.style.zIndex = '10'

                  // Pick the slot whose midpoint is closest to pointer Y.
                  let targetId = lastOver
                  let bestDist = Infinity
                  for (const slot of slots) {
                    if (!slot.id) continue
                    const dist = Math.abs(ev.clientY - slot.midY)
                    if (dist < bestDist) {
                      bestDist = dist
                      targetId = slot.id
                    }
                  }
                  if (targetId && targetId !== lastOver) {
                    lastOver = targetId
                    $dragOverId.set(targetId)
                  }
                }

                function finish(isCancel) {
                  window.removeEventListener('pointermove', onMove, true)
                  window.removeEventListener('pointerup', onUp, true)
                  window.removeEventListener('pointercancel', onCancel, true)
                  window.removeEventListener('keydown', onEsc, true)
                  document.removeEventListener('wheel', blockWheel, { capture: true })
                  if (restoreCursor !== null) document.body.style.cursor = restoreCursor
                  if (restoreSelect !== null) document.body.style.userSelect = restoreSelect
                  if (!engaged) return

                  if (row.hasPointerCapture && row.hasPointerCapture(e.pointerId)) {
                    try {
                      row.releasePointerCapture(e.pointerId)
                    } catch {
                      // Ignore
                    }
                  }

                  const from = $dragFromId.get()
                  const over = $dragOverId.get()
                  const shouldCommit = !isCancel && !cancelled && from && over && from !== over
                  const rectBefore = row.getBoundingClientRect()

                  if (shouldCommit) {
                    document.body.dataset.snippetsCommitting = '1'
                    dispatch({ type: 'reorder', fromId: from, toId: over })
                  }

                  $dragFromId.set(null)
                  $dragOverId.set(null)
                  setPointerDragging(false)

                  if (!shouldCommit) {
                    row.style.transform = ''
                    row.style.zIndex = ''
                    row.style.transition = ''
                    delete document.body.dataset.snippetsCommitting
                    return
                  }

                  requestAnimationFrame(() => {
                    const rectAfter = row.getBoundingClientRect()
                    const dy = rectBefore.top - rectAfter.top
                    if (Math.abs(dy) < 1) {
                      row.style.transform = ''
                      row.style.zIndex = ''
                      row.style.transition = ''
                      delete document.body.dataset.snippetsCommitting
                      return
                    }
                    row.style.transition = 'none'
                    row.style.transform = `translateY(${dy}px)`
                    delete document.body.dataset.snippetsCommitting
                    requestAnimationFrame(() => {
                      row.style.transition = 'transform 160ms ease'
                      row.style.transform = ''
                      const cleanup = () => {
                        row.style.transition = ''
                        row.style.zIndex = ''
                      }
                      row.addEventListener('transitionend', cleanup, { once: true })
                      setTimeout(cleanup, 200)
                    })
                  })
                }

                function onUp() {
                  finish(false)
                }
                function onCancel() {
                  cancelled = true
                  finish(true)
                }
                function onEsc(ev) {
                  if (ev.key !== 'Escape') return
                  ev.preventDefault()
                  ev.stopPropagation()
                  cancelled = true
                  finish(true)
                }

                window.addEventListener('pointermove', onMove, true)
                window.addEventListener('pointerup', onUp, true)
                window.addEventListener('pointercancel', onCancel, true)
                window.addEventListener('keydown', onEsc, true)
              },
              children: '⠿'
            },
            'drag'
          )
        : null
    ]
  })
}

// ── SnippetForm (Edit / Add Right-Pane Main Body) ─────────────────────────

const TEMPLATE_VAR_CHIPS = [
  { token: '{{draft}}', tipKey: 'manage.varDraftTip' },
  { token: '{{clipboard}}', tipKey: 'manage.varClipTip' },
  { token: '{{date}}', tipKey: 'manage.varDateTip' },
  { token: '{{time}}', tipKey: 'manage.varTimeTip' }
]

function SnippetForm({ draft, onDraft, t, onSubmit }) {
  const textareaRef = useRef(null)

  function insertVarToken(token) {
    const el = textareaRef.current
    const cur = draft.text || ''
    if (el && typeof el.selectionStart === 'number') {
      const start = el.selectionStart
      const end = el.selectionEnd
      const nextText = cur.slice(0, start) + token + cur.slice(end)
      onDraft({ ...draft, text: nextText })
      requestAnimationFrame(() => {
        el.focus()
        const pos = start + token.length
        el.setSelectionRange(pos, pos)
      })
    } else {
      onDraft({ ...draft, text: cur ? `${cur}${token}` : token })
    }
  }

  const labelStyle = {
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--ui-text-secondary)'
  }

  const lines = (draft.text || '').split('\n').length
  const chars = (draft.text || '').length

  return jsxs('div', {
    style: { display: 'flex', flexDirection: 'column', gap: '14px', flex: 1, minHeight: 0 },
    onKeyDown: e => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'Enter' || e.key.toLowerCase() === 's')) {
        e.preventDefault()
        e.stopPropagation()
        onSubmit()
      }
    },
    children: [
      jsxs(
        'div',
        {
          style: { display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '12px', flexShrink: 0 },
          children: [
            jsxs(
              'div',
              {
                style: { display: 'flex', flexDirection: 'column', gap: '6px' },
                children: [
                  jsx('label', { style: labelStyle, children: t('manage.fieldLabel') }, 'l'),
                  jsx(Input, {
                    value: draft.label,
                    onChange: e => onDraft({ ...draft, label: e.target.value }),
                    placeholder: t('manage.fieldLabelPh'),
                    autoFocus: true
                  }, 'i')
                ]
              },
              'name'
            ),
            jsxs(
              'div',
              {
                style: { display: 'flex', flexDirection: 'column', gap: '6px' },
                children: [
                  jsx('label', { style: labelStyle, children: t('manage.fieldTags') }, 'l'),
                  jsx(Input, {
                    value: draft.tags,
                    onChange: e => onDraft({ ...draft, tags: e.target.value }),
                    placeholder: t('manage.fieldTagsPh')
                  }, 'i')
                ]
              },
              'tags'
            )
          ]
        },
        'row1'
      ),
      jsxs(
        'div',
        {
          style: { display: 'flex', flexDirection: 'column', gap: '6px', flexShrink: 0 },
          children: [
            jsx('label', { style: labelStyle, children: t('manage.fieldDesc') }, 'l'),
            jsx(Input, {
              value: draft.description,
              onChange: e => onDraft({ ...draft, description: e.target.value }),
              placeholder: t('manage.fieldDescPh')
            }, 'i')
          ]
        },
        'desc'
      ),
      jsxs(
        'div',
        {
          style: { display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minHeight: 0 },
          children: [
            jsxs(
              'div',
              {
                style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' },
                children: [
                  jsxs(
                    'div',
                    {
                      style: { display: 'flex', alignItems: 'center', gap: '8px' },
                      children: [
                        jsx('label', { style: labelStyle, children: t('manage.fieldText') }, 'l'),
                        jsx(
                          'span',
                          {
                            style: { fontSize: '0.6875rem', color: 'var(--ui-text-tertiary)' },
                            children: `${chars} ${t('manage.charsUnit')} · ${lines} ${t('manage.linesUnit')}`
                          },
                          'stat'
                        )
                      ]
                    },
                    'left'
                  ),
                  jsxs(
                    'div',
                    {
                      style: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' },
                      children: [
                        jsx(
                          'span',
                          { style: { fontSize: '0.6875rem', color: 'var(--ui-text-tertiary)' }, children: t('manage.varsLabel') },
                          'vl'
                        ),
                        ...TEMPLATE_VAR_CHIPS.map(v =>
                          jsx(
                            'button',
                            {
                              type: 'button',
                              title: t(v.tipKey),
                              onClick: () => insertVarToken(v.token),
                              style: {
                                cursor: 'pointer',
                                fontFamily: 'var(--dt-font-mono)',
                                fontSize: '0.6875rem',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                border: '1px solid var(--ui-stroke-tertiary)',
                                background: 'var(--ui-bg-quinary)',
                                color: 'var(--ui-text-secondary)'
                              },
                              children: v.token
                            },
                            v.token
                          )
                        )
                      ]
                    },
                    'vars'
                  )
                ]
              },
              'bar'
            ),
            jsx(
              Textarea,
              {
                ref: textareaRef,
                value: draft.text,
                onChange: e => onDraft({ ...draft, text: e.target.value }),
                placeholder: t('manage.fieldTextPh'),
                style: {
                  flex: 1,
                  minHeight: '180px',
                  resize: 'none',
                  fontFamily: 'var(--dt-font-mono)',
                  fontSize: '0.8125rem',
                  lineHeight: 1.65,
                  padding: '12px 14px'
                }
              },
              'ta'
            )
          ]
        },
        'text'
      )
    ]
  })
}

// ── QuickPicker (1:1 parity with official `/` trigger-popover drawer) ─────

function QuickPicker({ claimed }) {
  const t = usePluginI18n(ID)
  const open = useValue($quickOpen)
  const version = useValue($snippetsVersion)
  const show = Boolean(open && claimed)

  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  const snippets = useMemo(() => (show ? loadSnippets() : []), [show, version])
  const items = useMemo(() => rankQuickSnippets(snippets, query), [snippets, query])

  useEffect(() => {
    if (show) {
      setQuery('')
      setActive(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [show])

  useEffect(() => {
    if (active >= items.length && items.length > 0) {
      setActive(items.length - 1)
    }
  }, [items.length, active])

  function close({ refocus = true } = {}) {
    $quickOpen.set(false)
    if (refocus) {
      const c = sdkComposer()
      if (c && typeof c.focus === 'function') c.focus(openSid)
    }
  }

  async function pick(sn, { mode = 'block', copyOnly = false } = {}) {
    $quickOpen.set(false)
    if (copyOnly) {
      await expandAndCopySnippet(sn, openSid, t)
      const c = sdkComposer()
      if (c && typeof c.focus === 'function') c.focus(openSid)
      return
    }
    const ok = await expandAndInsertSnippet(sn, openSid, { mode }, t)
    if (!ok) {
      host.notify({ kind: 'error', message: t('notify.insertFailed') })
      return
    }
    saveSnippets(recordSnippetUsage(loadSnippets(), sn.id))
    const c = sdkComposer()
    if (c && typeof c.focus === 'function') c.focus(openSid)
  }

  function scrollActive(idx) {
    const list = listRef.current
    const node = list?.children[idx]
    if (!node || !list) return
    const listRect = list.getBoundingClientRect()
    const rowRect = node.getBoundingClientRect()
    const topDelta = rowRect.top - listRect.top
    const bottomDelta = rowRect.bottom - listRect.bottom
    if ((topDelta < 0) === (bottomDelta > 0)) return
    list.scrollTop += Math.abs(topDelta) < Math.abs(bottomDelta) ? topDelta : bottomDelta
  }

  if (!show) return null

  // Invisible left-aligned zero-size anchor matching the official `/` drawer
  // placement (0.5rem inset from composer edge, 0.25rem gap above composer,
  // 20rem glassy rounded-2xl composerPanelCard skin, no popover arrow).
  return jsx(
    Popover,
    {
      open: true,
      onOpenChange: o => {
        if (!o) close()
      },
      children: jsxs('span', {
        style: { position: 'absolute', left: '0.5rem', top: 0, width: '0px', height: '0px', pointerEvents: 'none' },
        children: [
          jsx(
            PopoverTrigger,
            {
              asChild: true,
              tabIndex: -1,
              'aria-hidden': true,
              children: jsx('span', { style: { display: 'block', width: '0px', height: '0px' } })
            },
            'anchor'
          ),
          jsx(
            PopoverContent,
            {
              variant: 'menu',
              className: 'shadow-nous',
              align: 'start',
              side: 'top',
              sideOffset: 4,
              collisionPadding: 8,
              style: QUICK_POPOVER_STYLE,
              children: [
                jsxs(
                  'div',
                  {
                    style: QUICK_INPUT_ROW_STYLE,
                    children: [
                      jsx(
                        'span',
                        {
                          'aria-hidden': 'true',
                          style: QUICK_ICON_STYLE,
                          children: jsx(Codicon, { name: 'comment-discussion', size: '0.875rem' })
                        },
                        'ic'
                      ),
                      jsx(
                        'input',
                        {
                          ref: inputRef,
                          value: query,
                          placeholder: t('quick.filterPh'),
                          spellCheck: false,
                          style: {
                            flex: 1,
                            minWidth: 0,
                            font: 'inherit',
                            color: 'var(--foreground)',
                            background: 'transparent',
                            border: 'none',
                            outline: 'none',
                            padding: 0
                          },
                          onChange: e => {
                            setQuery(e.target.value)
                            setActive(0)
                          },
                          onKeyDown: e => {
                            const isNext = e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')
                            const isPrev = e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')
                            if (isNext) {
                              e.preventDefault()
                              if (items.length) {
                                const next = (active + 1) % items.length
                                setActive(next)
                                requestAnimationFrame(() => scrollActive(next))
                              }
                            } else if (isPrev) {
                              e.preventDefault()
                              if (items.length) {
                                const next = (active - 1 + items.length) % items.length
                                setActive(next)
                                requestAnimationFrame(() => scrollActive(next))
                              }
                            } else if (isImeSafeEnter(e)) {
                              e.preventDefault()
                              const sn = items[active]
                              if (!sn) return
                              if (e.shiftKey) void pick(sn, { copyOnly: true })
                              else if (e.altKey) void pick(sn, { mode: 'inline' })
                              else void pick(sn, { mode: 'block' })
                            }
                          }
                        },
                        'in'
                      ),
                      query
                        ? jsx(
                            'button',
                            {
                              type: 'button',
                              onClick: () => {
                                setQuery('')
                                setActive(0)
                                inputRef.current?.focus()
                              },
                              style: {
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                color: 'var(--ui-text-tertiary)',
                                display: 'inline-flex',
                                padding: '2px',
                                flexShrink: 0
                              },
                              children: jsx(Codicon, { name: 'close', size: '0.75rem' })
                            },
                            'clr'
                          )
                        : null,
                      jsx(
                        'button',
                        {
                          type: 'button',
                          title: t('quick.manage'),
                          onClick: () => openManagerView(),
                          style: {
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            color: 'var(--ui-text-tertiary)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            padding: '2px',
                            borderRadius: '4px',
                            flexShrink: 0
                          },
                          children: jsx(Codicon, { name: 'settings-gear', size: '0.8rem' })
                        },
                        'mgr'
                      )
                    ]
                  },
                  'filter'
                ),
                jsx(
                  'div',
                  {
                    ref: listRef,
                    style: QUICK_LIST_STYLE,
                    children:
                      items.length === 0
                        ? jsx(
                            'div',
                            {
                              style: {
                                padding: '14px 0',
                                textAlign: 'center',
                                fontSize: '0.75rem',
                                color: 'var(--ui-text-tertiary)'
                              },
                              children: t('quick.empty')
                            },
                            'empty'
                          )
                        : items.map((sn, i) =>
                            jsxs(
                              'button',
                              {
                                type: 'button',
                                title: sn.description || sn.label,
                                style: { ...QUICK_ROW_STYLE, ...(i === active ? QUICK_ROW_ACTIVE_STYLE : null) },
                                onMouseMove: () => {
                                  if (active !== i) setActive(i)
                                },
                                onClick: e => {
                                  if (e.shiftKey) void pick(sn, { copyOnly: true })
                                  else if (e.altKey) void pick(sn, { mode: 'inline' })
                                  else void pick(sn, { mode: 'block' })
                                },
                                children: [
                                  jsx(
                                    'span',
                                    {
                                      'aria-hidden': 'true',
                                      style: {
                                        ...QUICK_ICON_STYLE,
                                        color: sn.pinned ? 'var(--primary)' : 'var(--ui-text-tertiary)'
                                      },
                                      children: jsx(Codicon, {
                                        name: sn.pinned ? 'pinned' : 'comment-discussion',
                                        size: '0.875rem'
                                      })
                                    },
                                    'ic'
                                  ),
                                  jsx('span', { style: QUICK_NAME_STYLE, children: sn.label }, 'name'),
                                  sn.description
                                    ? jsx('span', { style: QUICK_DESC_STYLE, children: sn.description }, 'desc')
                                    : null
                                ]
                              },
                              sn.id
                            )
                          )
                  },
                  'list'
                )
              ]
            },
            'content'
          )
        ]
      })
    },
    'popover'
  )
}

// ── ManagerDialog (80vw × 80vh Master-Detail Redesign) ────────────────────

function ManagerDialog({ claimed }) {
  const open = useValue($managerOpen)
  const pendingNewText = useValue($pendingNewText)
  const show = Boolean(open && claimed)
  const t = usePluginI18n(ID)

  const [list, setList] = useState([])
  const [view, setView] = useState('preview') // 'preview' | 'edit' | 'import'
  const [selectedId, setSelectedId] = useState(null)
  const [editing, setEditing] = useState(null)
  const [editInitial, setEditInitial] = useState(null)
  const [discardArm, setDiscardArm] = useState(false)
  const [previewMode, setPreviewMode] = useState('source') // 'source' | 'markdown'

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState(null)

  const [pendingDel, setPendingDel] = useState(null)
  const [selectMode, setSelectMode] = useState(false)
  const [checkedIds, setCheckedIds] = useState(() => new Set())
  const [batchArm, setBatchArm] = useState(false)

  const [importMode, setImportMode] = useState('merge')
  const [importText, setImportText] = useState('')

  const listRef = useRef(null)
  const searchInputRef = useRef(null)
  const fileInputRef = useRef(null)

  // Initialize state cleanly whenever the dialog opens.
  useEffect(() => {
    if (!show) return
    const loaded = loadSnippets()
    setList(loaded)
    setSearch('')
    setStatusFilter('all')
    setTagFilter(null)
    setPendingDel(null)
    setSelectMode(false)
    setCheckedIds(new Set())
    setBatchArm(false)
    setImportMode('merge')
    setImportText('')
    setDiscardArm(false)
    setPreviewMode('source')

    if (typeof pendingNewText === 'string' && pendingNewText.trim()) {
      const init = { id: null, label: '', description: '', text: pendingNewText, tags: '' }
      setEditing(init)
      setEditInitial(init)
      setSelectedId(null)
      setView('edit')
      $pendingNewText.set(null)
    } else {
      setEditing(null)
      setEditInitial(null)
      setSelectedId(loaded.length > 0 ? loaded[0].id : null)
      setView('preview')
    }
  }, [show])

  // Auto-disarm two-click delete confirmations after timeout.
  useEffect(() => {
    if (!pendingDel) return
    const timer = setTimeout(() => setPendingDel(null), ARM_DELETE_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [pendingDel])

  useEffect(() => {
    if (!batchArm) return
    const timer = setTimeout(() => setBatchArm(false), ARM_DELETE_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [batchArm])

  // Collect tags & auto-clear dangling tagFilter if its last snippet was removed.
  const allTags = useMemo(() => {
    const seen = new Set()
    const out = []
    for (const sn of list) {
      for (const tag of sn.tags || []) {
        if (!seen.has(tag)) {
          seen.add(tag)
          out.push(tag)
        }
      }
    }
    return out
  }, [list])

  useEffect(() => {
    if (tagFilter && !allTags.includes(tagFilter)) {
      setTagFilter(null)
    }
  }, [allTags, tagFilter])

  const filtered = useMemo(
    () => list.filter(sn => matchesFilter(sn, search, tagFilter, statusFilter)),
    [list, search, tagFilter, statusFilter]
  )

  // Keep checkedIds strictly within the currently visible filtered set.
  useEffect(() => {
    if (!selectMode) return
    setCheckedIds(prev => {
      const visible = new Set(filtered.map(s => s.id))
      const next = new Set([...prev].filter(id => visible.has(id)))
      return next.size === prev.size ? prev : next
    })
  }, [selectMode, filtered])

  const isEditDirty = Boolean(
    view === 'edit' &&
      editing &&
      editInitial &&
      (editing.label !== editInitial.label ||
        editing.description !== editInitial.description ||
        editing.tags !== editInitial.tags ||
        editing.text !== editInitial.text)
  )

  // Reset discardArm whenever user continues editing.
  useEffect(() => {
    if (discardArm) setDiscardArm(false)
  }, [editing])

  // Register an imperative save hook while in edit view so pressing the global
  // Ctrl+S shortcut saves the draft instead of dismissing the manager dialog.
  const saveDraftRef = useRef(null)
  useEffect(() => {
    if (show && view === 'edit') {
      activeEditSave = () => saveDraftRef.current?.()
      return () => {
        activeEditSave = null
      }
    }
    activeEditSave = null
  }, [show, view])

  if (!show) return null

  const enabledCount = list.filter(s => s.enabled !== false).length
  const dragEnabled = search.trim() === '' && tagFilter === null && statusFilter === 'all' && !selectMode
  const selected = list.find(s => s.id === selectedId) || null
  const draftValid = Boolean(editing && editing.label.trim() !== '' && editing.text.trim() !== '')

  function commit(next) {
    setList(next)
    saveSnippets(next)
  }

  function guardDirty(proceed) {
    if (!isEditDirty) {
      setDiscardArm(false)
      proceed()
      return
    }
    if (discardArm) {
      setDiscardArm(false)
      proceed()
      return
    }
    setDiscardArm(true)
    host.notify({ kind: 'warning', message: t('manage.unsavedWarn') })
  }

  function startNew(initialText = '') {
    guardDirty(() => {
      const init = { id: null, label: '', description: '', text: initialText, tags: '' }
      setEditing(init)
      setEditInitial(init)
      setView('edit')
      setPendingDel(null)
      setSelectMode(false)
    })
  }

  function openEdit(sn) {
    guardDirty(() => {
      const init = {
        id: sn.id,
        label: sn.label,
        description: sn.description || '',
        text: sn.text,
        tags: (sn.tags || []).join(', ')
      }
      setSelectedId(sn.id)
      setEditing(init)
      setEditInitial(init)
      setView('edit')
      setPendingDel(null)
    })
  }

  async function insertSnippet(sn) {
    if (sn.enabled === false) {
      host.notify({ kind: 'info', message: t('notify.insertDisabled') })
      return
    }
    if (await expandAndInsertSnippet(sn, openSid, { mode: 'block' }, t)) {
      const next = recordSnippetUsage(list, sn.id)
      commit(next)
      $managerOpen.set(false)
      const c = sdkComposer()
      if (c && typeof c.focus === 'function') c.focus(openSid)
      return
    }
    host.notify({ kind: 'error', message: t('notify.insertFailed') })
  }

  async function exportAll() {
    if (list.length === 0) {
      host.notify({ kind: 'info', message: t('notify.exportEmpty') })
      return
    }
    const json = JSON.stringify(list, null, 2)
    const ok = await copyTextSafe(json)
    if (ok) {
      host.notify({
        kind: 'success',
        message: t('notify.exportDone'),
        durationMs: 6000,
        action: {
          label: t('manage.downloadJson'),
          onClick: () => {
            if (downloadSnippetsFile(list)) {
              host.notify({ kind: 'success', message: t('notify.downloaded') })
            }
          }
        }
      })
    } else if (downloadSnippetsFile(list)) {
      host.notify({ kind: 'success', message: t('notify.downloaded') })
    } else {
      host.notify({ kind: 'warning', message: t('notify.exportFailed') })
    }
  }

  function importFrom(text, overwrite) {
    let parsed
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = null
    }
    if (!Array.isArray(parsed)) {
      host.notify({ kind: 'error', message: t('notify.importBad') })
      return
    }
    const { list: merged, added, updated } = mergeSnippets(list, parsed, { overwrite })
    if (overwrite) {
      if (added === 0 && updated === 0) {
        host.notify({ kind: 'info', message: t('manage.importUpdatedNone') })
      } else {
        commit(merged)
        host.notify({
          kind: 'success',
          message:
            updated === 0
              ? `${t('notify.importDone')} ${added} ${t('notify.importUnit')}`
              : `${t('manage.importOverwriteDone')}：${t('notify.importDone')} ${added} ${t('notify.importUnit')}，${updated} ${t('manage.importUpdatedUnit')}`
        })
      }
    } else if (added === 0) {
      host.notify({ kind: 'info', message: t('notify.importNone') })
    } else {
      commit(merged)
      host.notify({ kind: 'success', message: `${t('notify.importDone')} ${added} ${t('notify.importUnit')}` })
    }
    if (!selectedId && merged.length > 0) setSelectedId(merged[0].id)
    setView('preview')
  }

  function handleFileImport(ev) {
    const file = ev.target.files && ev.target.files[0]
    ev.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') setImportText(reader.result)
    }
    reader.readAsText(file)
  }

  function restoreDeleted(deletedEntries) {
    // Re-insert deleted snippets at their original positions without clobbering
    // any newer edits the user made before clicking Undo.
    const current = loadSnippets()
    const existing = new Set(current.map(s => s.id))
    const merged = [...current]
    for (const { item, index } of deletedEntries) {
      if (existing.has(item.id)) continue
      const pos = Math.min(index, merged.length)
      merged.splice(pos, 0, item)
      existing.add(item.id)
    }
    commit(merged)
    if (deletedEntries.length > 0) setSelectedId(deletedEntries[0].item.id)
    host.notify({ kind: 'success', message: t('manage.undone') })
  }

  function dispatch(action) {
    if (action.type === 'insert') {
      const sn = list.find(s => s.id === action.id)
      if (sn) void insertSnippet(sn)
      return
    }
    if (action.type === 'select') {
      guardDirty(() => {
        setSelectedId(action.id)
        setEditing(null)
        setEditInitial(null)
        setView('preview')
        setPendingDel(null)
      })
      return
    }
    if (action.type === 'delete') {
      const idx = list.findIndex(s => s.id === action.id)
      if (idx < 0) return
      const removed = list[idx]
      const next = removeSnippet(list, action.id)
      commit(next)
      if (selectedId === action.id) {
        const nextSelected = next[Math.min(idx, next.length - 1)] || null
        setSelectedId(nextSelected ? nextSelected.id : null)
        setView('preview')
      }
      setPendingDel(null)
      host.notify({
        kind: 'info',
        message: t('manage.singleDeleted'),
        durationMs: UNDO_TOAST_MS,
        action: {
          label: t('manage.undo'),
          onClick: () => restoreDeleted([{ item: removed, index: idx }])
        }
      })
      return
    }
    if (action.type === 'batch-delete') {
      const deletedEntries = []
      const next = []
      list.forEach((item, index) => {
        if (checkedIds.has(item.id)) deletedEntries.push({ item, index })
        else next.push(item)
      })
      if (deletedEntries.length === 0) return
      commit(next)
      if (selectedId && checkedIds.has(selectedId)) {
        setSelectedId(next.length > 0 ? next[0].id : null)
        setView('preview')
      }
      setCheckedIds(new Set())
      setSelectMode(false)
      setBatchArm(false)
      host.notify({
        kind: 'info',
        message: `${deletedEntries.length} ${t('manage.batchDeleted')}`,
        durationMs: UNDO_TOAST_MS,
        action: {
          label: t('manage.undo'),
          onClick: () => restoreDeleted(deletedEntries)
        }
      })
      return
    }
    if (action.type === 'batch-toggle') {
      const next = list.map(s => (checkedIds.has(s.id) ? { ...s, enabled: action.enabled !== false } : s))
      commit(next)
      setBatchArm(false)
      return
    }
    if (action.type === 'arm-batch-delete') {
      setBatchArm(true)
      return
    }
    if (action.type === 'arm-delete') {
      setPendingDel(pendingDel === action.id ? null : action.id)
      return
    }
    if (action.type === 'toggle') {
      const sn = list.find(x => x.id === action.id)
      if (!sn) return
      commit(updateSnippet(list, sn.id, { enabled: sn.enabled === false }))
      return
    }
    if (action.type === 'pin') {
      const sn = list.find(x => x.id === action.id)
      if (!sn) return
      commit(updateSnippet(list, sn.id, { pinned: !sn.pinned }))
      return
    }
    if (action.type === 'duplicate') {
      const { list: next, createdId } = duplicateSnippet(list, action.id, t('manage.copySuffix'))
      if (!createdId) return
      commit(next)
      setSelectedId(createdId)
      setView('preview')
      host.notify({ kind: 'success', message: t('notify.duplicated') })
      return
    }
    if (action.type === 'reorder') {
      commit(reorderSnippet(list, action.fromId, action.toId))
    }
  }

  function saveDraft() {
    if (!draftValid) return
    const clean = {
      label: editing.label.trim(),
      description: editing.description.trim(),
      text: editing.text,
      tags: editing.tags
    }
    let savedId = editing.id
    if (editing.id) {
      commit(updateSnippet(list, editing.id, clean))
    } else {
      const next = addSnippet(list, clean)
      savedId = next[next.length - 1].id
      commit(next)
    }
    setSelectedId(savedId)
    setEditing(null)
    setEditInitial(null)
    setDiscardArm(false)
    setView('preview')
  }
  saveDraftRef.current = saveDraft

  const quickCombos = getEffectiveQuickCombos()
  const quickKeys = quickCombos.length > 0 ? formatComboToKeys(quickCombos[0]) : []
  const canOpenKeybindSettings = typeof pluginRunAction === 'function'

  const allFilteredChecked = filtered.length > 0 && filtered.every(sn => checkedIds.has(sn.id))
  const selectedVars = selected ? detectTemplateVars(selected.text) : []
  const selectedLines = selected ? selected.text.split('\n').length : 0
  const selectedChars = selected ? selected.text.length : 0

  return jsx(Dialog, {
    open: true,
    onOpenChange: o => {
      if (!o) {
        if (isEditDirty) {
          guardDirty(() => $managerOpen.set(false))
          return
        }
        $managerOpen.set(false)
      }
    },
    children: jsx(DialogContent, {
      style: DIALOG_SHELL_STYLE,
      bodyClassName: 'overflow-hidden p-0 flex flex-1 flex-col h-full gap-0',
      onOpenAutoFocus: e => e.preventDefault(),
      onEscapeKeyDown: e => {
        if (view === 'edit') {
          e.preventDefault()
          guardDirty(() => {
            setEditing(null)
            setEditInitial(null)
            setView('preview')
          })
        } else if (view === 'import') {
          e.preventDefault()
          setView('preview')
        }
      },
      children: jsxs('div', {
        style: SHELL_ROOT_STYLE,
        onKeyDown: e => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
            e.preventDefault()
            searchInputRef.current?.focus()
          }
        },
        children: [
          // ── Unified Top Header Bar ──────────────────────────────────────
          jsxs(
            'header',
            {
              style: TOP_HEADER_STYLE,
              children: [
                jsxs(
                  'div',
                  {
                    style: { display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 },
                    children: [
                      jsx(Codicon, { name: 'sparkle', size: '1rem', style: { color: 'var(--primary)', flexShrink: 0 } }, 'ic'),
                      jsx(DialogTitle, { style: { fontSize: '1rem', fontWeight: 600 }, children: t('manage.title') }, 'ttl'),
                      jsx(
                        Badge,
                        {
                          variant: 'muted',
                          children: `${t('manage.countTotal')} ${list.length} · ${t('manage.countEnabled')} ${enabledCount}`
                        },
                        'cnt'
                      ),
                      jsx(DialogDescription, { className: 'sr-only', children: t('manage.desc') }, 'desc')
                    ]
                  },
                  'left'
                ),
                jsxs(
                  'div',
                  {
                    style: { display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 },
                    children: [
                      jsxs(
                        'button',
                        {
                          type: 'button',
                          title: t('manage.shortcutTip'),
                          onClick: () => {
                            if (!canOpenKeybindSettings) return
                            guardDirty(() => {
                              $managerOpen.set(false)
                              pluginRunAction('keybinds.openPanel')
                            })
                          },
                          style: {
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            border: '1px solid var(--ui-stroke-tertiary)',
                            background: 'transparent',
                            color: 'var(--ui-text-tertiary)',
                            fontSize: '0.7rem',
                            cursor: canOpenKeybindSettings ? 'pointer' : 'default'
                          },
                          children: [
                            jsx('span', { children: t('manage.shortcutLabel') }, 'sl'),
                            quickKeys.length > 0 && typeof KbdGroup === 'function'
                              ? jsx(KbdGroup, { keys: quickKeys, size: 'sm', variant: 'ghost' }, 'kbd')
                              : jsx(
                                  'span',
                                  { style: { color: 'var(--ui-text-secondary)', fontWeight: 500 }, children: quickKeys.length > 0 ? quickKeys.join('+') : t('manage.shortcutUnbound') },
                                  'fb'
                                )
                          ]
                        },
                        'shortcut'
                      ),
                      jsx(
                        Button,
                        {
                          variant: 'default',
                          size: 'sm',
                          onClick: () => startNew(''),
                          children: [jsx(Codicon, { name: 'add', size: '0.8rem' }, 'i'), t('manage.add')]
                        },
                        'new'
                      )
                    ]
                  },
                  'right'
                )
              ]
            },
            'header'
          ),

          // ── Master-Detail Full-Height Split Body ────────────────────────
          jsxs(
            'div',
            {
              style: SPLIT_BODY_STYLE,
              children: [
                // ── Left Column (Master Rail) ─────────────────────────────
                jsxs(
                  'aside',
                  {
                    style: LEFT_PANE_STYLE,
                    children: [
                      jsxs(
                        'div',
                        {
                          style: LEFT_CONTROLS_STYLE,
                          children: [
                            jsx(
                              SearchField,
                              {
                                variant: 'box',
                                value: search,
                                onChange: setSearch,
                                placeholder: t('manage.searchPh'),
                                inputRef: searchInputRef,
                                escapeClears: true
                              },
                              'search'
                            ),
                            jsx(
                              SegmentedControl,
                              {
                                value: statusFilter,
                                onChange: setStatusFilter,
                                sizing: 'equal',
                                className: 'w-full',
                                options: [
                                  { id: 'all', label: t('manage.statusAll') },
                                  { id: 'enabled', label: t('manage.statusEnabled') },
                                  { id: 'disabled', label: t('manage.statusDisabled') }
                                ]
                              },
                              'status'
                            ),
                            allTags.length > 0
                              ? jsx(
                                  'div',
                                  {
                                    style: TAG_BAR_STYLE,
                                    children: allTags.map(tag =>
                                      jsx(
                                        'button',
                                        {
                                          type: 'button',
                                          style: {
                                            ...TAG_CHIP_BTN_STYLE,
                                            ...(tagFilter === tag ? TAG_CHIP_BTN_ACTIVE_STYLE : null)
                                          },
                                          onClick: () => setTagFilter(tagFilter === tag ? null : tag),
                                          children: `#${tag}`
                                        },
                                        tag
                                      )
                                    )
                                  },
                                  'tags'
                                )
                              : null
                          ]
                        },
                        'controls'
                      ),
                      jsx(
                        'div',
                        {
                          ref: listRef,
                          className: 'scroll-fade-y',
                          style: LEFT_LIST_STYLE,
                          children:
                            list.length === 0
                              ? jsx(EmptyState, {
                                  title: t('manage.emptyTitle'),
                                  description: t('manage.emptyDesc'),
                                  action: jsx(Button, {
                                    variant: 'outline',
                                    size: 'sm',
                                    onClick: () => startNew(''),
                                    children: t('manage.add')
                                  })
                                }, 'empty')
                              : filtered.length === 0
                                ? jsx(EmptyState, {
                                    title: t('manage.noMatchTitle'),
                                    description: t('manage.noMatchDesc'),
                                    action: jsx(Button, {
                                      variant: 'outline',
                                      size: 'sm',
                                      onClick: () => {
                                        setSearch('')
                                        setTagFilter(null)
                                        setStatusFilter('all')
                                      },
                                      children: t('manage.resetFilters')
                                    })
                                  }, 'nomatch')
                                : filtered.map((sn, i) =>
                                    jsx(
                                      SnippetRow,
                                      {
                                        snippet: sn,
                                        list: filtered,
                                        listRef,
                                        index: i,
                                        dispatch,
                                        t,
                                        selected: sn.id === selectedId && view !== 'import',
                                        canDrag: dragEnabled,
                                        selectMode,
                                        checked: checkedIds.has(sn.id),
                                        onToggleCheck: id =>
                                          setCheckedIds(prev => {
                                            const next = new Set(prev)
                                            if (next.has(id)) next.delete(id)
                                            else next.add(id)
                                            return next
                                          })
                                      },
                                      sn.id
                                    )
                                  )
                        },
                        'list'
                      ),
                      jsxs(
                        'div',
                        {
                          style: LEFT_FOOTER_STYLE,
                          children: selectMode
                            ? [
                                jsxs(
                                  'span',
                                  {
                                    style: { fontSize: '0.72rem', color: 'var(--ui-text-tertiary)', marginRight: 'auto' },
                                    children: [checkedIds.size, ' ', t('manage.selectedCount')]
                                  },
                                  'cnt'
                                ),
                                jsx(
                                  Button,
                                  {
                                    variant: 'ghost',
                                    size: 'xs',
                                    disabled: filtered.length === 0,
                                    onClick: () =>
                                      setCheckedIds(allFilteredChecked ? new Set() : new Set(filtered.map(s => s.id))),
                                    children: allFilteredChecked ? t('manage.unselectAll') : t('manage.selectAll')
                                  },
                                  'all'
                                ),
                                jsx(
                                  Button,
                                  {
                                    variant: 'ghost',
                                    size: 'xs',
                                    disabled: checkedIds.size === 0,
                                    onClick: () => dispatch({ type: 'batch-toggle', enabled: true }),
                                    children: t('manage.enableSelected')
                                  },
                                  'en'
                                ),
                                jsx(
                                  Button,
                                  {
                                    variant: 'ghost',
                                    size: 'xs',
                                    disabled: checkedIds.size === 0,
                                    onClick: () => dispatch({ type: 'batch-toggle', enabled: false }),
                                    children: t('manage.disableSelected')
                                  },
                                  'dis'
                                ),
                                jsx(
                                  Button,
                                  {
                                    variant: batchArm ? 'destructiveOutline' : 'ghost',
                                    size: 'xs',
                                    disabled: checkedIds.size === 0,
                                    onClick: () => dispatch({ type: batchArm ? 'batch-delete' : 'arm-batch-delete' }),
                                    children: batchArm ? t('manage.batchConfirmDel') : t('manage.batchDelete')
                                  },
                                  'del'
                                ),
                                jsx(
                                  Button,
                                  {
                                    variant: 'outline',
                                    size: 'xs',
                                    onClick: () => {
                                      setSelectMode(false)
                                      setCheckedIds(new Set())
                                      setBatchArm(false)
                                    },
                                    children: t('manage.cancelSelect')
                                  },
                                  'done'
                                )
                              ]
                            : [
                                jsx(
                                  Button,
                                  {
                                    variant: 'ghost',
                                    size: 'xs',
                                    disabled: list.length === 0,
                                    onClick: () => {
                                      setSelectMode(true)
                                      setCheckedIds(new Set())
                                      setBatchArm(false)
                                      setPendingDel(null)
                                    },
                                    children: [
                                      jsx(Codicon, { name: 'checklist', size: '0.78rem' }, 'i'),
                                      t('manage.select')
                                    ]
                                  },
                                  'sel'
                                ),
                                jsx('span', { style: { flex: 1 } }, 'sp'),
                                jsx(
                                  Button,
                                  {
                                    variant: 'ghost',
                                    size: 'xs',
                                    onClick: () =>
                                      guardDirty(() => {
                                        setImportText('')
                                        setImportMode('merge')
                                        setView('import')
                                      }),
                                    children: [
                                      jsx(Codicon, { name: 'cloud-download', size: '0.78rem' }, 'i'),
                                      t('manage.import')
                                    ]
                                  },
                                  'imp'
                                ),
                                jsx(
                                  Button,
                                  {
                                    variant: 'ghost',
                                    size: 'xs',
                                    disabled: list.length === 0,
                                    onClick: () => void exportAll(),
                                    children: [
                                      jsx(Codicon, { name: 'cloud-upload', size: '0.78rem' }, 'i'),
                                      t('manage.export')
                                    ]
                                  },
                                  'exp'
                                )
                              ]
                        },
                        'lfooter'
                      )
                    ]
                  },
                  'left'
                ),

                // ── Right Column (Detail / Edit / Import — Shared Skeleton) ─
                view === 'edit' && editing
                  ? jsxs(
                      'main',
                      {
                        style: RIGHT_PANE_STYLE,
                        children: [
                          jsxs(
                            'div',
                            {
                              style: RIGHT_HEADER_STYLE,
                              children: [
                                jsx(
                                  'h3',
                                  {
                                    style: { fontSize: '1rem', fontWeight: 600, margin: 0, color: 'var(--foreground)' },
                                    children: editing.id ? t('manage.editTitle') : t('manage.addTitle')
                                  },
                                  't'
                                ),
                                jsx(
                                  'p',
                                  {
                                    style: { fontSize: '0.75rem', margin: 0, color: 'var(--ui-text-tertiary)' },
                                    children: t('manage.formDesc')
                                  },
                                  'd'
                                )
                              ]
                            },
                            'eh'
                          ),
                          jsx(
                            'div',
                            {
                              style: RIGHT_MAIN_STYLE,
                              children: jsx(SnippetForm, {
                                draft: editing,
                                onDraft: setEditing,
                                t,
                                onSubmit: saveDraft
                              })
                            },
                            'em'
                          ),
                          jsxs(
                            'div',
                            {
                              style: RIGHT_FOOTER_STYLE,
                              children: [
                                jsx(
                                  'span',
                                  {
                                    style: { fontSize: '0.72rem', color: 'var(--ui-text-tertiary)', marginRight: 'auto' },
                                    children: t('manage.formHint')
                                  },
                                  'hint'
                                ),
                                jsx(
                                  Button,
                                  {
                                    variant: discardArm ? 'destructiveOutline' : 'outline',
                                    size: 'sm',
                                    onClick: () =>
                                      guardDirty(() => {
                                        setEditing(null)
                                        setEditInitial(null)
                                        setView('preview')
                                      }),
                                    children: discardArm ? t('manage.discardChanges') : t('manage.cancel')
                                  },
                                  'cancel'
                                ),
                                jsx(
                                  Button,
                                  {
                                    variant: 'default',
                                    size: 'sm',
                                    disabled: !draftValid,
                                    onClick: saveDraft,
                                    children: t('manage.save')
                                  },
                                  'save'
                                )
                              ]
                            },
                            'ef'
                          )
                        ]
                      },
                      'edit'
                    )
                  : view === 'import'
                    ? jsxs(
                        'main',
                        {
                          style: RIGHT_PANE_STYLE,
                          children: [
                            jsxs(
                              'div',
                              {
                                style: RIGHT_HEADER_STYLE,
                                children: [
                                  jsx(
                                    'h3',
                                    {
                                      style: { fontSize: '1rem', fontWeight: 600, margin: 0, color: 'var(--foreground)' },
                                      children: t('manage.importTitle')
                                    },
                                    't'
                                  ),
                                  jsx(
                                    'p',
                                    {
                                      style: { fontSize: '0.75rem', margin: 0, color: 'var(--ui-text-tertiary)' },
                                      children: t('manage.importDesc')
                                    },
                                    'd'
                                  )
                                ]
                              },
                              'ih'
                            ),
                            jsxs(
                              'div',
                              {
                                style: RIGHT_MAIN_STYLE,
                                children: [
                                  jsxs(
                                    'div',
                                    {
                                      style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', flexShrink: 0 },
                                      children: [
                                        jsx(
                                          SegmentedControl,
                                          {
                                            value: importMode,
                                            onChange: setImportMode,
                                            sizing: 'content',
                                            options: [
                                              { id: 'merge', label: t('manage.importModeMerge') },
                                              { id: 'overwrite', label: t('manage.importModeOverwrite') }
                                            ]
                                          },
                                          'seg'
                                        ),
                                        jsxs(
                                          'div',
                                          {
                                            style: { display: 'flex', alignItems: 'center', gap: '8px' },
                                            children: [
                                              jsx(
                                                'input',
                                                {
                                                  ref: fileInputRef,
                                                  type: 'file',
                                                  accept: '.json,application/json',
                                                  style: { display: 'none' },
                                                  onChange: handleFileImport
                                                },
                                                'file'
                                              ),
                                              jsx(
                                                Button,
                                                {
                                                  variant: 'outline',
                                                  size: 'xs',
                                                  onClick: () => fileInputRef.current?.click(),
                                                  children: [
                                                    jsx(Codicon, { name: 'folder-opened', size: '0.75rem' }, 'i'),
                                                    t('manage.chooseFile')
                                                  ]
                                                },
                                                'pick'
                                              ),
                                              jsx(
                                                Button,
                                                {
                                                  variant: 'ghost',
                                                  size: 'xs',
                                                  disabled: list.length === 0,
                                                  onClick: () => {
                                                    if (downloadSnippetsFile(list)) {
                                                      host.notify({ kind: 'success', message: t('notify.downloaded') })
                                                    }
                                                  },
                                                  children: [
                                                    jsx(Codicon, { name: 'desktop-download', size: '0.75rem' }, 'i'),
                                                    t('manage.downloadJson')
                                                  ]
                                                },
                                                'dl'
                                              )
                                            ]
                                          },
                                          'files'
                                        )
                                      ]
                                    },
                                    'modebar'
                                  ),
                                  jsx(
                                    'p',
                                    {
                                      style: { fontSize: '0.75rem', margin: 0, color: 'var(--ui-text-tertiary)', flexShrink: 0 },
                                      children:
                                        importMode === 'overwrite'
                                          ? t('manage.importModeOverwriteDesc')
                                          : t('manage.importModeMergeDesc')
                                    },
                                    'mdesc'
                                  ),
                                  jsx(
                                    Textarea,
                                    {
                                      value: importText,
                                      onChange: e => setImportText(e.target.value),
                                      placeholder: t('manage.importPh'),
                                      style: {
                                        flex: 1,
                                        minHeight: '200px',
                                        resize: 'none',
                                        fontFamily: 'var(--dt-font-mono)',
                                        fontSize: '0.78rem',
                                        lineHeight: 1.6,
                                        padding: '12px 14px'
                                      }
                                    },
                                    'box'
                                  )
                                ]
                              },
                              'im'
                            ),
                            jsxs(
                              'div',
                              {
                                style: { ...RIGHT_FOOTER_STYLE, justifyContent: 'flex-end' },
                                children: [
                                  jsx(
                                    Button,
                                    {
                                      variant: 'outline',
                                      size: 'sm',
                                      onClick: () => setView('preview'),
                                      children: t('manage.cancel')
                                    },
                                    'cancel'
                                  ),
                                  jsx(
                                    Button,
                                    {
                                      variant: 'default',
                                      size: 'sm',
                                      disabled: importText.trim() === '',
                                      onClick: () => importFrom(importText, importMode === 'overwrite'),
                                      children:
                                        importMode === 'overwrite' ? t('manage.importOverwrite') : t('manage.importMerge')
                                    },
                                    'go'
                                  )
                                ]
                              },
                              'if'
                            )
                          ]
                        },
                        'import'
                      )
                    : selected
                      ? jsxs(
                          'main',
                          {
                            style: RIGHT_PANE_STYLE,
                            children: [
                              // Detail Header (single source of truth: title + pin + enable switch + tags + description)
                              jsxs(
                                'div',
                                {
                                  style: RIGHT_HEADER_STYLE,
                                  children: [
                                    jsxs(
                                      'div',
                                      {
                                        style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minWidth: 0 },
                                        children: [
                                          jsxs(
                                            'div',
                                            {
                                              style: { display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 },
                                              children: [
                                                jsx(
                                                  'h3',
                                                  {
                                                    style: {
                                                      margin: 0,
                                                      fontSize: '1.05rem',
                                                      fontWeight: 600,
                                                      letterSpacing: '-0.01em',
                                                      minWidth: 0,
                                                      overflow: 'hidden',
                                                      whiteSpace: 'nowrap',
                                                      textOverflow: 'ellipsis',
                                                      color:
                                                        selected.enabled === false
                                                          ? 'color-mix(in srgb, var(--ui-text-tertiary) 68%, transparent)'
                                                          : 'var(--foreground)'
                                                    },
                                                    children: selected.label
                                                  },
                                                  'title'
                                                ),
                                                selected.pinned
                                                  ? jsx(Badge, { variant: 'default', size: 'xs', children: t('manage.pinnedBadge') }, 'pb')
                                                  : null
                                              ]
                                            },
                                            'tl'
                                          ),
                                          jsxs(
                                            'div',
                                            {
                                              style: { display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 },
                                              children: [
                                                jsx(
                                                  Button,
                                                  {
                                                    variant: selected.pinned ? 'secondary' : 'ghost',
                                                    size: 'xs',
                                                    title: selected.pinned ? t('manage.unpin') : t('manage.pin'),
                                                    onClick: () => dispatch({ type: 'pin', id: selected.id }),
                                                    children: [
                                                      jsx(Codicon, {
                                                        name: selected.pinned ? 'pinned' : 'pin',
                                                        size: '0.75rem',
                                                        style: selected.pinned ? { color: 'var(--primary)' } : null
                                                      }, 'i'),
                                                      selected.pinned ? t('manage.unpin') : t('manage.pin')
                                                    ]
                                                  },
                                                  'pinbtn'
                                                ),
                                                jsxs(
                                                  'label',
                                                  {
                                                    style: { display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' },
                                                    title: t('manage.toggleLabel'),
                                                    children: [
                                                      jsx(Switch, {
                                                        size: 'xs',
                                                        checked: selected.enabled !== false,
                                                        onCheckedChange: () => dispatch({ type: 'toggle', id: selected.id })
                                                      }, 'sw'),
                                                      jsx(
                                                        'span',
                                                        {
                                                          style: { fontSize: '0.72rem', color: 'var(--ui-text-secondary)' },
                                                          children: selected.enabled === false ? t('manage.off') : t('manage.on')
                                                        },
                                                        'st'
                                                      )
                                                    ]
                                                  },
                                                  'en'
                                                )
                                              ]
                                            },
                                            'tr'
                                          )
                                        ]
                                      },
                                      'top'
                                    ),
                                    selected.description
                                      ? jsx(
                                          'p',
                                          {
                                            style: {
                                              margin: 0,
                                              fontSize: '0.78rem',
                                              lineHeight: 1.5,
                                              color: 'var(--ui-text-secondary)'
                                            },
                                            children: selected.description
                                          },
                                          'desc'
                                        )
                                      : null,
                                    (selected.tags || []).length > 0
                                      ? jsx(
                                          'div',
                                          {
                                            style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '2px' },
                                            children: (selected.tags || []).map(tag =>
                                              jsx(Badge, { variant: 'muted', children: `#${tag}` }, tag)
                                            )
                                          },
                                          'tags'
                                        )
                                      : null
                                  ]
                                },
                                'dh'
                              ),

                              // Prompt Content Stage (70%+ vertical weight belongs to the prompt itself)
                              jsxs(
                                'div',
                                {
                                  style: RIGHT_MAIN_STYLE,
                                  children: [
                                    jsxs(
                                      'div',
                                      {
                                        style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexShrink: 0, flexWrap: 'wrap' },
                                        children: [
                                          jsxs(
                                            'div',
                                            {
                                              style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
                                              children: [
                                                jsx(
                                                  'span',
                                                  {
                                                    style: { fontSize: '0.75rem', fontWeight: 500, color: 'var(--ui-text-secondary)' },
                                                    children: t('manage.contentLabel')
                                                  },
                                                  'cl'
                                                ),
                                                jsx(
                                                  'span',
                                                  {
                                                    style: { fontSize: '0.7rem', color: 'var(--ui-text-tertiary)' },
                                                    children: `${selectedChars} ${t('manage.charsUnit')} · ${selectedLines} ${t('manage.linesUnit')}`
                                                  },
                                                  'stats'
                                                ),
                                                ...selectedVars.map(v =>
                                                  jsx(
                                                    Badge,
                                                    { variant: 'default', size: 'xs', children: `{{${v}}}` },
                                                    `v-${v}`
                                                  )
                                                )
                                              ]
                                            },
                                            'meta'
                                          ),
                                          jsxs(
                                            'div',
                                            {
                                              style: { display: 'flex', alignItems: 'center', gap: '8px' },
                                              children: [
                                                jsx(
                                                  SegmentedControl,
                                                  {
                                                    value: previewMode,
                                                    onChange: setPreviewMode,
                                                    sizing: 'content',
                                                    options: [
                                                      { id: 'source', label: t('manage.modeSource') },
                                                      { id: 'markdown', label: t('manage.modePreview') }
                                                    ]
                                                  },
                                                  'pm'
                                                ),
                                                jsx(
                                                  Button,
                                                  {
                                                    variant: 'ghost',
                                                    size: 'xs',
                                                    onClick: () => void expandAndCopySnippet(selected, openSid, t),
                                                    children: [
                                                      jsx(Codicon, { name: 'copy', size: '0.75rem' }, 'i'),
                                                      t('manage.copy')
                                                    ]
                                                  },
                                                  'cp'
                                                )
                                              ]
                                            },
                                            'acts'
                                          )
                                        ]
                                      },
                                      'subbar'
                                    ),
                                    jsx(
                                      'div',
                                      {
                                        style: CONTENT_CARD_STYLE,
                                        children:
                                          previewMode === 'markdown' && typeof Streamdown === 'function'
                                            ? jsx('div', {
                                                style: PREVIEW_PROSE_STYLE,
                                                children: jsx(Streamdown, {
                                                  mode: 'static',
                                                  controls: false,
                                                  parseIncompleteMarkdown: false,
                                                  children: selected.text
                                                })
                                              })
                                            : jsx('pre', { style: SOURCE_PRE_STYLE, children: selected.text })
                                      },
                                      'card'
                                    )
                                  ]
                                },
                                'dm'
                              ),

                              // Detail Action Bar (Clear 3-tier Contrast: Primary / Secondary / Danger)
                              jsxs(
                                'div',
                                {
                                  style: RIGHT_FOOTER_STYLE,
                                  children: [
                                    jsx(
                                      Button,
                                      {
                                        variant: 'default',
                                        size: 'sm',
                                        disabled: selected.enabled === false,
                                        onClick: () => void insertSnippet(selected),
                                        children: [
                                          jsx(Codicon, { name: 'arrow-right', size: '0.8rem' }, 'i'),
                                          t('manage.insert')
                                        ]
                                      },
                                      'ins'
                                    ),
                                    jsx(
                                      Button,
                                      {
                                        variant: 'outline',
                                        size: 'sm',
                                        onClick: () => openEdit(selected),
                                        children: [
                                          jsx(Codicon, { name: 'edit', size: '0.78rem' }, 'i'),
                                          t('manage.edit')
                                        ]
                                      },
                                      'ed'
                                    ),
                                    jsx(
                                      Button,
                                      {
                                        variant: 'ghost',
                                        size: 'sm',
                                        onClick: () => dispatch({ type: 'duplicate', id: selected.id }),
                                        children: [
                                          jsx(Codicon, { name: 'files', size: '0.78rem' }, 'i'),
                                          t('manage.duplicate')
                                        ]
                                      },
                                      'dup'
                                    ),
                                    jsx(
                                      Button,
                                      {
                                        variant: pendingDel === selected.id ? 'destructiveOutline' : 'ghost',
                                        size: 'sm',
                                        style:
                                          pendingDel === selected.id
                                            ? { marginLeft: 'auto' }
                                            : { marginLeft: 'auto', color: 'var(--ui-text-tertiary)' },
                                        onClick: () =>
                                          dispatch({
                                            type: pendingDel === selected.id ? 'delete' : 'arm-delete',
                                            id: selected.id
                                          }),
                                        children: [
                                          jsx(Codicon, { name: 'trash', size: '0.78rem' }, 'i'),
                                          pendingDel === selected.id ? t('manage.confirmDel') : t('manage.del')
                                        ]
                                      },
                                      'del'
                                    )
                                  ]
                                },
                                'df'
                              )
                            ]
                          },
                          'detail'
                        )
                      : jsx(
                          'main',
                          {
                            style: { ...RIGHT_PANE_STYLE, justifyContent: 'center', alignItems: 'center', padding: '24px' },
                            children: jsx(EmptyState, {
                              title: t('manage.placeholderTitle'),
                              description: t('manage.placeholderDesc')
                            })
                          },
                          'empty'
                        )
              ]
            },
            'split'
          )
        ]
      })
    })
  })
}

// Single composer.top host component per mounted composer surface: claims the
// active slot ONCE so ManagerDialog and QuickPicker share the same host id
// (calling useComposerHostClaim separately in each child gave them different
// ids, causing ManagerDialog to shadow QuickPicker on resolveTargetHostKey).
function SnippetsComposerHost() {
  const claimed = useComposerHostClaim()
  return jsxs('span', {
    style: { display: 'contents' },
    children: [jsx(ManagerDialog, { claimed }, 'mgr'), jsx(QuickPicker, { claimed }, 'qp')]
  })
}

// ── Plugin Entry Point ────────────────────────────────────────────────────

export default {
  id: 'prompt-snippets',
  name: 'Prompt Snippets',
  description:
    'Prompt snippet library for Hermes Desktop: official `/` drawer-matched quick-picker (Ctrl+S), 80% Master-Detail manager with template variables, Markdown preview, drag reordering, #tag search, and right-click save.',
  register(ctx) {
    store = ctx.storage
    pluginOs = ctx.os || null
    pluginRunAction = typeof ctx.runAction === 'function' ? ctx.runAction : null

    const disposeI18n = ctx.i18n.register(LOCALES)
    const ti18n = ctx.i18n.t
    ti18nStatic = ti18n

    const registerStaticContributions = () => {
      // Composer "+" menu row
      ctx.register({
        id: 'my-snippets-menu-row',
        area: COMPOSER_AREAS.attachments,
        data: {
          label: ti18n('menu.label'),
          icon: 'wand',
          run: () => openManagerView()
        }
      })

      // ⌘K Command Palette entry (linked to action so live shortcut badge shows)
      ctx.register({
        id: 'open-my-snippets',
        area: PALETTE_AREA,
        data: {
          id: 'prompt-snippets.openManager',
          action: KEYBIND_ACTION_ID,
          label: ti18n('menu.label'),
          keywords: ['snippet', 'snippets', '片段', '提示词', 'prompt'],
          run: () => openManagerView()
        }
      })

      // Global keybind: directly registers default ['ctrl+s'] through Hermes's
      // native KEYBINDS_AREA (user overrides & clears persist natively in
      // hermes.desktop.keybinds; Reset restores ['ctrl+s']).
      ctx.register({
        id: 'my-snippets-keybind',
        area: KEYBINDS_AREA,
        data: {
          id: KEYBIND_ACTION_ID,
          category: 'composer',
          defaults: DEFAULT_QUICK_KEYBINDS,
          label: ti18n('menu.label'),
          run: () => handleQuickShortcut()
        }
      })

      // Composer right-click context menu: save selected text as snippet
      if (COMPOSER_AREAS.contextMenu) {
        ctx.register({
          id: 'save-selection-as-snippet',
          area: COMPOSER_AREAS.contextMenu,
          data: {
            items: context => {
              const sel = typeof context?.selection === 'string' ? context.selection.trim() : ''
              if (!sel) return []
              return [
                {
                  label: ti18n('menu.saveSelection'),
                  onSelect: () => openManagerView({ initialNewText: sel })
                }
              ]
            }
          }
        })
      }
    }

    registerStaticContributions()

    // Composer.top contribution host: renders one shared SnippetsComposerHost
    // per visible composer so ManagerDialog and QuickPicker share one host id.
    ctx.register({
      id: 'snippets-manager-host',
      area: COMPOSER_AREAS.top,
      render: () => jsx(SnippetsComposerHost, {})
    })

    // Re-evaluate register-time strings when app language switches live.
    let lastLang = typeof document !== 'undefined' ? document.documentElement.lang : ''
    const langObserver =
      typeof MutationObserver !== 'undefined' && typeof document !== 'undefined'
        ? new MutationObserver(() => {
            const lang = document.documentElement.lang
            if (!lang || lang === lastLang) return
            lastLang = lang
            registerStaticContributions()
          })
        : null
    if (langObserver) {
      langObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
    }

    if (typeof ctx.onDispose === 'function') {
      ctx.onDispose(() => {
        if (langObserver) langObserver.disconnect()
        store = null
        pluginOs = null
        pluginRunAction = null
        activeEditSave = null
        ti18nStatic = null
        openSid = null
        $activeHostKey.set(null)
        $pendingNewText.set(null)
        $quickOpen.set(false)
        $managerOpen.set(false)
        $dragFromId.set(null)
        $dragOverId.set(null)
        mountedHosts.clear()
        if (typeof document !== 'undefined') delete document.body.dataset.snippetsCommitting
        if (typeof disposeI18n === 'function') disposeI18n()
      })
    }
  }
}
