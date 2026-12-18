/**
 * Prompt Snippets v2.5.0 — custom composer prompt snippets for Hermes Desktop.
 * 100% SDK-only (@hermes/plugin-sdk + react), zero build step.
 */
import {
  Badge, Button, Checkbox, Codicon, COMPOSER_AREAS, Dialog, DialogContent,
  DialogDescription, DialogTitle, EmptyState, Input, isSubmitEnter, KbdGroup,
  KEYBINDS_AREA, PALETTE_AREA, Popover, PopoverContent, PopoverTrigger,
  randomUuid, SearchField, SegmentedControl, Streamdown, Textarea,
  atom, host, useComposerSession, usePluginI18n, useValue, writeClipboardText
} from '@hermes/plugin-sdk'
import { jsx, jsxs } from 'react/jsx-runtime'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

const STORAGE_KEY = 'snippets-v1'
const SLOT_HISTORY_KEY = 'slot-history-v1'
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
      fieldLabel: 'Name *', fieldLabelPh: 'e.g. Code review — strict mode',
      fieldDesc: 'Description (optional)', fieldDescPh: 'One line explaining when to use this snippet',
      fieldTags: 'Tags (optional)', fieldTagsPh: 'Type tag and press Enter…', existingTags: 'Existing:',
      fieldText: 'Prompt content *', fieldTextPh: 'Write the prompt text to insert into the composer…',
      varsLabel: 'Auto vars', slotsLabel: 'Slots',
      insertVarHint: 'Click or drag into prompt',
      varTrayMore: '+{n} more', varChipDragTip: 'Click to insert or drag directly into the prompt',
      insertVarGroupCommon: 'Everyday', insertVarGroupContext: 'Current workspace & chat',
      insertSlotBtn: 'Insert slot', insertSlotTip: 'Add a fill-in blank without memorizing any symbols',
      slotBuilderTitle: 'Add fill-in slot',
      slotBuilderName: 'What is this blank for? *', slotBuilderNamePh: 'e.g. task name, tone, audience',
      slotBuilderType: 'How to fill it when used',
      slotTypeText: 'Short text', slotTypeSelect: 'Quick choices', slotTypeMulti: 'Long text',
      slotBuilderDefault: 'Default value (optional)', slotBuilderDefaultPh: 'Pre-filled value — press Enter to keep it',
      slotBuilderOptions: 'Choices (comma or newline separated) *', slotBuilderOptionsPh: 'Concise, Detailed, Casual',
      slotBuilderOptional: 'Allow leaving blank when sending',
      slotBuilderPreviewLabel: 'Auto-generated:',
      slotBuilderInsert: 'Insert slot',
      selectionToSlot: 'Set "{name}" as slot',
      selectionToSlotTip: 'Turn the selected text into a reusable {{slot}} blank',
      selectionUndo: 'Undo',
      varDraftName: 'Current draft', varDraftTip: 'Inserts text already in the chat box', varDraftSample: 'e.g. text in your chat box',
      varClipName: 'Clipboard', varClipTip: 'Inserts text you just copied', varClipSample: 'e.g. text you just copied',
      varCwdName: 'Folder path', varCwdTip: 'Full path of the current workspace folder', varCwdSample: 'e.g. /Users/you/project',
      varProjectName: 'Project name', varProjectTip: 'Name of the current workspace folder', varProjectSample: 'e.g. my-project',
      varProfileName: 'Profile', varProfileTip: 'Active Hermes profile name', varProfileSample: 'e.g. default',
      varModelName: 'Current model', varModelTip: 'AI model used in this chat', varModelSample: 'e.g. current AI model',
      varSessionName: 'Chat ID', varSessionTip: 'Unique ID of the current chat', varSessionSample: 'e.g. current chat ID',
      varDateName: 'Today’s date', varDateTip: 'Current date (YYYY-MM-DD)',
      varTimeName: 'Current time', varTimeTip: 'Current time (HH:mm)',
      varDatetimeName: 'Date & time', varDatetimeTip: 'Today’s date and time together',
      varWeekdayName: 'Day of week', varWeekdayTip: 'Today’s weekday (e.g. Friday)',
      varHelpBtn: 'Guide', varHelpTitle: 'How Dynamic Snippets Work',
      varHelpSubtitle: 'No code to memorize — just know two things: filled by system automatically, or filled by you when used.',
      guideTabQuick: 'Quick Start', guideTabVars: 'Auto Variables', guideTabSlots: 'Fill-in Slots',
      guideAutoTitle: 'Auto Variables · System fills it',
      guideAutoDesc: 'Automatically replaced with today’s date, your current draft, clipboard, or project name when inserted — nothing to type.',
      guideSlotTitle: 'Fill-in Slots · You fill it on use',
      guideSlotDesc: 'Pops up a tiny box when you pick the snippet with ⌃S, so you can fill changing details like task name or tone before sending.',
      guideAutoBadgeEx: 'auto →', guideSlotBadgeEx: 'prompts on use',
      guideExampleTitle: 'Example: what you write vs. what happens when used',
      guideExampleWrite: 'What you write in the snippet',
      guideExampleResult: 'When you pick it with ⌃S',
      guideExampleTplBefore: 'Rewrite ', guideExampleTplMid1: ' in a ', guideExampleTplMid2: ' style, save as ', guideExampleTplAfter: '.md',
      guideExampleStyleKey: 'style', guideExampleChoice1: 'Concise', guideExampleChoice2: 'Casual', guideExampleSlotName: 'task',
      guideExampleResAuto: 'Auto-replaced with your draft and today’s date',
      guideExampleResSlot: 'Prompts clickable choices & a quick input box',
      guideTipsTitle: '2 handy shortcuts while editing',
      guideTip1: 'Type {{ inside the editor to pop up auto variables right away.',
      guideTip2: 'Highlight any word or <placeholder> in the editor, then click "Set as slot" at the bottom bar.',
      guideVarsEditHint: 'Click any item below to insert it directly at your cursor.',
      guideVarsBrowseHint: 'Open Edit mode to click or drag variables directly into your prompt.',
      guideClickInsert: 'Insert',
      guideSlotNoCode: 'No need to remember any symbols! Click "+ Insert slot" at the bottom-left of the editor and pick the style you want.',
      guideSlotInsertSample: 'Insert',
      guideSlotCard1Title: 'Simple blank', guideSlotCard1When: 'Details you type each time (e.g. task name, topic)',
      guideSlotCard1Sample: '{{task}}', guideSlotCard1Effect: 'Shows a single-line input box',
      guideSlotCard2Title: 'With a default', guideSlotCard2When: 'Usually the same, occasionally tweaked',
      guideSlotCard2Sample: '{{language=English}}', guideSlotCard2Effect: 'Pre-fills "English" — hit Enter to keep',
      guideSlotCard3Title: 'Quick choices', guideSlotCard3When: 'A few fixed styles so you just click instead of typing',
      guideSlotCard3Sample: '{{style|Concise|Detailed|Casual}}', guideSlotCard3Effect: 'Shows clickable option buttons',
      guideSlotCard4Title: 'Long text / Optional', guideSlotCard4When: 'Pasting big blocks or notes you may skip',
      guideSlotCard4Sample: '{{context:text}}', guideSlotCard4Sample2: '{{note?}}', guideSlotCard4Effect: 'Large paste box · optional can be left empty',
      guideSlotReuseTip: 'Using the same slot name multiple times only asks once and fills every copy automatically.',
      slotOptionalTag: 'Optional', slotMultiHint: '⌘↵ to send · ↵ newline', slotRecentLabel: 'Recent:',
      slotEmptyWarn: '{n} required slot(s) empty — click Send again to send anyway',
      slotSendAnyway: 'Send anyway',
      acHint: '↑↓ Select · ↵ Insert · Esc Close',
      draftWrapEmpty: 'Composer is empty — inserts directly',
      draftWrapCount: 'Wraps current draft ({n} chars)',
      badgeWrapDraft: 'Draft', badgeAutoVar: 'Auto', badgeSlotOne: 'Slot', badgeSlotMany: '{n} slots',
      tagsMore: '+{n} more', tagsLess: 'Less',
      simDraftLabel: '[Current draft]', simClipLabel: '[Clipboard]', slotSimPrefix: 'Fill',
      slotFillTitle: 'Fill in slots', slotFillDesc: 'Complete the fields below before inserting or sending.',
      slotFillBack: 'Back',
      formHint: '⌘S / ⌘↵ to save · Esc to cancel',
      unsavedWarn: 'You have unsaved changes. Click again to discard.',
      discardChanges: 'Discard changes', cancel: 'Cancel', save: 'Save',
      placeholderTitle: 'Select a snippet', placeholderDesc: 'Choose a snippet on the left to preview, edit, or insert.',
      contentLabel: 'Prompt content', modeSource: 'Source', modePreview: 'Preview', simulateExpand: 'Simulate',
      dblClickEditHint: 'Double-click to edit',
      charsUnit: 'chars', linesUnit: 'lines', insert: 'Insert', sendNow: 'Send',
      edit: 'Edit', duplicate: 'Duplicate', duplicateShort: 'Copy', copySuffix: ' (Copy)',
      del: 'Delete', confirmDel: 'Confirm', pin: 'Pin', pinnedShort: 'Pinned', unpin: 'Unpin',
      pinnedBadge: 'Pinned', on: 'Enabled', off: 'Disabled', toggleLabel: 'Enable or disable this snippet',
      import: 'Import', export: 'Export', copyJson: 'Copy JSON', copyJsonDesc: 'Copy all snippets to clipboard', downloadJson: 'Download .json', downloadJsonDesc: 'Save as a local backup file', chooseFile: 'Choose .json file',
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
      syncOn: 'File sync on', syncOff: 'File sync', syncShort: 'Sync', syncTip: 'Sync snippets.json in plugin data folder for backup & agent access'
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
      fieldLabel: '名称 *', fieldLabelPh: '如：代码审查 · 严格模式',
      fieldDesc: '描述（可选）', fieldDescPh: '一句话说明适用场景',
      fieldTags: '标签（可选）', fieldTagsPh: '输入标签后回车添加…', existingTags: '已有：',
      fieldText: '提示词正文 *', fieldTextPh: '编写插入到输入框的完整提示词…',
      varsLabel: '自动变量', slotsLabel: '填参槽位',
      insertVarHint: '变量（点一下或直接拖进正文）',
      varTrayMore: '更多 +{n}', varChipDragTip: '点击插入到光标处，或直接拖进正文任意位置',
      insertVarGroupCommon: '日常最常用', insertVarGroupContext: '当前窗口信息（进阶）',
      insertSlotBtn: '插入槽位', insertSlotTip: '添加每次用时再填的空位，不用记任何符号',
      slotBuilderTitle: '添加填参槽位',
      slotBuilderName: '这个空位叫什么 *', slotBuilderNamePh: '如：任务名、风格、目标受众',
      slotBuilderType: '用的时候怎么填',
      slotTypeText: '单行输入', slotTypeSelect: '几个选项点选', slotTypeMulti: '大段多行',
      slotBuilderDefault: '默认先填好什么（可不填）', slotBuilderDefaultPh: '如：中文（不改可直接回车）',
      slotBuilderOptions: '有哪些选项（逗号或换行隔开）*', slotBuilderOptionsPh: '专业简洁, 通俗口语, 犀利直接',
      slotBuilderOptional: '可以不填（留空也能直接发送）',
      slotBuilderPreviewLabel: '自动生成：',
      slotBuilderInsert: '插入到正文',
      selectionToSlot: '设为槽位「{name}」',
      selectionToSlotTip: '把当前选中的文字直接变成可填写的 {{槽位}}',
      selectionUndo: '撤销',
      varDraftName: '输入框草稿', varDraftTip: '自动带入你聊天框里已经打好的文字', varDraftSample: '例：聊天框里正在写的字',
      varClipName: '剪贴板内容', varClipTip: '自动粘贴你刚刚复制的文字', varClipSample: '例：刚刚复制的文字',
      varCwdName: '文件夹路径', varCwdTip: '当前打开工作文件夹的完整路径', varCwdSample: '例：/Users/你/项目',
      varProjectName: '当前项目名', varProjectTip: '当前打开的文件夹名称', varProjectSample: '例：my-project',
      varProfileName: '账号配置', varProfileTip: '当前使用的 Hermes 配置名', varProfileSample: '例：default',
      varModelName: '当前模型', varModelTip: '当前对话正在使用的 AI 模型名', varModelSample: '例：当前对话模型',
      varSessionName: '会话编号', varSessionTip: '当前对话的唯一编号（交接排查用）', varSessionSample: '例：当前会话编号',
      varDateName: '今天日期', varDateTip: '自动填入今天的日期 (YYYY-MM-DD)',
      varTimeName: '当前时间', varTimeTip: '自动填入现在几点几分 (HH:mm)',
      varDatetimeName: '日期和时间', varDatetimeTip: '自动填入今天的日期加时间',
      varWeekdayName: '今天星期几', varWeekdayTip: '自动填入今天是星期几（防 AI 算错周几）',
      varHelpBtn: '用法', varHelpTitle: '怎么写动态提示词',
      varHelpSubtitle: '不用背代码，只要分清两件事：系统帮你自动填，还是用时弹窗让你填。',
      guideTabQuick: '快速看懂', guideTabVars: '自动变量', guideTabSlots: '填参槽位',
      guideAutoTitle: '自动变量 · 系统帮你填',
      guideAutoDesc: '写好后不用管，每次插入片段时，自动换成今天日期、当前草稿、剪贴板或项目名。',
      guideSlotTitle: '填参槽位 · 用时弹窗填',
      guideSlotDesc: '每次任务名、风格或对象不一样时用。按 ⌃S 选中片段时，会先弹个小框让你填完再发。',
      guideAutoBadgeEx: '自动变成', guideSlotBadgeEx: '用时弹窗填',
      guideExampleTitle: '举个例子：写完模板，实际用起来长什么样？',
      guideExampleWrite: '你写进模板里的内容',
      guideExampleResult: '按 ⌃S 选用片段时看到的样子',
      guideExampleTplBefore: '帮我把 ', guideExampleTplMid1: ' 改成 ', guideExampleTplMid2: ' 风格，保存到 ', guideExampleTplAfter: '.md',
      guideExampleStyleKey: '风格', guideExampleChoice1: '简洁', guideExampleChoice2: '口语', guideExampleSlotName: '任务名',
      guideExampleResAuto: '自动替换成你的草稿和今天日期',
      guideExampleResSlot: '弹出点选按钮和输入框，填完再发',
      guideTipsTitle: '编辑时的 2 个顺手技巧',
      guideTip1: '在编辑框里直接打 {{ ，会自动弹出变量列表，回车就能插进去。',
      guideTip2: '用鼠标选中正文里任意文字（比如 <任务名> 或某个词），左下角会出现「设为槽位」，点一下就能一键转换。',
      guideVarsEditHint: '点下面任意一项，直接插到编辑框光标处（不用手敲大括号）。',
      guideVarsBrowseHint: '点「编辑」进入编辑模式后，可在编辑框底部直接点选或拖入变量。',
      guideClickInsert: '插入',
      guideSlotNoCode: '不用记任何符号！编辑时点左下角「+ 插入槽位」，选好填法会自动帮你生成。下面 4 种常见效果供参考：',
      guideSlotInsertSample: '插入示例',
      guideSlotCard1Title: '普通填空', guideSlotCard1When: '每次都要手动改的词（如任务名、主题）',
      guideSlotCard1Sample: '{{任务名}}', guideSlotCard1Effect: '弹出一个单行输入框',
      guideSlotCard2Title: '带默认值', guideSlotCard2When: '大多数时候固定、偶尔想改（如默认用中文）',
      guideSlotCard2Sample: '{{语言=中文}}', guideSlotCard2Effect: '预先填好「中文」，不改直接回车',
      guideSlotCard3Title: '几个选项点选', guideSlotCard3When: '固定几种风格或语气，不想每次打字',
      guideSlotCard3Sample: '{{风格|简洁|详细|口语}}', guideSlotCard3Effect: '弹出 3 个按钮，点一下就选好',
      guideSlotCard4Title: '大段粘贴 / 可以不填', guideSlotCard4When: '要贴大段材料，或者有时不想填',
      guideSlotCard4Sample: '{{背景:text}}', guideSlotCard4Sample2: '{{补充?}}', guideSlotCard4Effect: '大号多行文本框 · 可选槽位留空也能直接发',
      guideSlotReuseTip: '贴心提示：同一个槽位名在正文里写多次，弹窗里只需填一次，所有地方自动同步。',
      slotOptionalTag: '可选', slotMultiHint: '⌘↵ 发送 · ↵ 换行', slotRecentLabel: '最近：',
      slotEmptyWarn: '还有 {n} 个必填槽位为空，再点一次确认直接发送',
      slotSendAnyway: '仍要发送',
      acHint: '↑↓ 选择 · ↵ 插入 · Esc 关闭',
      draftWrapEmpty: '当前输入框为空，将直接插入正文',
      draftWrapCount: '将包裹当前草稿（{n} 字）',
      badgeWrapDraft: '裹草稿', badgeAutoVar: '自动', badgeSlotOne: '槽位', badgeSlotMany: '{n}槽位',
      tagsMore: '+{n} 更多', tagsLess: '收起',
      simDraftLabel: '[当前草稿]', simClipLabel: '[剪贴板内容]', slotSimPrefix: '待填',
      slotFillTitle: '填写参数槽位', slotFillDesc: '填写以下槽位内容后，再插入输入框或直接发送。',
      slotFillBack: '返回详情',
      formHint: '⌘S / ⌘↵ 保存 · Esc 取消',
      unsavedWarn: '当前有未保存修改，再点一次放弃更改。',
      discardChanges: '放弃更改', cancel: '取消', save: '保存',
      placeholderTitle: '选择一个片段', placeholderDesc: '在左侧点选任意片段即可预览正文、编辑或插入输入框。',
      contentLabel: '提示词正文', modeSource: '源码', modePreview: '预览', simulateExpand: '模拟展开',
      dblClickEditHint: '双击正文进入编辑',
      charsUnit: '字', linesUnit: '行', insert: '插入输入框', sendNow: '直接发送',
      edit: '编辑', duplicate: '创建副本', duplicateShort: '副本', copySuffix: ' (副本)',
      del: '删除', confirmDel: '确认删除', pin: '置顶', pinnedShort: '已置顶', unpin: '取消置顶',
      pinnedBadge: '置顶', on: '已启用', off: '已停用', toggleLabel: '启用或停用该片段',
      import: '导入', export: '导出', copyJson: '复制 JSON', copyJsonDesc: '复制全部片段到剪贴板', downloadJson: '下载 .json 文件', downloadJsonDesc: '保存为本地备份文件', chooseFile: '选择 .json 文件',
      importTitle: '导入片段', importDesc: '粘贴导出的 JSON 数组，或直接加载本地 .json 备份文件。',
      importPh: '粘贴导出的 JSON 数组…', importMerge: '合并导入', importOverwrite: '覆盖导入',
      importModeMerge: '合并', importModeOverwrite: '覆盖',
      importModeMergeDesc: '保留本地已有 ID 的改动，仅追加新片段。',
      importModeOverwriteDesc: '用导入内容替换相同 ID 的片段，并追加新片段。',
      importSummaryValid: '已解析 {total} 条：新增 {added} 条 · 已存在 {existing} 条',
      importSummaryInvalid: 'JSON 格式无效（需要数组）',
      importOverwriteDone: '已覆盖导入', importUpdatedUnit: '条已更新',
      importUpdatedNone: '内容一致，无改动', copy: '复制', copied: '已复制到剪贴板',
      select: '批量', selectAll: '全选', unselectAll: '取消全选', cancelSelect: '完成',
      selectedCount: '已选', batchDelete: '删除', batchConfirmDel: '确认删除',
      batchAddTag: '+ 标签', batchTagPh: '输入标签名…', batchTagApply: '应用',
      batchDeleted: '条片段已删除', singleDeleted: '片段已删除',
      enableSelected: '启用', disableSelected: '停用', undo: '撤销', undone: '已撤销恢复',
      syncOn: '本地同步中', syncOff: '本地同步', syncShort: '同步', syncTip: '将片段同步至插件目录 snippets.json，方便备份与让 Hermes 直接维护'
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
      fieldLabel: '名稱 *', fieldLabelPh: '如：代碼審查 · 嚴格模式',
      fieldDesc: '描述（可選）', fieldDescPh: '一句話說明適用場景',
      fieldTags: '標籤（可選）', fieldTagsPh: '輸入標籤後按 Enter 加入…', existingTags: '已有：',
      fieldText: '提示詞正文 *', fieldTextPh: '編寫插入到輸入框的完整提示詞…',
      varsLabel: '自動變數', slotsLabel: '填參槽位',
      insertVarHint: '變數（點一下或直接拖進正文）',
      varTrayMore: '更多 +{n}', varChipDragTip: '點擊插入到游標處，或直接拖進正文任意位置',
      insertVarGroupCommon: '日常最常用', insertVarGroupContext: '目前視窗資訊（進階）',
      insertSlotBtn: '插入槽位', insertSlotTip: '加入每次使用時再填的空位，不用記任何符號',
      slotBuilderTitle: '加入填參槽位',
      slotBuilderName: '這個空位叫什麼 *', slotBuilderNamePh: '如：任務名、風格、目標受眾',
      slotBuilderType: '用的時候怎麼填',
      slotTypeText: '單行輸入', slotTypeSelect: '幾個選項點選', slotTypeMulti: '大段多行',
      slotBuilderDefault: '預設先填好什麼（可不填）', slotBuilderDefaultPh: '如：繁體中文（不改可直接按 Enter）',
      slotBuilderOptions: '有哪些選項（逗號或換行隔開）*', slotBuilderOptionsPh: '專業簡潔, 通俗口語, 犀利直接',
      slotBuilderOptional: '可以不填（留空也能直接發送）',
      slotBuilderPreviewLabel: '自動產生：',
      slotBuilderInsert: '插入到正文',
      selectionToSlot: '設為槽位「{name}」',
      selectionToSlotTip: '把目前選取的文字直接變成可填寫的 {{槽位}}',
      selectionUndo: '復原',
      varDraftName: '輸入框草稿', varDraftTip: '自動帶入你聊天框裡已經打好的文字', varDraftSample: '例：聊天框裡正在寫的字',
      varClipName: '剪貼簿內容', varClipTip: '自動貼上你剛剛複製的文字', varClipSample: '例：剛剛複製的文字',
      varCwdName: '資料夾路徑', varCwdTip: '目前開啟工作資料夾的完整路徑', varCwdSample: '例：/Users/你/專案',
      varProjectName: '目前專案名', varProjectTip: '目前開啟的資料夾名稱', varProjectSample: '例：my-project',
      varProfileName: '帳號設定', varProfileTip: '目前使用的 Hermes 設定名', varProfileSample: '例：default',
      varModelName: '目前模型', varModelTip: '目前對話正在使用的 AI 模型名', varModelSample: '例：目前對話模型',
      varSessionName: '會話編號', varSessionTip: '目前對話的唯一編號（交接排查用）', varSessionSample: '例：目前會話編號',
      varDateName: '今天日期', varDateTip: '自動填入今天的日期 (YYYY-MM-DD)',
      varTimeName: '目前時間', varTimeTip: '自動填入現在幾點幾分 (HH:mm)',
      varDatetimeName: '日期與時間', varDatetimeTip: '自動填入今天的日期加時間',
      varWeekdayName: '今天星期幾', varWeekdayTip: '自動填入今天是星期幾（防 AI 算錯星期）',
      varHelpBtn: '用法', varHelpTitle: '怎麼寫動態提示詞',
      varHelpSubtitle: '不用背程式碼，只要分清兩件事：系統幫你自動填，還是用時彈窗讓你填。',
      guideTabQuick: '快速看懂', guideTabVars: '自動變數', guideTabSlots: '填參槽位',
      guideAutoTitle: '自動變數 · 系統幫你填',
      guideAutoDesc: '寫好後不用管，每次插入片段時，自動換成今天日期、目前草稿、剪貼簿或專案名。',
      guideSlotTitle: '填參槽位 · 用時彈窗填',
      guideSlotDesc: '每次任務名、風格或對象不一樣時用。按 ⌃S 選中片段時，會先彈個小框讓你填完再發。',
      guideAutoBadgeEx: '自動變成', guideSlotBadgeEx: '用時彈窗填',
      guideExampleTitle: '舉個例子：寫完範本，實際用起來長什麼樣？',
      guideExampleWrite: '你寫進範本裡的內容',
      guideExampleResult: '按 ⌃S 選用片段時看到的樣子',
      guideExampleTplBefore: '幫我把 ', guideExampleTplMid1: ' 改成 ', guideExampleTplMid2: ' 風格，存到 ', guideExampleTplAfter: '.md',
      guideExampleStyleKey: '風格', guideExampleChoice1: '簡潔', guideExampleChoice2: '口語', guideExampleSlotName: '任務名',
      guideExampleResAuto: '自動替換成你的草稿和今天日期',
      guideExampleResSlot: '彈出點選按鈕和輸入框，填完再發',
      guideTipsTitle: '編輯時的 2 個順手技巧',
      guideTip1: '在編輯框裡直接打 {{ ，會自動彈出變數列表，按 Enter 就能插進去。',
      guideTip2: '用滑鼠選取正文裡任意文字（比如 <任務名> 或某個詞），左下角會出現「設為槽位」，點一下就能一鍵轉換。',
      guideVarsEditHint: '點下面任意一項，直接插到編輯框游標處（不用手敲大括號）。',
      guideVarsBrowseHint: '點「編輯」進入編輯模式後，可在編輯框底部直接點選或拖入變數。',
      guideClickInsert: '插入',
      guideSlotNoCode: '不用記任何符號！編輯時點左下角「+ 插入槽位」，選好填法會自動幫你產生。下面 4 種常見效果供參考：',
      guideSlotInsertSample: '插入範例',
      guideSlotCard1Title: '普通填空', guideSlotCard1When: '每次都要手動改的詞（如任務名、主題）',
      guideSlotCard1Sample: '{{任務名}}', guideSlotCard1Effect: '彈出一個單行輸入框',
      guideSlotCard2Title: '帶預設值', guideSlotCard2When: '大多數時候固定、偶爾想改（如預設用中文）',
      guideSlotCard2Sample: '{{語言=繁體中文}}', guideSlotCard2Effect: '預先填好「繁體中文」，不改直接按 Enter',
      guideSlotCard3Title: '幾個選項點選', guideSlotCard3When: '固定幾種風格或語氣，不想每次打字',
      guideSlotCard3Sample: '{{風格|簡潔|詳細|口語}}', guideSlotCard3Effect: '彈出 3 個按鈕，點一下就選好',
      guideSlotCard4Title: '大段貼上 / 可以不填', guideSlotCard4When: '要貼大段材料，或者有時不想填',
      guideSlotCard4Sample: '{{背景:text}}', guideSlotCard4Sample2: '{{補充?}}', guideSlotCard4Effect: '大號多行文字框 · 可選槽位留空也能直接發',
      guideSlotReuseTip: '貼心提示：同一個槽位名在正文裡寫多次，彈窗裡只需填一次，所有地方自動同步。',
      slotOptionalTag: '可選', slotMultiHint: '⌘↵ 發送 · ↵ 換行', slotRecentLabel: '最近：',
      slotEmptyWarn: '還有 {n} 個必填槽位為空，再點一次確認直接發送',
      slotSendAnyway: '仍要發送',
      acHint: '↑↓ 選擇 · ↵ 插入 · Esc 關閉',
      draftWrapEmpty: '目前輸入框為空，將直接插入正文',
      draftWrapCount: '將包裹目前草稿（{n} 字）',
      badgeWrapDraft: '裹草稿', badgeAutoVar: '自動', badgeSlotOne: '槽位', badgeSlotMany: '{n}槽位',
      tagsMore: '+{n} 更多', tagsLess: '收起',
      simDraftLabel: '[目前草稿]', simClipLabel: '[剪貼簿內容]', slotSimPrefix: '待填',
      slotFillTitle: '填寫參數槽位', slotFillDesc: '填寫以下槽位內容後，再插入輸入框或直接發送。',
      slotFillBack: '返回詳情',
      formHint: '⌘S / ⌘↵ 儲存 · Esc 取消',
      unsavedWarn: '目前有未儲存修改，再點一次放棄變更。',
      discardChanges: '放棄變更', cancel: '取消', save: '儲存',
      placeholderTitle: '選擇一個片段', placeholderDesc: '在左側點選任意片段即可預覽正文、編輯或插入輸入框。',
      contentLabel: '提示詞正文', modeSource: '原始碼', modePreview: '預覽', simulateExpand: '模擬展開',
      dblClickEditHint: '雙擊正文進入編輯',
      charsUnit: '字', linesUnit: '行', insert: '插入輸入框', sendNow: '直接發送',
      edit: '編輯', duplicate: '建立副本', duplicateShort: '副本', copySuffix: ' (副本)',
      del: '刪除', confirmDel: '確認刪除', pin: '置頂', pinnedShort: '已置頂', unpin: '取消置頂',
      pinnedBadge: '置頂', on: '已啟用', off: '已停用', toggleLabel: '啟用或停用該片段',
      import: '匯入', export: '匯出', copyJson: '複製 JSON', copyJsonDesc: '複製全部片段到剪貼簿', downloadJson: '下載 .json 檔案', downloadJsonDesc: '儲存為本地備份檔', chooseFile: '選擇 .json 檔案',
      importTitle: '匯入片段', importDesc: '貼上匯出的 JSON 陣列，或直接載入本地 .json 備份檔。',
      importPh: '貼上匯出的 JSON 陣列…', importMerge: '合併匯入', importOverwrite: '覆蓋匯入',
      importModeMerge: '合併', importModeOverwrite: '覆蓋',
      importModeMergeDesc: '保留本地已有 ID 的改動，僅追加新片段。',
      importModeOverwriteDesc: '用匯入內容取代相同 ID 的片段，並追加新片段。',
      importSummaryValid: '已解析 {total} 條：新增 {added} 條 · 已存在 {existing} 條',
      importSummaryInvalid: 'JSON 格式無效（需要陣列）',
      importOverwriteDone: '已覆蓋匯入', importUpdatedUnit: '條已更新',
      importUpdatedNone: '內容一致，無改動', copy: '複製', copied: '已複製到剪貼簿',
      select: '批次', selectAll: '全選', unselectAll: '取消全選', cancelSelect: '完成',
      selectedCount: '已選', batchDelete: '刪除', batchConfirmDel: '確認刪除',
      batchAddTag: '+ 標籤', batchTagPh: '輸入標籤名…', batchTagApply: '套用',
      batchDeleted: '條片段已刪除', singleDeleted: '片段已刪除',
      enableSelected: '啟用', disableSelected: '停用', undo: '復原', undone: '已復原',
      syncOn: '本地同步中', syncOff: '本地同步', syncShort: '同步', syncTip: '將片段同步至外掛目錄 snippets.json，方便備份與讓 Hermes 直接維護'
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

const BUILTIN_VARS = new Set([
  'draft', 'clipboard', 'date', 'time', 'datetime', 'weekday',
  'project', 'model', 'cwd', 'profile', 'session'
])
const ANY_TOKEN_RE = /\{\{\s*([^{}\n]+?)\s*\}\}/g

export const BUILTIN_VAR_SPECS = [
  { key: 'draft', group: 'common', token: '{{draft}}', labelKey: 'manage.varDraftName', tipKey: 'manage.varDraftTip', sampleKey: 'manage.varDraftSample' },
  { key: 'clipboard', group: 'common', token: '{{clipboard}}', labelKey: 'manage.varClipName', tipKey: 'manage.varClipTip', sampleKey: 'manage.varClipSample' },
  { key: 'date', group: 'common', token: '{{date}}', labelKey: 'manage.varDateName', tipKey: 'manage.varDateTip' },
  { key: 'time', group: 'common', token: '{{time}}', labelKey: 'manage.varTimeName', tipKey: 'manage.varTimeTip' },
  { key: 'datetime', group: 'common', token: '{{datetime}}', labelKey: 'manage.varDatetimeName', tipKey: 'manage.varDatetimeTip' },
  { key: 'weekday', group: 'common', token: '{{weekday}}', labelKey: 'manage.varWeekdayName', tipKey: 'manage.varWeekdayTip' },
  { key: 'project', group: 'context', token: '{{project}}', labelKey: 'manage.varProjectName', tipKey: 'manage.varProjectTip', sampleKey: 'manage.varProjectSample' },
  { key: 'model', group: 'context', token: '{{model}}', labelKey: 'manage.varModelName', tipKey: 'manage.varModelTip', sampleKey: 'manage.varModelSample' },
  { key: 'cwd', group: 'context', token: '{{cwd}}', labelKey: 'manage.varCwdName', tipKey: 'manage.varCwdTip', sampleKey: 'manage.varCwdSample' },
  { key: 'profile', group: 'context', token: '{{profile}}', labelKey: 'manage.varProfileName', tipKey: 'manage.varProfileTip', sampleKey: 'manage.varProfileSample' },
  { key: 'session', group: 'context', token: '{{session}}', labelKey: 'manage.varSessionName', tipKey: 'manage.varSessionTip', sampleKey: 'manage.varSessionSample' }
]
const BUILTIN_VAR_MAP = new Map(BUILTIN_VAR_SPECS.map(v => [v.key, v]))
const BUILTIN_VAR_GROUPS = [
  { id: 'common', titleKey: 'manage.insertVarGroupCommon', items: BUILTIN_VAR_SPECS.filter(s => s.group === 'common') },
  { id: 'context', titleKey: 'manage.insertVarGroupContext', items: BUILTIN_VAR_SPECS.filter(s => s.group === 'context') }
]

export function parseSlotToken(rawInner) {
  if (typeof rawInner !== 'string') return null
  let s = rawInner.trim()
  if (!s) return null
  if (BUILTIN_VARS.has(s.toLowerCase())) return null

  let optional = false
  if (s.endsWith('?')) {
    optional = true
    s = s.slice(0, -1).trim()
    if (!s) return null
  }

  // Select options: {{name|opt1|opt2}} or {{name?|opt1|opt2}}
  if (s.includes('|')) {
    const parts = s.split('|')
    let name = parts[0].trim()
    if (name.endsWith('?')) { optional = true; name = name.slice(0, -1).trim() }
    const options = parts.slice(1).map(p => p.trim()).filter(Boolean)
    if (!name) return null
    if (options.length > 0) {
      return { name, kind: 'select', options, defaultValue: options[0], optional }
    }
    return { name, kind: 'text', options: [], defaultValue: '', optional }
  }

  // Multiline: {{name:text}}, {{name:multiline}}, {{name?:text=default}}
  const multiMatch = s.match(/^([^=:]+?)(?:\?)?:(?:text|multiline)(?:=(.*))?$/i)
  if (multiMatch) {
    const rawName = multiMatch[1].trim()
    if (s.slice(0, multiMatch[1].length + 1).endsWith('?')) optional = true
    const name = rawName.replace(/\?$/, '').trim()
    if (!name) return null
    return { name, kind: 'multiline', options: [], defaultValue: (multiMatch[2] ?? '').trim(), optional }
  }

  // Default value: {{name=default}} or {{name?=default}}
  const eqIdx = s.indexOf('=')
  if (eqIdx > 0) {
    let name = s.slice(0, eqIdx).trim()
    if (name.endsWith('?')) { optional = true; name = name.slice(0, -1).trim() }
    if (!name) return null
    return { name, kind: 'text', options: [], defaultValue: s.slice(eqIdx + 1).trim(), optional }
  }

  if (s.endsWith('?')) { optional = true; s = s.slice(0, -1).trim() }
  if (!s) return null
  return { name: s, kind: 'text', options: [], defaultValue: '', optional }
}

export function formatSlotToken({ name, kind = 'text', defaultValue = '', options = [], optional = false } = {}) {
  const cleanName = String(name || '').replace(/[{}\n|:=?]/g, '').trim()
  if (!cleanName) return ''
  const optMark = optional ? '?' : ''
  if (kind === 'select') {
    const opts = (Array.isArray(options) ? options : String(options || '').split(/[,，\n|]/))
      .map(x => String(x).replace(/[{}]/g, '').trim())
      .filter(Boolean)
    if (opts.length > 0) return `{{${cleanName}${optMark}|${opts.join('|')}}}`
  }
  const def = String(defaultValue || '').replace(/[{}]/g, '').trim()
  if (kind === 'multiline') {
    return def ? `{{${cleanName}${optMark}:text=${def}}}` : `{{${cleanName}${optMark}:text}}`
  }
  return def ? `{{${cleanName}${optMark}=${def}}}` : `{{${cleanName}${optMark}}}`
}

export function detectTemplateVars(text) {
  if (typeof text !== 'string' || !text.includes('{{')) return []
  const found = new Set()
  for (const m of text.matchAll(ANY_TOKEN_RE)) {
    const key = m[1].trim().toLowerCase()
    if (BUILTIN_VARS.has(key)) found.add(key)
  }
  return [...found]
}

export function detectSlotSpecs(text) {
  if (typeof text !== 'string' || !text.includes('{{')) return []
  const byName = new Map()
  const rank = k => (k === 'select' ? 3 : k === 'multiline' ? 2 : 1)
  for (const m of text.matchAll(ANY_TOKEN_RE)) {
    const spec = parseSlotToken(m[1])
    if (!spec) continue
    const prev = byName.get(spec.name)
    if (!prev) {
      byName.set(spec.name, spec)
    } else {
      byName.set(spec.name, {
        name: spec.name,
        kind: rank(spec.kind) > rank(prev.kind) ? spec.kind : prev.kind,
        options: prev.options.length > 0 ? prev.options : spec.options,
        defaultValue: prev.defaultValue !== '' ? prev.defaultValue : spec.defaultValue,
        optional: prev.optional || spec.optional
      })
    }
  }
  return [...byName.values()]
}

export function detectNamedSlots(text) {
  return detectSlotSpecs(text).map(s => s.name)
}

export function initialSlotValues(specs) {
  const out = {}
  for (const spec of specs || []) out[spec.name] = spec.defaultValue || ''
  return out
}

const HIGHLIGHT_TOKEN_RE = /\{\{\s*([^{}\n]*?)\s*\}\}/g

export function tokenizeTemplateForHighlight(text) {
  if (typeof text !== 'string' || !text) return []
  if (!text.includes('{{')) return [{ kind: 'text', raw: text }]
  const rawTokens = []
  let last = 0
  for (const m of text.matchAll(HIGHLIGHT_TOKEN_RE)) {
    if (m.index > last) rawTokens.push({ kind: 'text', raw: text.slice(last, m.index) })
    const raw = m[0]
    const inner = m[1].trim()
    if (!inner) {
      rawTokens.push({ kind: 'invalid', raw, name: '' })
    } else if (BUILTIN_VARS.has(inner.toLowerCase())) {
      rawTokens.push({ kind: 'builtin', raw, name: inner })
    } else {
      const spec = parseSlotToken(inner)
      rawTokens.push(spec ? { kind: 'slot', raw, name: spec.name } : { kind: 'invalid', raw, name: '' })
    }
    last = m.index + raw.length
  }
  if (last < text.length) rawTokens.push({ kind: 'text', raw: text.slice(last) })
  return rawTokens
}

const WRAPPER_PAIRS = [['<', '>'], ['【', '】'], ['[', ']'], ['(', ')'], ['（', '）'], ['「', '」']]

export function extractSlotCandidateFromSelection(raw) {
  if (typeof raw !== 'string') return null
  if (!raw.trim() || /[\r\n]/.test(raw) || raw.includes('{{') || raw.includes('}}')) return null
  let s = raw.trim()
  for (const [l, r] of WRAPPER_PAIRS) {
    if (s.startsWith(l) && s.endsWith(r) && s.length > l.length + r.length) {
      s = s.slice(l.length, -r.length).trim()
      break
    }
  }
  if (!s || s.length > 24) return null
  if (/[{}|:=?]/.test(s)) return null
  if (BUILTIN_VARS.has(s.toLowerCase())) return null
  return s
}

export function replaceSelectionWithSlot(text, start, end) {
  if (typeof text !== 'string' || typeof start !== 'number' || typeof end !== 'number' || end <= start) return null
  const raw = text.slice(start, end)
  const name = extractSlotCandidateFromSelection(raw)
  if (!name) return null
  const leadWs = raw.match(/^\s*/)?.[0] || ''
  const trailWs = raw.match(/\s*$/)?.[0] || ''
  const token = `{{${name}}}`
  const nextText = text.slice(0, start) + leadWs + token + trailWs + text.slice(end)
  const caret = start + leadWs.length + token.length
  return { name, token, nextText, caret }
}

const pad2 = n => (n < 10 ? `0${n}` : `${n}`)
const WEEKDAYS_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function projectNameFromCwd(cwd) {
  const clean = String(cwd ?? '').trim().replace(/[\\/]+$/, '')
  if (!clean) return ''
  const parts = clean.split(/[\\/]/)
  return parts[parts.length - 1] || ''
}

function defaultLocaleKind() {
  const lang = typeof document !== 'undefined' ? (document.documentElement?.lang || '') : ''
  return lang.toLowerCase().startsWith('en') ? 'en' : 'zh'
}

function buildBuiltinValueMap({
  draft = '', clipboard = '', cwd = '', project = null, profile = '', model = '', session = '',
  now = new Date(), locale = defaultLocaleKind()
} = {}) {
  const date = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
  const time = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`
  const cwdStr = String(cwd ?? '')
  const projStr = project != null ? String(project) : projectNameFromCwd(cwdStr)
  const weekday = (locale === 'en' ? WEEKDAYS_EN : WEEKDAYS_ZH)[now.getDay()] || ''
  return {
    draft: String(draft ?? ''),
    clipboard: String(clipboard ?? ''),
    cwd: cwdStr,
    project: projStr,
    profile: String(profile ?? ''),
    model: String(model ?? ''),
    session: String(session ?? ''),
    date,
    time,
    datetime: `${date} ${time}`,
    weekday
  }
}

export function expandTemplate(text, {
  draft = '', clipboard = '', cwd = '', project = null, profile = '', model = '', session = '',
  slots = null, now = new Date(), locale = defaultLocaleKind()
} = {}) {
  const vars = detectTemplateVars(text)
  const specs = detectSlotSpecs(text)
  const hasSlotInput = Boolean(slots && typeof slots === 'object' && specs.length > 0)
  const hasSlotDefaults = specs.some(s => s.defaultValue !== '')
  if (vars.length === 0 && !hasSlotInput && !hasSlotDefaults) return { text, replacesDraft: false }
  const map = buildBuiltinValueMap({ draft, clipboard, cwd, project, profile, model, session, now, locale })
  const specByName = new Map(specs.map(s => [s.name, s]))

  const out = text.replace(ANY_TOKEN_RE, (raw, inner) => {
    const trimmed = inner.trim()
    const lower = trimmed.toLowerCase()
    if (BUILTIN_VARS.has(lower)) return map[lower] ?? ''
    const spec = parseSlotToken(trimmed)
    if (!spec) return raw
    if (slots && Object.hasOwn(slots, spec.name)) return String(slots[spec.name] ?? '')
    const merged = specByName.get(spec.name)
    if (merged && merged.defaultValue !== '') return merged.defaultValue
    return raw
  })
  return { text: out, replacesDraft: vars.includes('draft') }
}

export function expandPreviewTemplate(text, {
  draftLabel = '[当前草稿]',
  clipLabel = '[剪贴板内容]',
  cwd = '/path/to/workspace',
  project = null,
  profile = 'default',
  model = 'hermes-main',
  session = 'sess-preview',
  slotPrefix = '待填',
  slots = null,
  now = new Date(),
  locale = defaultLocaleKind()
} = {}) {
  const src = typeof text === 'string' ? text : ''
  const vars = detectTemplateVars(src)
  const specs = detectSlotSpecs(src)
  const namedSlots = specs.map(s => s.name)
  const hasDynamic = vars.length > 0 || namedSlots.length > 0
  if (!hasDynamic) return { text: src, hasDynamic: false, vars, slots: namedSlots }
  const effCwd = cwd || '/path/to/workspace'
  const map = buildBuiltinValueMap({
    draft: draftLabel,
    clipboard: clipLabel,
    cwd: effCwd,
    project: project ?? (projectNameFromCwd(effCwd) || 'workspace'),
    profile: profile || 'default',
    model: model || 'main-model',
    session: session || 'session-id',
    now,
    locale
  })
  const specByName = new Map(specs.map(s => [s.name, s]))

  const out = src.replace(ANY_TOKEN_RE, (raw, inner) => {
    const trimmed = inner.trim()
    const lower = trimmed.toLowerCase()
    if (BUILTIN_VARS.has(lower)) return map[lower] ?? ''
    const spec = parseSlotToken(trimmed)
    if (!spec) return raw
    if (slots && Object.hasOwn(slots, spec.name)) {
      const v = String(slots[spec.name] ?? '')
      if (v.trim() !== '') return v
      return `[${slotPrefix}: ${spec.name}]`
    }
    const merged = specByName.get(spec.name)
    if (merged && merged.defaultValue) return merged.defaultValue
    return `[${slotPrefix}: ${spec.name}]`
  })
  return { text: out, hasDynamic: true, vars, slots: namedSlots }
}

// ── Slot value MRU history (pure merge + storage helpers) ─────────────────
const SLOT_HIST_MAX_PER_KEY = 3
const SLOT_HIST_MAX_KEYS = 60
const SLOT_HIST_MAX_LEN = 120

export function mergeSlotHistory(history, specs, values) {
  const base = history && typeof history === 'object' ? { ...history } : {}
  if (!Array.isArray(specs) || !values || typeof values !== 'object') return base
  for (const spec of specs) {
    if (spec.kind === 'select' || spec.kind === 'multiline') continue
    const raw = typeof values[spec.name] === 'string' ? values[spec.name].trim() : ''
    if (!raw || raw.length > SLOT_HIST_MAX_LEN) continue
    if (spec.defaultValue && raw === spec.defaultValue) continue
    const prev = Array.isArray(base[spec.name]) ? base[spec.name] : []
    const next = [raw, ...prev.filter(x => x !== raw)].slice(0, SLOT_HIST_MAX_PER_KEY)
    delete base[spec.name]
    base[spec.name] = next
  }
  const keys = Object.keys(base)
  if (keys.length > SLOT_HIST_MAX_KEYS) {
    for (let i = 0; i < keys.length - SLOT_HIST_MAX_KEYS; i++) delete base[keys[i]]
  }
  return base
}

function loadSlotHistory() {
  if (!store) return {}
  try {
    const raw = store.get(SLOT_HISTORY_KEY, {})
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  } catch { return {} }
}

function recordSlotHistory(specs, values) {
  if (!store || !specs?.length || !values) return
  try {
    const next = mergeSlotHistory(loadSlotHistory(), specs, values)
    store.set(SLOT_HISTORY_KEY, next)
  } catch { /* ignore */ }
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

function sdkStoredSessionId() {
  try {
    const id = host.state?.focusedStoredSessionId?.get?.() || host.state?.focusedSessionId?.get?.()
    return typeof id === 'string' ? id : ''
  } catch { return '' }
}

function sdkCwd() {
  try {
    const cwd = host.state?.cwd?.get?.()
    return typeof cwd === 'string' ? cwd : ''
  } catch { return '' }
}

function sdkProfile() {
  try {
    const p = host.state?.focusedSessionProfile?.get?.()
    return typeof p === 'string' ? p : ''
  } catch { return '' }
}

function sdkModel() {
  try {
    const m = host.state?.model?.get?.()
    return typeof m === 'string' ? m : ''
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
  const specs = detectSlotSpecs(sn.text)
  const hasSlots = Boolean(slots && Object.keys(slots).length > 0) || specs.some(s => s.defaultValue !== '')
  if (vars.length === 0 && !hasSlots) return { text: sn.text, replacesDraft: false }
  let draft = ''
  let clipboard = ''
  const cwd = (vars.includes('cwd') || vars.includes('project')) ? sdkCwd() : ''
  const profile = vars.includes('profile') ? sdkProfile() : ''
  const model = vars.includes('model') ? sdkModel() : ''
  const session = vars.includes('session') ? sdkStoredSessionId() : ''
  if (vars.includes('draft')) {
    const c = sdkComposer()
    try { draft = c ? ((await c.getDraft(sid ?? null)) ?? '') : '' } catch { draft = '' }
  }
  if (vars.includes('clipboard')) {
    const clip = await readClipboardSafe()
    if (clip === null) host.notify({ kind: 'warning', message: t('notify.clipboardUnavailable') })
    else clipboard = clip
  }
  return expandTemplate(sn.text, { draft, clipboard, cwd, profile, model, session, slots })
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

export function stepQuickActiveIndex(current, dir, count) {
  if (!Number.isFinite(count) || count <= 0) return 0
  const cur = Number.isFinite(current) ? current : 0
  return Math.max(0, Math.min(count - 1, cur + dir))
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
const ACCENT_AUTO = 'color-mix(in srgb, #0284c7 82%, var(--foreground))'
const ACCENT_AUTO_BG = 'color-mix(in srgb, #0ea5e9 13%, transparent)'
const ACCENT_AUTO_BORDER = 'color-mix(in srgb, #0ea5e9 40%, transparent)'
const ACCENT_SLOT = 'color-mix(in srgb, #d97706 84%, var(--foreground))'
const ACCENT_SLOT_BG = 'color-mix(in srgb, #f59e0b 14%, transparent)'
const ACCENT_SLOT_BORDER = 'color-mix(in srgb, #f59e0b 55%, transparent)'
const ACCENT_ERR = 'color-mix(in srgb, #ef4444 85%, var(--foreground))'
const ACCENT_ERR_BG = 'color-mix(in srgb, #ef4444 16%, transparent)'
const ACCENT_OK = '#10b981'
const EDITOR_TYPO = {
  fontFamily: 'var(--dt-font-mono)',
  fontSize: '0.8125rem',
  lineHeight: 1.65,
  letterSpacing: '0px',
  wordSpacing: '0px',
  tabSize: 2,
  padding: '12px 14px',
  margin: 0,
  border: 'none',
  boxSizing: 'border-box',
  whiteSpace: 'pre-wrap',
  overflowWrap: 'break-word',
  wordBreak: 'normal',
  fontWeight: 400,
  fontStyle: 'normal',
  fontVariantLigatures: 'none'
}
const TAG_COLLAPSE_LIMIT = 8
const QP_TAG_COLLAPSE_LIMIT = 6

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
  leftFoot: { ...ROW, gap: '6px', minHeight: '52px', padding: '10px 16px 10px 20px', borderTop: BORDER_T, flexShrink: 0, flexWrap: 'wrap' },
  rightPane: { ...COL, flex: 1, minWidth: 0, background: 'var(--ui-chat-bubble-background)' },
  rightHead: { ...COL, gap: '8px', padding: '20px 24px 16px 20px', borderBottom: BORDER_T, flexShrink: 0 },
  rightMain: { ...COL, gap: '12px', flex: 1, padding: '20px 24px 20px 20px', overflowY: 'auto', overscrollBehavior: 'contain' },
  rightFoot: { ...ROW, gap: '8px', minHeight: '52px', padding: '10px 24px 10px 20px', borderTop: BORDER_T, flexShrink: 0 },
  card: { flex: 1, minHeight: '160px', overflowY: 'auto', overscrollBehavior: 'contain', borderRadius: 'calc(var(--radius-scalar) * 0.75rem)', border: BORDER_T, background: 'var(--ui-bg-quinary)', padding: '16px 18px' },
  pre: { margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'break-word', fontFamily: 'var(--dt-font-mono)', fontSize: '0.8125rem', lineHeight: 1.65, color: 'var(--foreground)' },
  prose: { fontSize: '0.8125rem', lineHeight: 1.65, color: 'var(--foreground)', overflowWrap: 'break-word' },
  tagWrap: { ...ROW, flexWrap: 'wrap', gap: '5px' },
  tagChip: { cursor: 'pointer', font: 'inherit', display: 'inline-flex', alignItems: 'center', gap: '4px', borderRadius: '4px', border: BORDER_T, background: 'transparent', color: 'var(--ui-text-tertiary)', fontSize: '0.6875rem', lineHeight: 1.4, padding: '2px 7px', maxWidth: '128px', flexShrink: 0, ...TRUNC, transition: 'background-color 120ms, color 120ms, border-color 120ms' },
  tagChipOn: { borderColor: 'var(--foreground)', color: 'var(--foreground)', background: 'var(--ui-row-active-background)', fontWeight: 500 },
  tagCount: { fontSize: '0.62rem', opacity: 0.62, fontVariantNumeric: 'tabular-nums' },
  tagToggleBtn: { cursor: 'pointer', font: 'inherit', display: 'inline-flex', alignItems: 'center', gap: '2px', borderRadius: '4px', border: '1px dashed var(--ui-stroke-secondary)', background: 'transparent', color: 'var(--ui-text-tertiary)', fontSize: '0.67rem', lineHeight: 1.4, padding: '2px 6px', flexShrink: 0 },
  row: { position: 'relative', ...ROW, flexShrink: 0, width: '100%', gap: '10px', borderRadius: 'calc(var(--radius-scalar) * 0.5rem)', padding: '10px 12px', textAlign: 'left', background: 'transparent', color: 'var(--ui-text-secondary)', cursor: 'pointer', transition: 'background-color 100ms ease-out, transform 150ms ease' },
  rowHover: { background: 'var(--ui-row-hover-background)' },
  rowSel: { background: 'var(--ui-row-active-background)', color: 'var(--foreground)', boxShadow: 'inset 2.5px 0 0 0 var(--primary)' },
  rowDrag: { opacity: 0.92, boxShadow: '0 8px 24px rgba(0,0,0,0.22)', background: 'var(--ui-bg-elevated)', zIndex: 10 },
  rowLabel: { fontSize: '0.8125rem', fontWeight: 500, lineHeight: 1.4, color: 'var(--foreground)', flex: 1, ...TRUNC },
  rowLabelOff: { fontSize: '0.8125rem', fontWeight: 400, lineHeight: 1.4, color: 'color-mix(in srgb, var(--ui-text-tertiary) 68%, transparent)', flex: 1, ...TRUNC },
  rowDesc: { fontSize: '0.72rem', lineHeight: 1.45, color: 'var(--ui-text-tertiary)', ...TRUNC },
  rowTagRow: { ...ROW, flexWrap: 'wrap', gap: '5px', marginTop: '2px' },
  rowTag: { display: 'inline-flex', alignItems: 'center', flexShrink: 0, maxWidth: '96px', ...TRUNC, padding: '1px 6px', borderRadius: '4px', border: BORDER_T, background: 'color-mix(in srgb, var(--ui-bg-elevated) 72%, transparent)', color: 'var(--ui-text-secondary)', fontSize: '0.6875rem', fontWeight: 500, lineHeight: 1.45 },
  rowMicroAuto: { display: 'inline-flex', alignItems: 'center', gap: '2px', flexShrink: 0, padding: '1px 5px', borderRadius: '4px', border: `1px solid ${ACCENT_AUTO_BORDER}`, background: ACCENT_AUTO_BG, color: ACCENT_AUTO, fontSize: '0.65rem', fontWeight: 500, lineHeight: 1.4 },
  rowMicroSlot: { display: 'inline-flex', alignItems: 'center', gap: '2px', flexShrink: 0, padding: '1px 5px', borderRadius: '4px', border: `1px dashed ${ACCENT_SLOT_BORDER}`, background: ACCENT_SLOT_BG, color: ACCENT_SLOT, fontSize: '0.65rem', fontWeight: 500, lineHeight: 1.4 },
  rowOff: { display: 'inline-flex', alignItems: 'center', flexShrink: 0, padding: '1px 6px', borderRadius: '4px', border: BORDER_T, color: 'var(--ui-text-tertiary)', fontSize: '0.6875rem', fontWeight: 400, lineHeight: 1.4 },
  rowUse: { fontSize: '0.65rem', color: 'var(--ui-text-tertiary)', fontVariantNumeric: 'tabular-nums', flexShrink: 0, opacity: 0.78 },
  handle: { cursor: 'grab', color: 'var(--ui-text-tertiary)', fontSize: '14px', lineHeight: 1, padding: '4px 2px', flexShrink: 0, userSelect: 'none', opacity: 0.7 },
  shortcutBtn: { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 8px', borderRadius: '6px', border: BORDER_T, background: 'transparent', color: 'var(--ui-text-tertiary)', fontSize: '0.7rem' },
  formLabel: { fontSize: '0.75rem', fontWeight: 500, color: 'var(--ui-text-secondary)' },
  varChip: { cursor: 'pointer', fontFamily: 'var(--dt-font-mono)', fontSize: '0.6875rem', padding: '2px 6px', borderRadius: '4px', border: BORDER_T, background: 'var(--ui-bg-quinary)', color: 'var(--ui-text-secondary)' },
  tokBuiltin: { display: 'inline', padding: '0.5px 5px', borderRadius: '4px', background: ACCENT_AUTO_BG, border: `1px solid ${ACCENT_AUTO_BORDER}`, color: ACCENT_AUTO, fontFamily: 'var(--dt-font-mono)', fontSize: '0.9em', fontWeight: 500 },
  tokSlot: { display: 'inline', padding: '0.5px 5px', borderRadius: '4px', background: ACCENT_SLOT_BG, border: `1px dashed ${ACCENT_SLOT_BORDER}`, color: ACCENT_SLOT, fontFamily: 'var(--dt-font-mono)', fontSize: '0.9em', fontWeight: 500 },
  tokInvalid: { display: 'inline', padding: '0.5px 5px', borderRadius: '4px', background: ACCENT_ERR_BG, border: `1px dashed ${ACCENT_ERR}`, color: ACCENT_ERR, fontFamily: 'var(--dt-font-mono)', fontSize: '0.9em', fontWeight: 500 },
  tokBuiltinSim: { display: 'inline', padding: '0.5px 5px', borderRadius: '4px', background: ACCENT_AUTO_BG, border: `1px solid ${ACCENT_AUTO_BORDER}`, color: ACCENT_AUTO, fontWeight: 500 },
  tokSlotSim: { display: 'inline', padding: '0.5px 5px', borderRadius: '4px', background: ACCENT_SLOT_BG, border: `1px dashed ${ACCENT_SLOT_BORDER}`, color: ACCENT_SLOT, fontWeight: 500 },
  editorBox: { ...COL, flex: 1, minHeight: '200px', borderRadius: 'calc(var(--radius-scalar) * 0.75rem)', border: BORDER_T, background: 'var(--ui-bg-quinary)', overflow: 'hidden' },
  edWrap: { position: 'relative', flex: 1, minHeight: '160px', width: '100%', overflow: 'hidden' },
  edBackdrop: { position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', userSelect: 'none' },
  edBackdropInner: { ...EDITOR_TYPO, color: 'var(--foreground)', minHeight: '100%', willChange: 'transform' },
  edTaOverlay: { ...EDITOR_TYPO, position: 'relative', zIndex: 1, display: 'block', width: '100%', height: '100%', resize: 'none', outline: 'none', boxShadow: 'none', background: 'transparent', color: 'transparent', caretColor: 'var(--foreground)', overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain' },
  // Zero horizontal padding & zero layout border so backdrop glyph advance matches textarea 1:1.
  edTokBuiltin: { background: ACCENT_AUTO_BG, color: ACCENT_AUTO, borderRadius: '3px', boxShadow: `inset 0 0 0 1px ${ACCENT_AUTO_BORDER}` },
  edTokSlot: { background: ACCENT_SLOT_BG, color: ACCENT_SLOT, borderRadius: '3px', outline: `1px dashed ${ACCENT_SLOT_BORDER}`, outlineOffset: '-1px' },
  edTokInvalid: { background: ACCENT_ERR_BG, color: ACCENT_ERR, borderRadius: '3px', outline: `1px dashed ${ACCENT_ERR}`, outlineOffset: '-1px' },
  guideDialog: {
    width: 'min(660px, 92vw)', maxWidth: 'min(660px, 92vw)',
    height: 'min(580px, 82vh)', maxHeight: '82vh',
    '--dialog-max-h': '82vh',
    '--dialog-body-padding': '0px', '--dialog-body-gap': '0px', overflow: 'hidden'
  },
  guideCard: { ...COL, flexShrink: 0, gap: '6px', padding: '12px 14px', borderRadius: 'calc(var(--radius-scalar) * 0.75rem)', border: BORDER_T, background: 'var(--ui-bg-quinary)' },
  acBar: { ...ROW, gap: '6px', padding: '5px 10px', borderTop: BORDER_T, background: 'color-mix(in srgb, var(--ui-bg-elevated) 88%, transparent)', flexShrink: 0, overflowX: 'auto', scrollbarWidth: 'none' },
  acChip: { cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '2px 7px', borderRadius: '5px', border: BORDER_T, background: 'transparent', color: 'var(--ui-text-secondary)', fontSize: '0.7rem', flexShrink: 0 },
  acChipOn: { borderColor: ACCENT_AUTO_BORDER, background: ACCENT_AUTO_BG, color: ACCENT_AUTO, fontWeight: 500 },
  slotOptBtn: { cursor: 'pointer', font: 'inherit', padding: '3px 9px', borderRadius: '6px', border: BORDER_T, background: 'var(--ui-bg-quinary)', color: 'var(--ui-text-secondary)', fontSize: '0.74rem', lineHeight: 1.4, transition: 'background-color 100ms, border-color 100ms, color 100ms' },
  slotOptBtnOn: { borderColor: ACCENT_SLOT_BORDER, background: ACCENT_SLOT_BG, color: ACCENT_SLOT, fontWeight: 500 },
  recentChip: { cursor: 'pointer', font: 'inherit', padding: '1px 6px', borderRadius: '4px', border: BORDER_T, background: 'transparent', color: 'var(--ui-text-tertiary)', fontSize: '0.67rem', lineHeight: 1.4, maxWidth: '140px', ...TRUNC },
  editorToolbar: { ...ROW, justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', padding: '7px 10px', borderTop: BORDER_T, background: 'color-mix(in srgb, var(--ui-bg-secondary) 55%, transparent)', flexShrink: 0 },
  varTray: { ...COL, gap: '6px', padding: '7px 10px', borderTop: BORDER_T, background: 'color-mix(in srgb, var(--ui-bg-secondary) 42%, transparent)', flexShrink: 0 },
  varDragChip: { cursor: 'grab', font: 'inherit', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px', borderRadius: '6px', border: `1px solid ${ACCENT_AUTO_BORDER}`, background: ACCENT_AUTO_BG, color: ACCENT_AUTO, fontSize: '0.71rem', fontWeight: 500, lineHeight: 1.45, flexShrink: 0, userSelect: 'none', transition: 'background-color 100ms, border-color 100ms, opacity 100ms' },
  popoverCard: { ...COL, gap: '8px', padding: '10px 12px', borderRadius: 'calc(var(--radius-scalar) * 0.75rem)', border: '1px solid color-mix(in oklab, var(--dt-border) 75%, transparent)', background: 'var(--dt-card, var(--popover))', color: 'var(--popover-foreground)', fontSize: '0.75rem', lineHeight: 1.5 },
  popoverRow: { ...ROW, flexShrink: 0, justifyContent: 'space-between', gap: '10px', width: '100%', padding: '5px 7px', borderRadius: '6px', border: 'none', background: 'transparent', color: 'inherit', textAlign: 'left', cursor: 'pointer', font: 'inherit', transition: 'background-color 100ms ease-out' },
  previewTokenStrip: { ...ROW, gap: '6px', flexWrap: 'wrap', paddingBottom: '10px', marginBottom: '10px', borderBottom: BORDER_T },
  tagInputWrap: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '5px', minHeight: '34px', padding: '4px 8px', borderRadius: 'calc(var(--radius-scalar) * 0.5rem)', border: BORDER_T, background: 'var(--ui-bg-quinary)' },
  tagPillEdit: { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '1px 6px', borderRadius: '4px', background: 'var(--ui-row-active-background)', color: 'var(--foreground)', fontSize: '0.72rem', lineHeight: 1.4 },
  tagInlineInput: { flex: 1, minWidth: '88px', border: 'none', outline: 'none', background: 'transparent', color: 'var(--foreground)', fontSize: '0.78rem', padding: '2px 0' },
  monoTa: { flex: 1, minHeight: '180px', resize: 'none', fontFamily: 'var(--dt-font-mono)', fontSize: '0.8125rem', lineHeight: 1.65, padding: '12px 14px' },
  qpPopover: {
    ...COL, width: '46rem', maxWidth: 'calc(100vw - 1.5rem)',
    height: 'min(25rem, var(--radix-popover-content-available-height, calc(100vh - 1.5rem)))',
    maxHeight: 'min(25rem, var(--radix-popover-content-available-height, calc(100vh - 1.5rem)))',
    overflow: 'hidden', padding: '6px', borderRadius: 'calc(var(--radius-scalar) * 1rem)',
    border: '1px solid color-mix(in oklab, var(--dt-border) 65%, transparent)',
    background: 'color-mix(in srgb, var(--dt-card) 82%, transparent)',
    backdropFilter: 'blur(0.75rem) saturate(1.12)', WebkitBackdropFilter: 'blur(0.75rem) saturate(1.12)',
    fontSize: 'var(--conversation-tool-font-size)', color: 'var(--popover-foreground)'
  },
  qpPopoverNarrow: { width: '23rem', maxWidth: 'calc(100vw - 1rem)' },
  qpInputRow: { ...ROW, gap: '8px', flexShrink: 0, padding: '4px 8px 6px', borderBottom: '1px solid color-mix(in oklab, var(--dt-border) 65%, transparent)' },
  qpTagStrip: { ...ROW, flexWrap: 'wrap', gap: '4px', flexShrink: 0, padding: '5px 6px 2px' },
  qpTagChip: { cursor: 'pointer', font: 'inherit', fontSize: '0.68rem', lineHeight: 1.35, padding: '1px 6px', borderRadius: '4px', border: BORDER_T, background: 'transparent', color: 'var(--ui-text-tertiary)', flexShrink: 0 },
  qpTagChipOn: { borderColor: 'var(--foreground)', color: 'var(--foreground)', background: 'var(--ui-row-active-background)', fontWeight: 500 },
  qpInput: { flex: 1, minWidth: 0, font: 'inherit', color: 'var(--foreground)', background: 'transparent', border: 'none', outline: 'none', padding: 0 },
  qpBody: { display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden', gap: '6px', marginTop: '4px' },
  qpLeftCol: { ...COL, width: '44%', minWidth: 0, flexShrink: 0, paddingRight: '6px', borderRight: '1px solid color-mix(in oklab, var(--dt-border) 55%, transparent)' },
  qpLeftColFull: { ...COL, flex: 1, minWidth: 0 },
  qpList: { ...COL, gap: '2px', flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' },
  qpRow: { ...ROW, flexShrink: 0, gap: '8px', width: '100%', padding: '6px 8px', borderRadius: 'calc(var(--radius-scalar) * 0.625rem)', background: 'transparent', border: 'none', cursor: 'default', userSelect: 'none', textAlign: 'left', font: 'inherit', color: 'inherit', transition: 'background-color 100ms ease-out, color 100ms ease-out' },
  qpRowOn: { background: 'var(--ui-bg-tertiary)', color: 'var(--foreground)' },
  qpIcon: { display: 'grid', placeItems: 'center', width: '16px', height: '16px', flexShrink: 0, color: 'var(--ui-text-tertiary)' },
  qpName: { flex: 1, fontWeight: 500, lineHeight: '1.25rem', color: 'var(--foreground)', ...TRUNC },
  qpDesc: { flex: 1, lineHeight: '1.25rem', color: 'var(--ui-text-tertiary)', ...TRUNC },
  qpMicroAuto: { fontSize: '0.62rem', padding: '0 4px', borderRadius: '3px', border: `1px solid ${ACCENT_AUTO_BORDER}`, background: ACCENT_AUTO_BG, color: ACCENT_AUTO, flexShrink: 0, lineHeight: 1.45, fontWeight: 500 },
  qpMicroSlot: { fontSize: '0.62rem', padding: '0 4px', borderRadius: '3px', border: `1px dashed ${ACCENT_SLOT_BORDER}`, background: ACCENT_SLOT_BG, color: ACCENT_SLOT, flexShrink: 0, lineHeight: 1.45, fontWeight: 500 },
  qpRightCol: { ...COL, flex: 1, minWidth: 0, overflow: 'hidden', padding: '2px 4px', gap: '8px' },
  qpPreviewHead: { ...COL, gap: '3px', flexShrink: 0, paddingBottom: '6px', borderBottom: '1px solid color-mix(in oklab, var(--dt-border) 50%, transparent)' },
  qpPreviewTitleRow: { ...ROW, justifyContent: 'space-between', gap: '8px', minWidth: 0 },
  qpPreviewTitle: { flex: 1, fontSize: '0.82rem', fontWeight: 600, lineHeight: 1.35, color: 'var(--foreground)', ...TRUNC },
  qpPreviewDesc: { fontSize: '0.72rem', lineHeight: 1.4, color: 'var(--ui-text-tertiary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' },
  qpPreviewTagRow: { ...ROW, gap: '4px', flexWrap: 'wrap', marginTop: '2px' },
  qpPreviewTag: { fontSize: '0.64rem', lineHeight: 1.35, padding: '0 5px', borderRadius: '4px', border: BORDER_T, color: 'var(--ui-text-tertiary)', background: 'color-mix(in srgb, var(--ui-bg-secondary) 60%, transparent)' },
  qpPreviewBody: { flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', padding: '8px 10px', borderRadius: 'calc(var(--radius-scalar) * 0.5rem)', background: 'color-mix(in srgb, var(--ui-bg-secondary) 68%, transparent)', border: BORDER_T, fontSize: '0.76rem', lineHeight: 1.55, color: 'var(--ui-text-secondary)', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'var(--dt-font-mono)' },
  qpPreviewMeta: { ...ROW, gap: '4px', flexWrap: 'wrap', flexShrink: 0 },
  qpPreviewEmpty: { flex: 1, display: 'grid', placeItems: 'center', fontSize: '0.75rem', color: 'var(--ui-text-tertiary)', textAlign: 'center', padding: '12px' },
  qpSlotPreview: { flexShrink: 0, padding: '8px 10px', borderRadius: 'calc(var(--radius-scalar) * 0.5rem)', background: 'color-mix(in srgb, var(--ui-bg-secondary) 72%, transparent)', border: BORDER_T, fontSize: '0.72rem', lineHeight: 1.5, color: 'var(--ui-text-secondary)', maxHeight: '7.5rem', overflowY: 'auto', overscrollBehavior: 'contain' },
  qpSlotPreviewPane: { flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', padding: '8px 10px', borderRadius: 'calc(var(--radius-scalar) * 0.5rem)', background: 'color-mix(in srgb, var(--ui-bg-secondary) 68%, transparent)', border: BORDER_T, fontSize: '0.75rem', lineHeight: 1.55, color: 'var(--ui-text-secondary)' },
  qpHints: { ...ROW, justifyContent: 'space-between', gap: '8px', flexShrink: 0, marginTop: '4px', padding: '5px 8px 2px', borderTop: '1px solid color-mix(in oklab, var(--dt-border) 50%, transparent)', fontSize: '0.66rem', color: 'var(--ui-text-tertiary)' },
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
  return tokenizeTemplateForHighlight(text).map((seg, i) => {
    if (seg.kind === 'text') return seg.raw
    const st = seg.kind === 'builtin' ? S.tokBuiltin : seg.kind === 'slot' ? S.tokSlot : S.tokInvalid
    return h('span', { key: `t-${i}`, style: st }, seg.raw)
  })
}

function renderSimulatedWithPills(text, {
  draftLabel = '[当前草稿]',
  clipLabel = '[剪贴板内容]',
  cwd = '/path/to/workspace',
  project = null,
  profile = 'default',
  model = 'main-model',
  session = 'session-id',
  slotPrefix = '待填',
  slots = null,
  now = new Date()
} = {}) {
  if (typeof text !== 'string' || !text.includes('{{')) return text
  const effCwd = cwd || '/path/to/workspace'
  const map = buildBuiltinValueMap({
    draft: draftLabel,
    clipboard: clipLabel,
    cwd: effCwd,
    project: project ?? (projectNameFromCwd(effCwd) || 'workspace'),
    profile: profile || 'default',
    model: model || 'main-model',
    session: session || 'session-id',
    now
  })
  const specs = detectSlotSpecs(text)
  const specByName = new Map(specs.map(s => [s.name, s]))

  const out = []
  let last = 0
  let idx = 0
  for (const m of text.matchAll(ANY_TOKEN_RE)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const rawInner = m[1].trim()
    const lower = rawInner.toLowerCase()
    if (BUILTIN_VARS.has(lower)) {
      out.push(h('span', { key: `sim-${idx++}`, title: `{{${rawInner}}}`, style: S.tokBuiltinSim }, map[lower] ?? ''))
    } else {
      const spec = parseSlotToken(rawInner)
      if (!spec) {
        out.push(m[0])
      } else {
        const merged = specByName.get(spec.name)
        const filled = slots && Object.hasOwn(slots, spec.name) ? String(slots[spec.name] ?? '') : ''
        const val = filled.trim() !== ''
          ? filled
          : (slots ? `[${slotPrefix}: ${spec.name}]` : (merged?.defaultValue || `[${slotPrefix}: ${spec.name}]`))
        out.push(h('span', { key: `sim-${idx++}`, title: m[0], style: S.tokSlotSim }, val))
      }
    }
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function formatAutoVarSummary(vars, t) {
  return vars.map(v => {
    const spec = BUILTIN_VAR_MAP.get(v)
    return spec ? `{{${v}}} ${t(spec.labelKey)}` : `{{${v}}}`
  }).join('、')
}

function formatAutoBadgeText(vars, t) {
  if (!vars || vars.length === 0) return ''
  const hasDraft = vars.includes('draft')
  const rest = vars.length - (hasDraft ? 1 : 0)
  if (hasDraft) return rest > 0 ? `⚡ ${t('manage.badgeWrapDraft')} +${rest}` : `⚡ ${t('manage.badgeWrapDraft')}`
  return vars.length > 1 ? `⚡ ${t('manage.badgeAutoVar')} ×${vars.length}` : `⚡ ${t('manage.badgeAutoVar')}`
}

function formatSlotBadgeText(slots, t) {
  if (!slots || slots.length === 0) return ''
  return slots.length === 1
    ? `✎ ${t('manage.badgeSlotOne')}`
    : `✎ ${t('manage.badgeSlotMany').replace('{n}', String(slots.length))}`
}

function renderTokenContractBar(vars, slots, t) {
  if (vars.length === 0 && slots.length === 0) return null
  return h('div', { key: 'toks', style: S.previewTokenStrip },
    vars.length > 0 ? h('span', { key: 'vl', style: { fontSize: '0.68rem', fontWeight: 500, color: ACCENT_AUTO } }, `${t('manage.varsLabel')}:`) : null,
    ...vars.map(v => {
      const spec = BUILTIN_VAR_MAP.get(v)
      return h('span', {
        key: `cv-${v}`,
        title: spec ? t(spec.tipKey) : undefined,
        style: { ...S.tokBuiltin, fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }
      },
        `{{${v}}}`,
        spec ? h('span', { key: 'nm', style: { fontFamily: 'inherit', fontWeight: 400, opacity: 0.85, fontSize: '0.66rem' } }, t(spec.labelKey)) : null
      )
    }),
    slots.length > 0 ? h('span', { key: 'sl', style: { fontSize: '0.68rem', fontWeight: 500, color: ACCENT_SLOT, marginLeft: vars.length > 0 ? '6px' : 0 } }, `${t('manage.slotsLabel')}:`) : null,
    ...slots.map(s => h('span', { key: `cs-${s}`, title: t('manage.guideSlotDesc'), style: { ...S.tokSlot, fontSize: '0.68rem' } }, `{{${s}}}`))
  )
}

export function visibleTagSlice(tags, expanded, limit, activeTag = null) {
  if (expanded || tags.length <= limit) return { shown: tags, hiddenCount: 0 }
  const shown = tags.slice(0, limit)
  if (activeTag && !shown.includes(activeTag) && tags.includes(activeTag)) {
    shown[shown.length - 1] = activeTag
  }
  return { shown, hiddenCount: tags.length - shown.length }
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
  const rowVars = useMemo(() => detectTemplateVars(snippet.text), [snippet.text])
  const rowSlots = useMemo(() => detectNamedSlots(snippet.text), [snippet.text])
  const hasMetaRow = tags.length > 0 || rowVars.length > 0 || rowSlots.length > 0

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
    onClick: () => (selectMode ? onToggleCheck?.(snippet.id) : dispatch({ type: 'select', id: snippet.id }))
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
      hasMetaRow ? h('div', { key: 'tags', style: S.rowTagRow },
        ...tags.slice(0, 3).map(tag => h('span', { key: tag, style: S.rowTag, title: tag }, tag)),
        tags.length > 3 ? h('span', { key: 'more', style: { ...S.rowTag, color: 'var(--ui-text-tertiary)', background: 'transparent' } }, `+${tags.length - 3}`) : null,
        rowVars.length > 0 ? h('span', { key: 'rv', style: S.rowMicroAuto, title: `${t('manage.varsLabel')}：${formatAutoVarSummary(rowVars, t)}` }, formatAutoBadgeText(rowVars, t)) : null,
        rowSlots.length > 0 ? h('span', { key: 'rs', style: S.rowMicroSlot, title: `${t('manage.slotsLabel')}：${rowSlots.map(s => `{{${s}}}`).join('、')}` }, formatSlotBadgeText(rowSlots, t)) : null
      ) : null
    ),
    canDrag ? h('span', {
      key: 'drag', style: S.handle, title: t('row.dragHint'),
      onClick: e => e.stopPropagation(), onPointerDown: startDrag
    }, '⠿') : null
  )
})

function liveVarPreviewMap(t) {
  const cwd = sdkCwd()
  const project = projectNameFromCwd(cwd)
  const profile = sdkProfile()
  const model = sdkModel()
  const session = sdkStoredSessionId()
  const built = buildBuiltinValueMap({ cwd, project, profile, model, session, now: new Date() })
  return {
    draft: t('manage.varDraftSample'),
    clipboard: t('manage.varClipSample'),
    date: built.date,
    time: built.time,
    datetime: built.datetime,
    weekday: built.weekday,
    project: built.project || t('manage.varProjectSample'),
    model: built.model || t('manage.varModelSample'),
    cwd: built.cwd || t('manage.varCwdSample'),
    profile: built.profile || t('manage.varProfileSample'),
    session: built.session ? (built.session.length > 14 ? `${built.session.slice(0, 14)}…` : built.session) : t('manage.varSessionSample')
  }
}

// ── UsageGuideDialog (spacious 3-tab beginner-friendly guide) ─────────────
function UsageGuideDialog({ t, onInsertToken = null }) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('quick')
  const skipRestoreFocusRef = useRef(false)
  const bdRef = useRef(null)

  useEffect(() => {
    if (open) setTab('quick')
  }, [open])

  useEffect(() => {
    if (bdRef.current) bdRef.current.scrollTop = 0
  }, [tab, open])

  const liveMap = useMemo(() => (open ? liveVarPreviewMap(t) : {}), [open, t])

  const pickInsert = tok => {
    if (!onInsertToken) return
    skipRestoreFocusRef.current = true
    setOpen(false)
    onInsertToken(tok)
  }

  const slotCards = useMemo(() => ([
    {
      id: 'c1', title: t('manage.guideSlotCard1Title'), when: t('manage.guideSlotCard1When'),
      samples: [t('manage.guideSlotCard1Sample')], effect: t('manage.guideSlotCard1Effect')
    },
    {
      id: 'c2', title: t('manage.guideSlotCard2Title'), when: t('manage.guideSlotCard2When'),
      samples: [t('manage.guideSlotCard2Sample')], effect: t('manage.guideSlotCard2Effect')
    },
    {
      id: 'c3', title: t('manage.guideSlotCard3Title'), when: t('manage.guideSlotCard3When'),
      samples: [t('manage.guideSlotCard3Sample')], effect: t('manage.guideSlotCard3Effect')
    },
    {
      id: 'c4', title: t('manage.guideSlotCard4Title'), when: t('manage.guideSlotCard4When'),
      samples: [t('manage.guideSlotCard4Sample'), t('manage.guideSlotCard4Sample2')], effect: t('manage.guideSlotCard4Effect')
    }
  ]), [t])

  return h('span', { style: { display: 'inline-flex' } },
    h(Button, {
      key: 'trig', variant: 'outline', size: 'xs',
      title: t('manage.varHelpTitle'),
      onClick: () => setOpen(true)
    },
      h(Codicon, { key: 'i', name: 'question', size: '0.75rem' }),
      t('manage.varHelpBtn')
    ),
    open ? h(Dialog, { key: 'dlg', open: true, onOpenChange: setOpen },
      h(DialogContent, {
        style: S.guideDialog,
        bodyClassName: 'overflow-hidden p-0 flex flex-1 flex-col h-full gap-0',
        onOpenAutoFocus: e => e.preventDefault(),
        onCloseAutoFocus: e => {
          if (skipRestoreFocusRef.current) {
            e.preventDefault()
            skipRestoreFocusRef.current = false
          }
        },
        onKeyDown: e => e.stopPropagation()
      },
        h('div', { key: 'hd', style: { ...COL, gap: '10px', padding: '18px 44px 14px 20px', borderBottom: BORDER_T, flexShrink: 0 } },
          h('div', { key: 'titles', style: { ...COL, gap: '3px' } },
            h(DialogTitle, { key: 't', style: { fontSize: '0.96rem', fontWeight: 600, color: 'var(--foreground)' } }, t('manage.varHelpTitle')),
            h(DialogDescription, { key: 'd', style: { fontSize: '0.76rem', color: 'var(--ui-text-secondary)', lineHeight: 1.5, margin: 0 } }, t('manage.varHelpSubtitle'))
          ),
          h(SegmentedControl, {
            key: 'tabs', value: tab, onChange: setTab, sizing: 'equal', className: 'w-full',
            options: [
              { id: 'quick', label: t('manage.guideTabQuick') },
              { id: 'vars', label: t('manage.guideTabVars') },
              { id: 'slots', label: t('manage.guideTabSlots') }
            ]
          })
        ),
        h('div', { key: 'bd', ref: bdRef, style: { display: 'block', flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' } },
          h('div', { style: { ...COL, gap: '12px', padding: '16px 20px 20px' } },
          tab === 'quick'
            ? [
                h('div', { key: 'pair', style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' } },
                  h('div', { key: 'auto', style: { ...S.guideCard, borderColor: ACCENT_AUTO_BORDER, background: `color-mix(in srgb, ${ACCENT_AUTO_BG} 55%, var(--ui-bg-quinary))` } },
                    h('div', { key: 't', style: { ...ROW, gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: ACCENT_AUTO } },
                      h(Codicon, { key: 'i', name: 'sparkle', size: '0.82rem' }),
                      t('manage.guideAutoTitle')
                    ),
                    h('div', { key: 'd', style: { fontSize: '0.74rem', color: 'var(--ui-text-secondary)', lineHeight: 1.55 } }, t('manage.guideAutoDesc')),
                    h('div', { key: 'ex', style: { ...ROW, gap: '6px', flexWrap: 'wrap', marginTop: '2px', fontSize: '0.72rem' } },
                      h('span', { key: 'tk', style: S.tokBuiltin }, '{{date}}'),
                      h('span', { key: 'ar', style: { color: 'var(--ui-text-tertiary)' } }, t('manage.guideAutoBadgeEx')),
                      h('span', { key: 'v', style: { ...S.tokBuiltinSim, fontFamily: 'var(--dt-font-mono)', fontSize: '0.7rem' } }, liveMap.date || '2026-12-11')
                    )
                  ),
                  h('div', { key: 'slot', style: { ...S.guideCard, borderColor: ACCENT_SLOT_BORDER, background: `color-mix(in srgb, ${ACCENT_SLOT_BG} 55%, var(--ui-bg-quinary))` } },
                    h('div', { key: 't', style: { ...ROW, gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: ACCENT_SLOT } },
                      h(Codicon, { key: 'i', name: 'edit', size: '0.82rem' }),
                      t('manage.guideSlotTitle')
                    ),
                    h('div', { key: 'd', style: { fontSize: '0.74rem', color: 'var(--ui-text-secondary)', lineHeight: 1.55 } }, t('manage.guideSlotDesc')),
                    h('div', { key: 'ex', style: { ...ROW, gap: '6px', flexWrap: 'wrap', marginTop: '2px', fontSize: '0.72rem' } },
                      h('span', { key: 'tk', style: S.tokSlot }, `{{${t('manage.guideExampleSlotName')}}}`),
                      h('span', { key: 'ar', style: { color: 'var(--ui-text-tertiary)' } }, '→'),
                      h('span', { key: 'v', style: { color: 'var(--foreground)', fontSize: '0.71rem' } }, t('manage.guideSlotBadgeEx'))
                    )
                  )
                ),
                h('div', { key: 'demo', style: S.guideCard },
                  h('div', { key: 'hd', style: { fontSize: '0.78rem', fontWeight: 600, color: 'var(--foreground)' } }, t('manage.guideExampleTitle')),
                  h('div', { key: 'wbox', style: { ...COL, gap: '5px', padding: '9px 11px', borderRadius: '8px', border: BORDER_T, background: 'var(--ui-chat-bubble-background)' } },
                    h('span', { key: 'l', style: { fontSize: '0.68rem', color: 'var(--ui-text-tertiary)', fontWeight: 500 } }, t('manage.guideExampleWrite')),
                    h('div', { key: 'code', style: { fontFamily: 'var(--dt-font-mono)', fontSize: '0.75rem', lineHeight: 1.7, color: 'var(--foreground)', wordBreak: 'break-word' } },
                      t('manage.guideExampleTplBefore'),
                      h('span', { key: 'v1', style: S.tokBuiltin }, '{{draft}}'),
                      t('manage.guideExampleTplMid1'),
                      h('span', { key: 's1', style: S.tokSlot }, `{{${t('manage.guideExampleStyleKey')}|${t('manage.guideExampleChoice1')}|${t('manage.guideExampleChoice2')}}}`),
                      t('manage.guideExampleTplMid2'),
                      h('span', { key: 'v2', style: S.tokBuiltin }, '{{date}}'),
                      '-',
                      h('span', { key: 's2', style: S.tokSlot }, `{{${t('manage.guideExampleSlotName')}}}`),
                      t('manage.guideExampleTplAfter')
                    )
                  ),
                  h('div', { key: 'rbox', style: { ...COL, gap: '6px', padding: '9px 11px', borderRadius: '8px', border: BORDER_T, background: 'var(--ui-chat-bubble-background)' } },
                    h('span', { key: 'l', style: { fontSize: '0.68rem', color: 'var(--ui-text-tertiary)', fontWeight: 500 } }, t('manage.guideExampleResult')),
                    h('div', { key: 'r1', style: { ...ROW, gap: '8px', flexWrap: 'wrap', fontSize: '0.73rem', color: 'var(--ui-text-secondary)' } },
                      h('span', { key: 'b1', style: { ...S.tokBuiltinSim, fontSize: '0.68rem' } }, '{{draft}} · {{date}}'),
                      h('span', { key: 't1' }, `→ ${t('manage.guideExampleResAuto')} (${liveMap.date || '2026-12-11'})`)
                    ),
                    h('div', { key: 'r2', style: { ...ROW, gap: '8px', flexWrap: 'wrap', fontSize: '0.73rem', color: 'var(--ui-text-secondary)' } },
                      h('span', { key: 'b2', style: { ...S.tokSlotSim, fontSize: '0.68rem' } }, t('manage.guideExampleChoice1')),
                      h('span', { key: 'b3', style: { ...S.slotOptBtn, padding: '1px 7px', fontSize: '0.68rem', cursor: 'default' } }, t('manage.guideExampleChoice2')),
                      h('span', { key: 't2' }, `· ${t('manage.guideExampleResSlot')}`)
                    )
                  )
                ),
                h('div', { key: 'tips', style: { ...S.guideCard, gap: '5px', background: 'color-mix(in srgb, var(--ui-bg-secondary) 65%, transparent)' } },
                  h('div', { key: 'hd', style: { fontSize: '0.74rem', fontWeight: 600, color: 'var(--foreground)' } }, t('manage.guideTipsTitle')),
                  h('div', { key: 't1', style: { fontSize: '0.72rem', color: 'var(--ui-text-secondary)', lineHeight: 1.5 } }, `1. ${t('manage.guideTip1')}`),
                  h('div', { key: 't2', style: { fontSize: '0.72rem', color: 'var(--ui-text-secondary)', lineHeight: 1.5 } }, `2. ${t('manage.guideTip2')}`)
                )
              ]
            : tab === 'vars'
              ? [
                  h('div', { key: 'hint', style: { fontSize: '0.74rem', color: 'var(--ui-text-secondary)' } },
                    onInsertToken ? t('manage.guideVarsEditHint') : t('manage.guideVarsBrowseHint')
                  ),
                  ...BUILTIN_VAR_GROUPS.map(group => h('div', { key: group.id, style: { ...COL, gap: '6px' } },
                    h('div', { key: 'gt', style: { fontSize: '0.72rem', fontWeight: 600, color: 'var(--ui-text-tertiary)', padding: '0 2px' } }, t(group.titleKey)),
                    h('div', { key: 'gl', style: { ...COL, gap: '4px' } },
                      ...group.items.map(spec => {
                        const previewVal = liveMap[spec.key] || ''
                        const rowInner = [
                          h('span', { key: 'tk', style: { ...S.tokBuiltin, fontSize: '0.72rem', flexShrink: 0 } }, spec.token),
                          h('div', { key: 'mid', style: { ...COL, gap: '1px', flex: 1, minWidth: 0 } },
                            h('span', { key: 'nm', style: { fontSize: '0.76rem', fontWeight: 500, color: 'var(--foreground)' } }, t(spec.labelKey)),
                            h('span', { key: 'tp', style: { fontSize: '0.7rem', color: 'var(--ui-text-tertiary)', lineHeight: 1.4 } }, t(spec.tipKey))
                          ),
                          previewVal
                            ? h('span', { key: 'pv', style: { fontSize: '0.68rem', color: 'var(--ui-text-secondary)', padding: '2px 7px', borderRadius: '5px', border: BORDER_T, background: 'var(--ui-chat-bubble-background)', maxWidth: '150px', ...TRUNC, flexShrink: 0 } }, previewVal)
                            : null,
                          onInsertToken
                            ? h('span', { key: 'ins', style: { fontSize: '0.7rem', color: ACCENT_AUTO, fontWeight: 500, flexShrink: 0 } }, `+ ${t('manage.guideClickInsert')}`)
                            : null
                        ]
                        return onInsertToken
                          ? h('button', {
                              key: spec.key, type: 'button',
                              style: { ...S.popoverRow, padding: '8px 10px', border: BORDER_T, background: 'var(--ui-bg-quinary)', borderRadius: '8px' },
                              onMouseEnter: e => { e.currentTarget.style.background = 'var(--ui-row-hover-background)' },
                              onMouseLeave: e => { e.currentTarget.style.background = 'var(--ui-bg-quinary)' },
                              onClick: () => pickInsert(spec.token)
                            }, ...rowInner)
                          : h('div', {
                              key: spec.key,
                              style: { ...S.popoverRow, cursor: 'default', padding: '8px 10px', border: BORDER_T, background: 'var(--ui-bg-quinary)', borderRadius: '8px' }
                            }, ...rowInner)
                      })
                    )
                  ))
                ]
              : [
                  h('div', { key: 'reassure', style: { ...ROW, gap: '8px', padding: '10px 12px', borderRadius: '8px', border: `1px dashed ${ACCENT_SLOT_BORDER}`, background: ACCENT_SLOT_BG, fontSize: '0.75rem', color: 'var(--foreground)', lineHeight: 1.5 } },
                    h(Codicon, { key: 'i', name: 'lightbulb', size: '0.88rem', style: { color: ACCENT_SLOT, flexShrink: 0 } }),
                    h('span', { key: 't' }, t('manage.guideSlotNoCode'))
                  ),
                  h('div', { key: 'cards', style: { ...COL, gap: '8px' } },
                    ...slotCards.map(card => h('div', { key: card.id, style: S.guideCard },
                      h('div', { key: 'top', style: { ...ROW, justifyContent: 'space-between', gap: '8px' } },
                        h('div', { key: 'l', style: { ...ROW, gap: '8px', flexWrap: 'wrap' } },
                          h('span', { key: 't', style: { fontSize: '0.78rem', fontWeight: 600, color: 'var(--foreground)' } }, card.title),
                          h('span', { key: 'w', style: { fontSize: '0.71rem', color: 'var(--ui-text-tertiary)' } }, card.when)
                        ),
                        onInsertToken
                          ? h(Button, { key: 'ins', variant: 'outline', size: 'xs', onClick: () => pickInsert(card.samples[0]) },
                              h(Codicon, { key: 'i', name: 'add', size: '0.68rem' }),
                              t('manage.guideSlotInsertSample')
                            )
                          : null
                      ),
                      h('div', { key: 'bot', style: { ...ROW, gap: '8px', flexWrap: 'wrap', paddingTop: '2px' } },
                        ...card.samples.map((sm, idx) => h('span', { key: `s-${idx}`, style: { ...S.tokSlot, fontSize: '0.72rem' } }, sm)),
                        h('span', { key: 'ar', style: { fontSize: '0.72rem', color: 'var(--ui-text-tertiary)' } }, '→'),
                        h('span', { key: 'ef', style: { fontSize: '0.73rem', color: 'var(--ui-text-secondary)' } }, card.effect)
                      )
                    ))
                  ),
                  h('div', { key: 'reuse', style: { fontSize: '0.72rem', color: 'var(--ui-text-tertiary)', padding: '2px 4px', lineHeight: 1.5 } }, t('manage.guideSlotReuseTip'))
                ]
          )
        )
      )
    ) : null
  )
}

function ExportMenuPopover({ t, disabled, onCopyJson, onDownloadJson }) {
  const [open, setOpen] = useState(false)
  return h(Popover, { open, onOpenChange: setOpen },
    h(PopoverTrigger, { asChild: true },
      h(Button, { variant: 'outline', size: 'xs', disabled },
        h(Codicon, { key: 'i', name: 'cloud-upload', size: '0.75rem' }),
        t('manage.export'),
        h(Codicon, { key: 'c', name: 'chevron-down', size: '0.68rem' })
      )
    ),
    h(PopoverContent, {
      variant: 'menu', align: 'end', side: 'top', sideOffset: 6,
      className: 'shadow-nous z-(--z-modal-popover)',
      style: { ...S.popoverCard, width: '15.5rem', gap: '2px', padding: '6px' }
    },
      h('button', {
        key: 'cp', type: 'button', style: { ...S.popoverRow, alignItems: 'flex-start', padding: '6px 8px' },
        onMouseEnter: e => { e.currentTarget.style.background = 'var(--ui-row-hover-background)' },
        onMouseLeave: e => { e.currentTarget.style.background = 'transparent' },
        onClick: () => { setOpen(false); onCopyJson() }
      },
        h(Codicon, { key: 'i', name: 'copy', size: '0.8rem', style: { marginTop: '2px', color: 'var(--ui-text-secondary)', flexShrink: 0 } }),
        h('div', { key: 'b', style: { ...COL, gap: '1px', flex: 1, minWidth: 0 } },
          h('span', { key: 't', style: { fontSize: '0.75rem', fontWeight: 500, color: 'var(--foreground)' } }, t('manage.copyJson')),
          h('span', { key: 'd', style: { fontSize: '0.68rem', color: 'var(--ui-text-tertiary)' } }, t('manage.copyJsonDesc'))
        )
      ),
      h('button', {
        key: 'dl', type: 'button', style: { ...S.popoverRow, alignItems: 'flex-start', padding: '6px 8px' },
        onMouseEnter: e => { e.currentTarget.style.background = 'var(--ui-row-hover-background)' },
        onMouseLeave: e => { e.currentTarget.style.background = 'transparent' },
        onClick: () => { setOpen(false); onDownloadJson() }
      },
        h(Codicon, { key: 'i', name: 'desktop-download', size: '0.8rem', style: { marginTop: '2px', color: 'var(--ui-text-secondary)', flexShrink: 0 } }),
        h('div', { key: 'b', style: { ...COL, gap: '1px', flex: 1, minWidth: 0 } },
          h('span', { key: 't', style: { fontSize: '0.75rem', fontWeight: 500, color: 'var(--foreground)' } }, t('manage.downloadJson')),
          h('span', { key: 'd', style: { fontSize: '0.68rem', color: 'var(--ui-text-tertiary)' } }, t('manage.downloadJsonDesc'))
        )
      )
    )
  )
}

function VariableChipTray({ t, onInsert }) {
  const [expanded, setExpanded] = useState(false)
  const [draggingKey, setDraggingKey] = useState(null)
  const liveMap = useMemo(() => liveVarPreviewMap(t), [t, expanded])
  const commonItems = BUILTIN_VAR_GROUPS[0].items
  const contextItems = BUILTIN_VAR_GROUPS[1].items
  const items = expanded ? BUILTIN_VAR_SPECS : commonItems

  return h('div', { style: S.varTray },
    h('div', { key: 'row', style: { ...ROW, flexWrap: 'wrap', gap: '5px', alignItems: 'center' } },
      h('span', { key: 'lbl', style: { fontSize: '0.68rem', color: 'var(--ui-text-tertiary)', marginRight: '2px', flexShrink: 0 } }, t('manage.insertVarHint')),
      ...items.map(spec => {
        const pv = liveMap[spec.key] || ''
        const tip = `${spec.token} · ${t(spec.tipKey)}${pv ? ` (${pv})` : ''} — ${t('manage.varChipDragTip')}`
        const isDragging = draggingKey === spec.key
        return h('button', {
          key: spec.key,
          type: 'button',
          draggable: true,
          title: tip,
          style: isDragging ? { ...S.varDragChip, opacity: 0.55, cursor: 'grabbing' } : S.varDragChip,
          onMouseEnter: e => { e.currentTarget.style.background = 'color-mix(in srgb, #0ea5e9 22%, transparent)' },
          onMouseLeave: e => { e.currentTarget.style.background = ACCENT_AUTO_BG },
          onDragStart: e => {
            e.dataTransfer.effectAllowed = 'copy'
            e.dataTransfer.setData('text/plain', spec.token)
            setDraggingKey(spec.key)
          },
          onDragEnd: () => setDraggingKey(null),
          onClick: () => onInsert(spec.token)
        },
          h('span', { key: 'nm' }, t(spec.labelKey))
        )
      }),
      h('button', {
        key: 'more',
        type: 'button',
        style: S.tagToggleBtn,
        onClick: () => setExpanded(v => !v)
      }, expanded ? t('manage.tagsLess') : t('manage.varTrayMore').replace('{n}', String(contextItems.length)))
    )
  )
}

function SlotBuilderPopover({ t, onInsert }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [kind, setKind] = useState('text')
  const [defaultValue, setDefaultValue] = useState('')
  const [optionsRaw, setOptionsRaw] = useState('')
  const [optional, setOptional] = useState(false)
  const skipRestoreFocusRef = useRef(false)

  useEffect(() => {
    if (open) { setName(''); setKind('text'); setDefaultValue(''); setOptionsRaw(''); setOptional(false) }
  }, [open])

  const parsedOptions = useMemo(() => (
    optionsRaw.split(/[,，\n|]/).map(x => x.trim()).filter(Boolean)
  ), [optionsRaw])
  const tokenPreview = formatSlotToken({ name, kind, defaultValue, options: parsedOptions, optional })
  const canInsert = Boolean(tokenPreview && (kind !== 'select' || parsedOptions.length > 0))

  const submit = () => {
    if (!canInsert) return
    skipRestoreFocusRef.current = true
    setOpen(false)
    onInsert(tokenPreview)
  }

  return h(Popover, { open, onOpenChange: setOpen },
    h(PopoverTrigger, { asChild: true },
      h(Button, {
        variant: 'outline', size: 'xs',
        style: { borderStyle: 'dashed', borderColor: ACCENT_SLOT_BORDER, color: ACCENT_SLOT },
        title: t('manage.insertSlotTip')
      },
        h(Codicon, { key: 'i', name: 'add', size: '0.72rem' }),
        t('manage.insertSlotBtn'),
        h(Codicon, { key: 'c', name: 'chevron-down', size: '0.68rem' })
      )
    ),
    h(PopoverContent, {
      variant: 'menu', align: 'start', side: 'top', sideOffset: 6,
      className: 'shadow-nous z-(--z-modal-popover)',
      style: { ...S.popoverCard, width: '21.5rem', maxWidth: 'calc(100vw - 2rem)' },
      onCloseAutoFocus: e => {
        if (skipRestoreFocusRef.current) {
          e.preventDefault()
          skipRestoreFocusRef.current = false
        }
      }
    },
      h('div', { key: 'hd', style: { fontSize: '0.8rem', fontWeight: 600, color: 'var(--foreground)' } }, t('manage.slotBuilderTitle')),
      h('div', { key: 'fn', style: { ...COL, gap: '4px' } },
        h('label', { key: 'l', style: S.formLabel }, t('manage.slotBuilderName')),
        h(Input, {
          key: 'i', value: name, autoFocus: true, placeholder: t('manage.slotBuilderNamePh'),
          onChange: e => setName(e.target.value),
          onKeyDown: e => { if (isImeSafeEnter(e) && canInsert) { e.preventDefault(); submit() } }
        })
      ),
      h('div', { key: 'ft', style: { ...COL, gap: '4px' } },
        h('label', { key: 'l', style: S.formLabel }, t('manage.slotBuilderType')),
        h(SegmentedControl, {
          key: 'seg', value: kind, onChange: setKind, sizing: 'equal', className: 'w-full',
          options: [
            { id: 'text', label: t('manage.slotTypeText') },
            { id: 'select', label: t('manage.slotTypeSelect') },
            { id: 'multiline', label: t('manage.slotTypeMulti') }
          ]
        })
      ),
      kind === 'select'
        ? h('div', { key: 'fo', style: { ...COL, gap: '4px' } },
            h('label', { key: 'l', style: S.formLabel }, t('manage.slotBuilderOptions')),
            h(Input, {
              key: 'i', value: optionsRaw, placeholder: t('manage.slotBuilderOptionsPh'),
              onChange: e => setOptionsRaw(e.target.value),
              onKeyDown: e => { if (isImeSafeEnter(e) && canInsert) { e.preventDefault(); submit() } }
            })
          )
        : h('div', { key: 'fd', style: { ...COL, gap: '4px' } },
            h('label', { key: 'l', style: S.formLabel }, t('manage.slotBuilderDefault')),
            h(Input, {
              key: 'i', value: defaultValue, placeholder: t('manage.slotBuilderDefaultPh'),
              onChange: e => setDefaultValue(e.target.value),
              onKeyDown: e => { if (isImeSafeEnter(e) && canInsert) { e.preventDefault(); submit() } }
            })
          ),
      h('label', { key: 'opt', style: { ...ROW, gap: '7px', cursor: 'pointer', fontSize: '0.72rem', color: 'var(--ui-text-secondary)' } },
        h(Checkbox, { key: 'cb', checked: optional, onCheckedChange: v => setOptional(Boolean(v)) }),
        t('manage.slotBuilderOptional')
      ),
      tokenPreview ? h('div', { key: 'pv', style: { ...ROW, gap: '6px', padding: '5px 8px', borderRadius: '6px', background: 'var(--ui-bg-quinary)', border: BORDER_T } },
        h('span', { key: 'pl', style: { fontSize: '0.68rem', color: 'var(--ui-text-tertiary)', flexShrink: 0 } }, t('manage.slotBuilderPreviewLabel')),
        h('span', { key: 'tk', style: { ...S.tokSlot, fontSize: '0.72rem', ...TRUNC } }, tokenPreview)
      ) : null,
      h('div', { key: 'btns', style: { ...ROW, justifyContent: 'flex-end', gap: '6px', paddingTop: '4px', borderTop: BORDER_T } },
        h(Button, { key: 'c', variant: 'outline', size: 'xs', onClick: () => setOpen(false) }, t('manage.cancel')),
        h(Button, { key: 'ok', variant: 'default', size: 'xs', disabled: !canInsert, onClick: submit }, t('manage.slotBuilderInsert'))
      )
    )
  )
}

function missingRequiredSlots(specs, values) {
  return (specs || []).filter(sp => !sp.optional && !String(values?.[sp.name] ?? '').trim())
}

function SlotFieldControl({ spec, value, recentValues = [], firstRef = null, missingWarn = false, onChange, onEnter, onCmdEnter, t, compact = false }) {
  const isSelect = spec.kind === 'select' && spec.options.length > 0
  const isMulti = spec.kind === 'multiline'
  const warnStyle = missingWarn ? { borderColor: ACCENT_ERR, boxShadow: `0 0 0 1px ${ACCENT_ERR}` } : null

  return h('div', { style: { ...COL, gap: compact ? '4px' : '5px', gridColumn: isMulti && !compact ? '1 / -1' : undefined } },
    h('div', { key: 'l', style: { ...ROW, gap: '6px', flexWrap: 'wrap' } },
      h('span', { key: 'tk', style: { ...S.tokSlot, fontSize: compact ? '0.68rem' : '0.7rem' } }, `{{${spec.name}}}`),
      spec.optional ? h('span', { key: 'opt', style: { fontSize: '0.64rem', color: 'var(--ui-text-tertiary)' } }, t('manage.slotOptionalTag')) : null,
      isMulti ? h('span', { key: 'mh', style: { fontSize: '0.64rem', color: 'var(--ui-text-tertiary)', marginLeft: 'auto' } }, t('manage.slotMultiHint')) : null
    ),
    isSelect
      ? h('div', { key: 'opts', style: { ...ROW, gap: '5px', flexWrap: 'wrap' } },
          ...spec.options.map((opt, oi) => {
            const active = value === opt
            return h('button', {
              key: opt, type: 'button',
              ref: active && firstRef ? firstRef : (oi === 0 && !spec.options.includes(value) && firstRef ? firstRef : null),
              style: active ? { ...S.slotOptBtn, ...S.slotOptBtnOn } : S.slotOptBtn,
              onClick: () => onChange(opt),
              onKeyDown: e => {
                if (isImeComposing(e)) return
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  e.preventDefault()
                  const dir = e.key === 'ArrowRight' ? 1 : -1
                  const curIdx = Math.max(0, spec.options.indexOf(value))
                  onChange(spec.options[(curIdx + dir + spec.options.length) % spec.options.length])
                } else if (isImeSafeEnter(e)) {
                  e.preventDefault()
                  if (e.metaKey || e.ctrlKey) onCmdEnter()
                  else onEnter()
                }
              }
            }, opt)
          })
        )
      : isMulti
        ? h(Textarea, {
            key: 'ta', ref: firstRef, value: value || '', placeholder: t('quick.slotPh'),
            style: { minHeight: compact ? '68px' : '92px', fontSize: '0.78rem', lineHeight: 1.5, resize: 'vertical', ...(warnStyle || null) },
            onChange: e => onChange(e.target.value),
            onKeyDown: e => {
              if (isImeComposing(e)) return
              if ((e.metaKey || e.ctrlKey) && isImeSafeEnter(e)) {
                e.preventDefault(); onCmdEnter()
              }
            }
          })
        : h(Input, {
            key: 'i', ref: firstRef, value: value || '', placeholder: t('quick.slotPh'),
            style: warnStyle || undefined,
            onChange: e => onChange(e.target.value),
            onKeyDown: e => {
              if (isImeComposing(e)) return
              if (isImeSafeEnter(e)) {
                e.preventDefault()
                if (e.metaKey || e.ctrlKey) onCmdEnter()
                else onEnter()
              }
            }
          }),
    !isSelect && !isMulti && recentValues.length > 0
      ? h('div', { key: 'rec', style: { ...ROW, gap: '4px', flexWrap: 'wrap' } },
          h('span', { key: 'rl', style: { fontSize: '0.64rem', color: 'var(--ui-text-tertiary)' } }, t('manage.slotRecentLabel')),
          ...recentValues.map(rv => h('button', {
            key: rv, type: 'button', title: rv,
            style: value === rv ? { ...S.recentChip, borderColor: ACCENT_SLOT_BORDER, color: ACCENT_SLOT } : S.recentChip,
            onClick: () => onChange(rv)
          }, rv))
        )
      : null
  )
}

function ManagerSlotFillPane({ slotFill, onChange, onBack, onInsert, onSend, t }) {
  const firstRef = useRef(null)
  const [sendArmed, setSendArmed] = useState(false)
  const slotHistory = useMemo(() => loadSlotHistory(), [slotFill.sn.id])

  useEffect(() => {
    setSendArmed(false)
    requestAnimationFrame(() => firstRef.current?.focus())
  }, [slotFill.sn.id])

  useEffect(() => { setSendArmed(false) }, [slotFill.values])

  const missing = useMemo(() => missingRequiredSlots(slotFill.specs, slotFill.values), [slotFill.specs, slotFill.values])
  const missingSet = useMemo(() => new Set(missing.map(m => m.name)), [missing])

  const trySend = () => {
    if (missing.length > 0 && !sendArmed) {
      setSendArmed(true)
      host.notify({ kind: 'warning', message: t('manage.slotEmptyWarn').replace('{n}', String(missing.length)) })
      return
    }
    onSend()
  }

  const simOpts = useMemo(() => ({
    draftLabel: t('manage.simDraftLabel'),
    clipLabel: t('manage.simClipLabel'),
    cwd: sdkCwd() || '/path/to/workspace',
    profile: sdkProfile() || 'default',
    model: sdkModel() || 'main-model',
    session: sdkStoredSessionId() || 'session-id',
    slotPrefix: t('manage.slotSimPrefix'),
    slots: slotFill.values
  }), [slotFill.values, t])

  return h('main', { key: 'slot-fill', style: S.rightPane },
    h('div', { key: 'sh', style: S.rightHead },
      h('div', { key: 'top', style: { ...ROW, gap: '8px', minWidth: 0 } },
        h(Button, { key: 'bk', variant: 'outline', size: 'xs', onClick: onBack },
          h(Codicon, { key: 'i', name: 'arrow-left', size: '0.78rem' }),
          t('manage.slotFillBack')
        ),
        h('h3', { key: 't', style: { margin: 0, fontSize: '0.98rem', fontWeight: 600, color: 'var(--foreground)', ...TRUNC, flex: 1 } }, `${t('manage.slotFillTitle')} · ${slotFill.sn.label}`)
      ),
      h('p', { key: 'd', style: { margin: 0, fontSize: '0.75rem', color: 'var(--ui-text-tertiary)' } }, t('manage.slotFillDesc'))
    ),
    h('div', { key: 'sm', style: S.rightMain },
      h('div', { key: 'fields', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', flexShrink: 0 } },
        ...slotFill.specs.map((spec, idx) => h(SlotFieldControl, {
          key: spec.name, spec, value: slotFill.values[spec.name] || '',
          recentValues: slotHistory[spec.name] || [],
          firstRef: idx === 0 ? firstRef : null,
          missingWarn: sendArmed && missingSet.has(spec.name),
          onChange: val => onChange(spec.name, val),
          onEnter: () => (slotFill.submit ? trySend() : onInsert()),
          onCmdEnter: trySend,
          t
        }))
      ),
      h('div', { key: 'pvwrap', style: { ...COL, gap: '6px', flex: 1, minHeight: '140px' } },
        h('span', { key: 'pl', style: S.formLabel }, t('quick.previewLabel')),
        h('div', { key: 'card', style: S.card },
          h('pre', { style: S.pre }, renderSimulatedWithPills(slotFill.sn.text, simOpts))
        )
      )
    ),
    h('div', { key: 'sf', style: S.rightFoot },
      h('span', { key: 'h', style: { fontSize: '0.72rem', color: sendArmed ? ACCENT_ERR : 'var(--ui-text-tertiary)', marginRight: 'auto' } },
        sendArmed ? t('manage.slotEmptyWarn').replace('{n}', String(missing.length)) : t('quick.slotFillHint')
      ),
      h(Button, { key: 'cancel', variant: 'outline', size: 'sm', onClick: onBack }, t('manage.cancel')),
      h(Button, { key: 'ins', variant: slotFill.submit ? 'outline' : 'default', size: 'sm', onClick: onInsert }, h(Codicon, { key: 'i', name: 'arrow-right', size: '0.8rem' }), t('manage.insert')),
      h(Button, { key: 'snd', variant: sendArmed ? 'destructiveOutline' : (slotFill.submit ? 'default' : 'outline'), size: 'sm', onClick: trySend },
        h(Codicon, { key: 'i', name: 'send', size: '0.78rem' }),
        sendArmed ? t('manage.slotSendAnyway') : t('manage.sendNow')
      )
    )
  )
}

// ── TokenHighlightedEditor (live color highlight + `{{` autocomplete) ────
function TokenHighlightedEditor({ taRef, value, onChange, onValueChange, onSelectionChange, placeholder, t }) {
  const innerRef = useRef(null)
  const [innerWidth, setInnerWidth] = useState(null)
  const [acState, setAcState] = useState(null) // { start, end, query } | null
  const [acIdx, setAcIdx] = useState(0)
  const [dragOver, setDragOver] = useState(false)

  const emitSelection = useCallback(el => {
    if (!onSelectionChange || !el) return
    const s = el.selectionStart
    const e = el.selectionEnd
    if (typeof s === 'number' && typeof e === 'number' && e > s) {
      onSelectionChange({ start: s, end: e, raw: el.value.slice(s, e) })
    } else {
      onSelectionChange(null)
    }
  }, [onSelectionChange])

  const syncGeometry = useCallback(() => {
    const ta = taRef.current
    const inner = innerRef.current
    if (!ta || !inner) return
    const cw = ta.clientWidth
    if (cw > 0) setInnerWidth(prev => (prev === cw ? prev : cw))
    inner.style.transform = `translate3d(${-ta.scrollLeft}px, ${-ta.scrollTop}px, 0)`
  }, [taRef])

  useLayoutEffect(() => {
    syncGeometry()
    const ta = taRef.current
    if (!ta || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(syncGeometry)
    ro.observe(ta)
    return () => ro.disconnect()
  }, [syncGeometry, value])

  const inspectCaretForAc = useCallback((nextText, caretPos) => {
    if (typeof nextText !== 'string' || typeof caretPos !== 'number') { setAcState(null); return }
    const before = nextText.slice(0, caretPos)
    const m = before.match(/\{\{([a-zA-Z0-9_\u4e00-\u9fff]*)$/)
    if (!m) { setAcState(null); return }
    setAcState({ start: caretPos - m[0].length, end: caretPos, query: m[1].toLowerCase() })
    setAcIdx(0)
  }, [])

  const acMatches = useMemo(() => {
    if (!acState) return []
    const q = acState.query
    return BUILTIN_VAR_SPECS.filter(spec => (
      !q || spec.key.includes(q) || t(spec.labelKey).toLowerCase().includes(q)
    ))
  }, [acState, t])

  const applyAc = useCallback(spec => {
    const ta = taRef.current
    if (!acState || !spec) return
    const cur = typeof value === 'string' ? value : ''
    const after = cur.slice(acState.end)
    const closeTrim = after.startsWith('}}') ? after.slice(2) : after
    const next = cur.slice(0, acState.start) + spec.token + closeTrim
    const nextCaret = acState.start + spec.token.length
    setAcState(null)
    onValueChange?.(next)
    requestAnimationFrame(() => { ta?.focus(); ta?.setSelectionRange(nextCaret, nextCaret) })
  }, [acState, value, onValueChange, taRef])

  const segments = useMemo(() => tokenizeTemplateForHighlight(value), [value])
  const trailingPad = typeof value === 'string' && value.endsWith('\n') ? ' ' : ''

  return h('div', { style: { ...COL, flex: 1, minHeight: 0 } },
    h('div', { key: 'wrap', style: dragOver ? { ...S.edWrap, boxShadow: `inset 0 0 0 1.5px ${ACCENT_AUTO}`, background: 'color-mix(in srgb, #0ea5e9 5%, transparent)' } : S.edWrap },
      h('div', { key: 'bd', 'aria-hidden': true, style: S.edBackdrop },
        h('div', {
          ref: innerRef,
          style: innerWidth ? { ...S.edBackdropInner, width: `${innerWidth}px` } : S.edBackdropInner
        },
          !value
            ? h('span', { style: { color: 'var(--ui-text-tertiary)' } }, placeholder)
            : [
                ...segments.map((seg, i) => (
                  seg.kind === 'text'
                    ? seg.raw
                    : h('span', {
                        key: `ht-${i}`,
                        style: seg.kind === 'builtin'
                          ? S.edTokBuiltin
                          : seg.kind === 'slot'
                            ? S.edTokSlot
                            : S.edTokInvalid
                      }, seg.raw)
                )),
                trailingPad
              ]
        )
      ),
      h('textarea', {
        key: 'ta',
        ref: taRef,
        value,
        onChange: e => {
          onChange(e)
          inspectCaretForAc(e.target.value, e.target.selectionStart)
          emitSelection(e.target)
        },
        onSelect: e => emitSelection(e.target),
        onMouseUp: e => emitSelection(e.target),
        onClick: e => { inspectCaretForAc(e.target.value, e.target.selectionStart); emitSelection(e.target) },
        onKeyUp: e => {
          if (isImeComposing(e)) return
          emitSelection(e.target)
          if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Backspace'].includes(e.key)) {
            inspectCaretForAc(e.target.value, e.target.selectionStart)
          }
        },
        onKeyDown: e => {
          if (isImeComposing(e)) return
          if (acState && acMatches.length > 0) {
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
              e.preventDefault(); setAcIdx(i => (i + 1) % acMatches.length); return
            }
            if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
              e.preventDefault(); setAcIdx(i => (i <= 0 ? acMatches.length - 1 : i - 1)); return
            }
            if (e.key === 'Tab' || (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.shiftKey)) {
              e.preventDefault(); e.stopPropagation(); applyAc(acMatches[acIdx] || acMatches[0]); return
            }
            if (e.key === 'Escape') {
              e.preventDefault(); e.stopPropagation(); setAcState(null); return
            }
          }
        },
        onBlur: () => setTimeout(() => setAcState(null), 150),
        onDragEnter: () => setDragOver(true),
        onDragLeave: () => setDragOver(false),
        onDrop: () => setDragOver(false),
        onScroll: syncGeometry,
        spellCheck: false,
        style: S.edTaOverlay
      })
    ),
    acState && acMatches.length > 0
      ? h('div', { key: 'ac', style: S.acBar },
          ...acMatches.slice(0, 7).map((spec, idx) => h('button', {
            key: spec.key, type: 'button',
            style: idx === acIdx ? { ...S.acChip, ...S.acChipOn } : S.acChip,
            onMouseDown: e => { e.preventDefault(); applyAc(spec) }
          },
            h('span', { key: 'tk', style: { fontFamily: 'var(--dt-font-mono)' } }, spec.token),
            h('span', { key: 'nm', style: { opacity: 0.85 } }, t(spec.labelKey))
          )),
          h('span', { key: 'h', style: { marginLeft: 'auto', fontSize: '0.64rem', color: 'var(--ui-text-tertiary)', flexShrink: 0 } }, t('manage.acHint'))
        )
      : null
  )
}

// ── SnippetForm ───────────────────────────────────────────────────────────
function SnippetForm({ draft, onDraft, t, onSubmit, allTags = [], editMode = 'write', onEditMode, editSim = false, onToggleEditSim }) {
  const taRef = useRef(null)
  const [tagDraft, setTagDraft] = useState('')
  const [suggestedExpanded, setSuggestedExpanded] = useState(false)
  const [selState, setSelState] = useState(null)
  const [slotUndoText, setSlotUndoText] = useState(null)
  useEffect(() => { setSlotUndoText(null); setSelState(null); setSuggestedExpanded(false) }, [draft.id])
  useEffect(() => { if (editMode !== 'write') setSelState(null) }, [editMode])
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

  const insertTokenAtCursor = (token, selectRange = null) => {
    const el = taRef.current
    const cur = draft.text || ''
    setSlotUndoText(null)
    setSelState(null)
    if (el && typeof el.selectionStart === 'number') {
      const s = el.selectionStart, e = el.selectionEnd
      onDraft({ ...draft, text: cur.slice(0, s) + token + cur.slice(e) })
      requestAnimationFrame(() => {
        el.focus()
        if (selectRange) el.setSelectionRange(s + selectRange[0], s + selectRange[1])
        else el.setSelectionRange(s + token.length, s + token.length)
      })
    } else onDraft({ ...draft, text: cur ? `${cur}${token}` : token })
  }

  const text = draft.text || ''
  const detectedVars = useMemo(() => detectTemplateVars(text), [text])
  const namedSlots = useMemo(() => detectNamedSlots(text), [text])
  const selCandidate = useMemo(() => (selState ? extractSlotCandidateFromSelection(selState.raw) : null), [selState])
  const hasDynamic = detectedVars.length > 0 || namedSlots.length > 0

  const convertSelectionToSlot = () => {
    if (!selState) return
    const res = replaceSelectionWithSlot(text, selState.start, selState.end)
    if (!res) return
    setSlotUndoText(text)
    setSelState(null)
    onDraft({ ...draft, text: res.nextText })
    requestAnimationFrame(() => {
      const el = taRef.current
      if (el) { el.focus(); el.setSelectionRange(res.caret, res.caret) }
    })
  }
  const simOpts = useMemo(() => ({
    draftLabel: t('manage.simDraftLabel'),
    clipLabel: t('manage.simClipLabel'),
    cwd: sdkCwd() || '/path/to/workspace',
    profile: sdkProfile() || 'default',
    model: sdkModel() || 'main-model',
    session: sdkStoredSessionId() || 'session-id',
    slotPrefix: t('manage.slotSimPrefix')
  }), [t])
  const simPreview = useMemo(() => (editMode === 'preview' && editSim ? expandPreviewTemplate(text, simOpts) : null), [editMode, editSim, text, simOpts])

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
      suggestedTags.length > 0 ? (() => {
        const { shown, hiddenCount } = visibleTagSlice(suggestedTags, suggestedExpanded, TAG_COLLAPSE_LIMIT)
        return h('div', { key: 'pool', style: S.tagWrap },
          h('span', { key: 'el', style: { fontSize: '0.68rem', color: 'var(--ui-text-tertiary)', flexShrink: 0 } }, t('manage.existingTags')),
          ...shown.map(tg => h('button', { key: tg, type: 'button', style: S.tagChip, onClick: () => addTag(tg) }, `+ ${tg}`)),
          hiddenCount > 0 ? h('button', { key: 'more', type: 'button', style: S.tagToggleBtn, onClick: () => setSuggestedExpanded(true) }, t('manage.tagsMore').replace('{n}', String(hiddenCount))) : null,
          suggestedExpanded && suggestedTags.length > TAG_COLLAPSE_LIMIT ? h('button', { key: 'less', type: 'button', style: S.tagToggleBtn, onClick: () => setSuggestedExpanded(false) }, t('manage.tagsLess')) : null
        )
      })() : null
    ),
    h('div', { key: 'text', style: { ...COL, gap: '8px', flex: 1, minHeight: 0 } },
      h('div', { key: 'bar', style: { ...ROW, justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', flexShrink: 0 } },
        h('div', { key: 'left', style: { ...ROW, gap: '8px' } },
          h('label', { key: 'l', style: S.formLabel }, t('manage.fieldText')),
          h('span', { key: 'st', style: { fontSize: '0.6875rem', color: 'var(--ui-text-tertiary)' } }, `${text.length} ${t('manage.charsUnit')} · ${text.split('\n').length} ${t('manage.linesUnit')}`)
        ),
        h('div', { key: 'right', style: { ...ROW, gap: '6px' } },
          editMode === 'preview' && hasDynamic
            ? h(Button, { key: 'esim', variant: editSim ? 'secondary' : 'outline', size: 'xs', onClick: () => onToggleEditSim?.() },
                h(Codicon, { key: 'i', name: 'eye', size: '0.75rem' }),
                t('manage.simulateExpand')
              )
            : null,
          h(SegmentedControl, { key: 'em', value: editMode, onChange: onEditMode, sizing: 'content', options: [{ id: 'write', label: t('manage.editWrite') }, { id: 'preview', label: t('manage.editPreview') }] }),
          h(UsageGuideDialog, { key: 'help', t, onInsertToken: editMode === 'write' ? tok => insertTokenAtCursor(tok) : null })
        )
      ),
      editMode === 'preview'
        ? h('div', { key: 'pv', style: S.card },
            renderTokenContractBar(detectedVars, namedSlots, t),
            typeof Streamdown === 'function'
              ? h('div', { style: S.prose }, h(Streamdown, { mode: 'static', controls: false, parseIncompleteMarkdown: false }, editSim && simPreview ? simPreview.text : text))
              : h('pre', { style: S.pre }, editSim ? renderSimulatedWithPills(text, simOpts) : renderTextWithTokenPills(text))
          )
        : h('div', { key: 'edbox', style: S.editorBox },
            h(TokenHighlightedEditor, {
              key: 'ta', taRef, value: draft.text, t,
              onSelectionChange: setSelState,
              onChange: e => { setSlotUndoText(null); onDraft({ ...draft, text: e.target.value }) },
              onValueChange: next => { setSlotUndoText(null); setSelState(null); onDraft({ ...draft, text: next }) },
              placeholder: t('manage.fieldTextPh')
            }),
            h(VariableChipTray, { key: 'vt', t, onInsert: tok => insertTokenAtCursor(tok) }),
            h('div', { key: 'tb', style: S.editorToolbar },
              h('div', { key: 'acts', style: { ...ROW, gap: '6px', flexWrap: 'wrap' } },
                h(SlotBuilderPopover, { key: 'sb', t, onInsert: tok => insertTokenAtCursor(tok) }),
                selCandidate
                  ? h(Button, {
                      key: 'sel2slot', variant: 'secondary', size: 'xs',
                      style: { borderStyle: 'dashed', borderColor: ACCENT_SLOT_BORDER, background: ACCENT_SLOT_BG, color: ACCENT_SLOT, maxWidth: '220px' },
                      title: t('manage.selectionToSlotTip'),
                      onMouseDown: e => e.preventDefault(),
                      onClick: convertSelectionToSlot
                    },
                      h(Codicon, { key: 'i', name: 'sparkle', size: '0.72rem' }),
                      h('span', { key: 'lb', style: TRUNC }, t('manage.selectionToSlot').replace('{name}', selCandidate))
                    )
                  : null,
                slotUndoText !== null
                  ? h(Button, {
                      key: 'undo', variant: 'ghost', size: 'xs',
                      onMouseDown: e => e.preventDefault(),
                      onClick: () => { const prev = slotUndoText; setSlotUndoText(null); setSelState(null); onDraft({ ...draft, text: prev }) }
                    }, h(Codicon, { key: 'i', name: 'discard', size: '0.72rem' }), t('manage.selectionUndo'))
                  : null
              ),
              hasDynamic ? h('div', { key: 'stat', style: { ...ROW, gap: '4px', flexWrap: 'wrap', marginLeft: 'auto' } },
                ...detectedVars.map(v => {
                  const spec = BUILTIN_VAR_MAP.get(v)
                  return h('span', { key: `dv-${v}`, title: spec ? `${t('manage.varsLabel')} · ${t(spec.tipKey)}` : undefined, style: { ...S.tokBuiltin, fontSize: '0.66rem' } }, `{{${v}}}`)
                }),
                ...namedSlots.map(s => h('span', { key: `ds-${s}`, title: t('manage.slotsLabel'), style: { ...S.tokSlot, fontSize: '0.66rem' } }, `{{${s}}}`))
              ) : null
            )
          )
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
  const [tagsExpanded, setTagsExpanded] = useState(false)
  const [active, setActive] = useState(0)
  const [slotTarget, setSlotTarget] = useState(null) // { sn, specs: SlotSpec[], values: Record<string,string>, mode, copyOnly, submit }
  const [qpSendArmed, setQpSendArmed] = useState(false)
  const [liveDraftLen, setLiveDraftLen] = useState(null)
  const [anchorBox, setAnchorBox] = useState(null)
  const [narrowQp, setNarrowQp] = useState(false)
  const anchorRef = useRef(null)
  const inputRef = useRef(null)
  const slotFirstRef = useRef(null)
  const listRef = useRef(null)
  const outsideRef = useRef(false)
  const lastPointerRef = useRef({ x: -1, y: -1 })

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
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024
    setNarrowQp(vw < 560)
    const n = computeQuickAnchorMetrics(el)
    setAnchorBox(p => (p && p.left === n.left && p.top === n.top && p.height === n.height && p.edge === n.edge && p.gap === n.gap ? p : n))
  }, [])

  useLayoutEffect(() => {
    if (!show) { setAnchorBox(null); return }
    measureAnchor()
  }, [show, measureAnchor])

  useEffect(() => {
    if (!show) return
    setQuery(''); setActiveTag(null); setTagsExpanded(false); setActive(0); setSlotTarget(null); setQpSendArmed(false); outsideRef.current = false
    lastPointerRef.current = { x: -1, y: -1 }
    let alive = true
    const c = sdkComposer()
    if (c) {
      Promise.resolve(c.getDraft(openSid ?? null)).then(txt => {
        if (alive) setLiveDraftLen(typeof txt === 'string' ? txt.trim().length : null)
      }).catch(() => { if (alive) setLiveDraftLen(null) })
    } else setLiveDraftLen(null)
    return () => { alive = false }
  }, [show])

  useEffect(() => {
    setQpSendArmed(false)
    if (slotTarget) requestAnimationFrame(() => slotFirstRef.current?.focus())
  }, [slotTarget?.sn?.id])
  useEffect(() => { setQpSendArmed(false) }, [slotTarget?.values])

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

  const executePick = async (sn, { mode = 'block', copyOnly = false, submit = false, slots = null, specs = null } = {}) => {
    $quickOpen.set(false)
    if (specs && slots) recordSlotHistory(specs, slots)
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
    const specs = detectSlotSpecs(sn.text)
    if (specs.length > 0) {
      setSlotTarget({ sn, specs, values: initialSlotValues(specs), ...opts })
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
  const currentVars = currentItem ? detectTemplateVars(currentItem.text) : []
  const currentSlots = currentItem ? detectNamedSlots(currentItem.text) : []
  const currentHasDraft = currentVars.includes('draft')
  const qpTagSlice = visibleTagSlice(quickTags, tagsExpanded, QP_TAG_COLLAPSE_LIMIT, activeTag)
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
        style: narrowQp ? { ...S.qpPopover, ...S.qpPopoverNarrow } : S.qpPopover,
        onOpenAutoFocus: e => { e.preventDefault(); (slotTarget ? slotFirstRef.current : inputRef.current)?.focus() },
        onCloseAutoFocus: e => e.preventDefault(),
        onInteractOutside: () => { outsideRef.current = true },
        onEscapeKeyDown: e => {
          if (isImeComposing(e)) { e.preventDefault(); return }
          if (slotTarget) { e.preventDefault(); setSlotTarget(null); requestAnimationFrame(() => inputRef.current?.focus()) }
        }
      },
        slotTarget
          ? (() => {
              const qpHist = loadSlotHistory()
              const qpMissing = missingRequiredSlots(slotTarget.specs, slotTarget.values)
              const qpMissingSet = new Set(qpMissing.map(m => m.name))
              const doInsert = () => void executePick(slotTarget.sn, { mode: slotTarget.mode, copyOnly: slotTarget.copyOnly, submit: false, slots: slotTarget.values, specs: slotTarget.specs })
              const doSend = () => {
                if (qpMissing.length > 0 && !qpSendArmed) {
                  setQpSendArmed(true)
                  return
                }
                void executePick(slotTarget.sn, { mode: slotTarget.mode, copyOnly: slotTarget.copyOnly, submit: true, slots: slotTarget.values, specs: slotTarget.specs })
              }
              const simulatedPreview = renderSimulatedWithPills(slotTarget.sn.text, {
                draftLabel: liveDraftLen > 0 ? t('manage.draftWrapCount').replace('{n}', String(liveDraftLen)) : t('manage.simDraftLabel'),
                clipLabel: t('manage.simClipLabel'),
                cwd: sdkCwd() || '/path/to/workspace',
                profile: sdkProfile() || 'default',
                model: sdkModel() || 'main-model',
                session: sdkStoredSessionId() || 'session-id',
                slotPrefix: t('manage.slotSimPrefix'),
                slots: slotTarget.values
              })
              const slotFieldsEl = h('div', {
                key: 'fields',
                style: narrowQp
                  ? { display: 'block', flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }
                  : { ...COL, gap: '8px', flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', paddingRight: '2px' }
              },
                h('div', { style: { ...COL, gap: '8px' } },
                  ...slotTarget.specs.map((spec, idx) => h(SlotFieldControl, {
                    key: spec.name, spec, compact: true,
                    value: slotTarget.values[spec.name] || '',
                    recentValues: qpHist[spec.name] || [],
                    firstRef: idx === 0 ? slotFirstRef : null,
                    missingWarn: qpSendArmed && qpMissingSet.has(spec.name),
                    onChange: val => setSlotTarget(prev => (prev ? { ...prev, values: { ...prev.values, [spec.name]: val } } : prev)),
                    onEnter: () => (slotTarget.submit ? doSend() : doInsert()),
                    onCmdEnter: doSend,
                    t
                  }))
                )
              )
              return h('div', { key: 'slot-view', style: { ...COL, flex: 1, minHeight: 0, gap: '6px', padding: '2px 4px' } },
                h('div', { key: 'sh', style: { ...ROW, gap: '6px', borderBottom: BORDER_T, paddingBottom: '6px', flexShrink: 0 } },
                  h('button', { key: 'bk', type: 'button', title: t('quick.slotBack'), style: S.qpIconBtn, onClick: () => { setSlotTarget(null); requestAnimationFrame(() => inputRef.current?.focus()) } }, h(Codicon, { name: 'arrow-left', size: '0.8rem' })),
                  h('span', { key: 'ttl', style: { ...S.qpName, flex: 1 } }, slotTarget.sn.label)
                ),
                narrowQp
                  ? [
                      slotFieldsEl,
                      h('div', { key: 'spv', style: S.qpSlotPreview },
                        h('pre', { style: { ...S.pre, fontSize: '0.72rem', lineHeight: 1.5 } }, simulatedPreview)
                      )
                    ]
                  : h('div', { key: 'slot-body', style: S.qpBody },
                      h('div', { key: 'slot-left', style: S.qpLeftCol }, slotFieldsEl),
                      h('div', { key: 'slot-right', style: S.qpRightCol },
                        h('div', { key: 'spv-hd', style: { fontSize: '0.7rem', fontWeight: 600, color: 'var(--ui-text-tertiary)', flexShrink: 0 } }, t('quick.previewLabel')),
                        h('div', { key: 'spv', style: S.qpSlotPreviewPane },
                          h('pre', { style: { ...S.pre, fontSize: '0.75rem', lineHeight: 1.55 } }, simulatedPreview)
                        )
                      )
                    ),
                h('div', { key: 'sft', style: S.qpHints },
                  h('span', { key: 'h', style: qpSendArmed ? { color: ACCENT_ERR } : undefined },
                    qpSendArmed ? t('manage.slotEmptyWarn').replace('{n}', String(qpMissing.length)) : t('quick.slotFillHint')
                  ),
                  h('div', { key: 'btns', style: { ...ROW, gap: '6px' } },
                    h(Button, { key: 'ins', variant: 'outline', size: 'xs', onClick: doInsert }, t('manage.insert')),
                    h(Button, { key: 'snd', variant: qpSendArmed ? 'destructiveOutline' : 'default', size: 'xs', onClick: doSend }, qpSendArmed ? t('manage.slotSendAnyway') : t('manage.sendNow'))
                  )
                )
              )
            })()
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
                      if (nextIdx >= QP_TAG_COLLAPSE_LIMIT) setTagsExpanded(true)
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
                      if (items.length) {
                        const next = stepQuickActiveIndex(active, nextDir, items.length)
                        if (next !== active) { setActive(next); requestAnimationFrame(() => scrollActive(next)) }
                      }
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
                ...qpTagSlice.shown.map(tg => h('button', {
                  key: tg, type: 'button',
                  style: activeTag === tg ? { ...S.qpTagChip, ...S.qpTagChipOn } : S.qpTagChip,
                  onClick: () => { setActiveTag(activeTag === tg ? null : tg); setActive(0); inputRef.current?.focus() }
                }, `#${tg}`)),
                qpTagSlice.hiddenCount > 0 ? h('button', {
                  key: 'more', type: 'button', style: { ...S.tagToggleBtn, fontSize: '0.66rem', padding: '1px 5px' },
                  onClick: () => { setTagsExpanded(true); inputRef.current?.focus() }
                }, t('manage.tagsMore').replace('{n}', String(qpTagSlice.hiddenCount))) : null,
                tagsExpanded && quickTags.length > QP_TAG_COLLAPSE_LIMIT ? h('button', {
                  key: 'less', type: 'button', style: { ...S.tagToggleBtn, fontSize: '0.66rem', padding: '1px 5px' },
                  onClick: () => { setTagsExpanded(false); inputRef.current?.focus() }
                }, t('manage.tagsLess')) : null
              ) : null,
              h('div', { key: 'body', style: S.qpBody },
                h('div', { key: 'left', style: narrowQp ? S.qpLeftColFull : S.qpLeftCol },
                  h('div', { key: 'list', ref: listRef, style: S.qpList },
                    items.length === 0
                      ? h('div', { key: 'empty', style: { padding: '14px 0', textAlign: 'center', fontSize: '0.75rem', color: 'var(--ui-text-tertiary)' } }, t('quick.empty'))
                      : items.map((sn, i) => {
                          const vars = detectTemplateVars(sn.text)
                          const slots = detectNamedSlots(sn.text)
                          return h('button', {
                            key: sn.id, type: 'button', title: sn.description || sn.label,
                            style: i === active ? { ...S.qpRow, ...S.qpRowOn } : S.qpRow,
                            onMouseMove: e => {
                              const lp = lastPointerRef.current
                              if (lp.x === e.clientX && lp.y === e.clientY) return
                              lp.x = e.clientX
                              lp.y = e.clientY
                              if (active !== i) setActive(i)
                            },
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
                            vars.length > 0 ? h('span', { key: 'mv', style: S.qpMicroAuto, title: `${t('manage.varsLabel')}：${formatAutoVarSummary(vars, t)}` }, formatAutoBadgeText(vars, t)) : null,
                            slots.length > 0 ? h('span', { key: 'ms', style: S.qpMicroSlot, title: `${t('manage.slotsLabel')}：${slots.map(s => `{{${s}}}`).join('、')}` }, formatSlotBadgeText(slots, t)) : null
                          )
                        })
                  )
                ),
                !narrowQp ? h('div', { key: 'right', style: S.qpRightCol },
                  currentItem
                    ? [
                        h('div', { key: 'phd', style: S.qpPreviewHead },
                          h('div', { key: 'ptl', style: S.qpPreviewTitleRow },
                            h('span', { key: 't', style: S.qpPreviewTitle, title: currentItem.label }, currentItem.label),
                            h('button', {
                              key: 'ed', type: 'button', title: `${t('manage.edit')} (⌘E)`, style: S.qpIconBtn,
                              onClick: () => openManagerView({ editId: currentItem.id })
                            }, h(Codicon, { name: 'edit', size: '0.78rem' }))
                          ),
                          currentItem.description ? h('div', { key: 'pd', style: S.qpPreviewDesc }, currentItem.description) : null,
                          (currentItem.tags && currentItem.tags.length > 0) ? h('div', { key: 'ptg', style: S.qpPreviewTagRow },
                            ...currentItem.tags.map(tg => h('span', { key: tg, style: S.qpPreviewTag }, `#${tg}`))
                          ) : null
                        ),
                        h('div', { key: 'pbd', style: S.qpPreviewBody }, renderTextWithTokenPills(currentItem.text)),
                        (currentVars.length > 0 || currentSlots.length > 0) ? h('div', { key: 'pmeta', style: S.qpPreviewMeta },
                          currentHasDraft ? h('span', { key: 'dw', style: { ...S.qpMicroAuto, fontSize: '0.62rem' } },
                            `↳ ${liveDraftLen === null ? t('quick.willWrapDraft') : liveDraftLen > 0 ? t('manage.draftWrapCount').replace('{n}', String(liveDraftLen)) : t('manage.draftWrapEmpty')}`
                          ) : null,
                          ...currentVars.filter(v => v !== 'draft').map(v => {
                            const spec = BUILTIN_VAR_MAP.get(v)
                            return h('span', { key: `qv-${v}`, style: { ...S.tokBuiltin, fontSize: '0.62rem' } }, spec ? `{{${v}}} ${t(spec.labelKey)}` : `{{${v}}}`)
                          }),
                          ...currentSlots.map(s => h('span', { key: `qs-${s}`, style: { ...S.tokSlot, fontSize: '0.62rem' } }, `{{${s}}}`))
                        ) : null
                      ]
                    : h('div', { key: 'pempty', style: S.qpPreviewEmpty }, t('quick.empty'))
                ) : null
              ),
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
  const [editSim, setEditSim] = useState(false)
  const [discardArm, setDiscardArm] = useState(false)
  const [previewMode, setPreviewMode] = useState('source')
  const [simulateExpand, setSimulateExpand] = useState(false)
  const [slotFill, setSlotFill] = useState(null) // { sn, slots: string[], values: Record<string,string>, submit: boolean }
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState(null)
  const [tagsExpanded, setTagsExpanded] = useState(false)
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
    setList(loaded); setSearch(''); setStatusFilter('all'); setTagFilter(null); setTagsExpanded(false)
    setPendingDel(null); setSelectMode(false); setCheckedIds(new Set()); setBatchArm(false)
    setBatchTagOpen(false); setBatchTagVal('')
    setImportMode('merge'); setImportText(''); setDiscardArm(false)
    setPreviewMode('source'); setSimulateExpand(false); setEditMode('write'); setEditSim(false); setSlotFill(null)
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
  useEffect(() => { setSimulateExpand(false); setSlotFill(null) }, [selectedId])

  const { allTags, tagCounts, enabledCount } = useMemo(() => {
    const counts = new Map(), tags = []
    let en = 0
    for (let i = 0; i < list.length; i++) {
      const sn = list[i]
      if (sn.enabled !== false) en++
      const st = sn.tags || []
      for (let j = 0; j < st.length; j++) {
        const tg = st[j]
        if (!counts.has(tg)) { counts.set(tg, 1); tags.push(tg) }
        else counts.set(tg, counts.get(tg) + 1)
      }
    }
    return { allTags: tags, tagCounts: counts, enabledCount: en }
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
    setEditing(init); setEditInitial(init); setView('edit'); setEditMode('write'); setEditSim(false); setSlotFill(null); setPendingDel(null); setSelectMode(false)
  })
  const openEdit = sn => guardDirty(() => {
    const init = { id: sn.id, label: sn.label, description: sn.description || '', text: sn.text, tags: (sn.tags || []).join(', '), pinned: Boolean(sn.pinned) }
    setSelectedId(sn.id); setEditing(init); setEditInitial(init); setView('edit'); setEditMode('write'); setEditSim(false); setSlotFill(null); setPendingDel(null)
  })

  const executeManagerInsert = async (sn, slots = null, specs = null) => {
    if (specs && slots) recordSlotHistory(specs, slots)
    if (await expandAndInsertSnippet(sn, openSid, { mode: 'block', slots }, t)) {
      commit(recordSnippetUsage(list, sn.id))
      setSlotFill(null)
      $managerOpen.set(false)
      refocusComposer()
    } else host.notify({ kind: 'error', message: t('notify.insertFailed') })
  }

  const executeManagerSubmit = async (sn, slots = null, specs = null) => {
    if (specs && slots) recordSlotHistory(specs, slots)
    if (await expandAndSubmitSnippet(sn, openSid, { slots }, t)) {
      commit(recordSnippetUsage(list, sn.id))
      setSlotFill(null)
      $managerOpen.set(false)
      refocusComposer()
    } else host.notify({ kind: 'error', message: t('notify.submitFailed') })
  }

  const insertSnippet = async sn => {
    if (sn.enabled === false) { host.notify({ kind: 'info', message: t('notify.insertDisabled') }); return }
    const specs = detectSlotSpecs(sn.text)
    if (specs.length > 0) {
      setSelectedId(sn.id); setView('preview'); setSlotFill({ sn, specs, values: initialSlotValues(specs), submit: false })
      return
    }
    await executeManagerInsert(sn)
  }

  const submitSnippet = async sn => {
    if (sn.enabled === false) { host.notify({ kind: 'info', message: t('notify.insertDisabled') }); return }
    const specs = detectSlotSpecs(sn.text)
    if (specs.length > 0) {
      setSelectedId(sn.id); setView('preview'); setSlotFill({ sn, specs, values: initialSlotValues(specs), submit: true })
      return
    }
    await executeManagerSubmit(sn)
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
      case 'select': guardDirty(() => { setSelectedId(action.id); setEditing(null); setEditInitial(null); setSlotFill(null); setView('preview'); setPendingDel(null) }); return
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
  const selectedHasDynamic = selectedVars.length > 0 || selectedSlots.length > 0
  const detailSimOpts = {
    draftLabel: t('manage.simDraftLabel'),
    clipLabel: t('manage.simClipLabel'),
    cwd: sdkCwd() || '/path/to/workspace',
    profile: sdkProfile() || 'default',
    model: sdkModel() || 'main-model',
    session: sdkStoredSessionId() || 'session-id',
    slotPrefix: t('manage.slotSimPrefix')
  }
  const previewText = selected
    ? (simulateExpand ? expandPreviewTemplate(selected.text, detailSimOpts).text : selected.text)
    : ''

  const rightPane = view === 'edit' && editing
    ? h('main', { key: 'edit', style: S.rightPane },
        h('div', { key: 'eh', style: { ...S.rightHead, padding: '14px 24px 12px 20px' } },
          h('div', { key: 'er', style: { ...ROW, justifyContent: 'space-between', gap: '12px' } },
            h('div', { key: 'el', style: { ...ROW, gap: '8px' } },
              h('h3', { key: 't', style: { fontSize: '0.95rem', fontWeight: 600, margin: 0, color: 'var(--foreground)' } }, editing.id ? t('manage.editTitle') : t('manage.addTitle')),
              isEditDirty ? h(Badge, { key: 'dirty', variant: 'muted', size: 'xs' }, `• ${t('manage.unsavedBadge')}`) : null
            ),
            h('div', { key: 'er2', style: { ...ROW, gap: '8px' } },
              h(Button, { key: 'epin', variant: editing.pinned ? 'secondary' : 'outline', size: 'xs', title: editing.pinned ? t('manage.unpin') : t('manage.pin'), onClick: () => setEditing({ ...editing, pinned: !editing.pinned }) },
                h(Codicon, { key: 'i', name: editing.pinned ? 'pinned' : 'pin', size: '0.75rem' }),
                editing.pinned ? t('manage.pinnedShort') : t('manage.pin')
              )
            )
          )
        ),
        h('div', { key: 'em', style: S.rightMain }, h(SnippetForm, { draft: editing, onDraft: setEditing, t, onSubmit: saveDraft, allTags, editMode, onEditMode: setEditMode, editSim, onToggleEditSim: () => setEditSim(v => !v) })),
        h('div', { key: 'ef', style: S.rightFoot },
          h('span', { key: 'hint', style: { fontSize: '0.72rem', color: 'var(--ui-text-tertiary)', marginRight: 'auto' } }, t('manage.formHint')),
          h(Button, { key: 'cancel', variant: discardArm ? 'destructiveOutline' : 'outline', size: 'sm', onClick: () => guardDirty(() => { setEditing(null); setEditInitial(null); setEditSim(false); setView('preview') }) }, discardArm ? t('manage.discardChanges') : t('manage.cancel')),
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
      : slotFill
        ? h(ManagerSlotFillPane, {
            key: 'slotfill', slotFill, t,
            onChange: (name, val) => setSlotFill(prev => (prev ? { ...prev, values: { ...prev.values, [name]: val } } : prev)),
            onBack: () => setSlotFill(null),
            onInsert: () => void executeManagerInsert(slotFill.sn, slotFill.values, slotFill.specs),
            onSend: () => void executeManagerSubmit(slotFill.sn, slotFill.values, slotFill.specs)
          })
        : selected
          ? h('main', { key: 'detail', style: S.rightPane },
              h('div', { key: 'dh', style: S.rightHead },
                h('div', { key: 'top', style: { ...ROW, justifyContent: 'space-between', gap: '12px', minWidth: 0 } },
                  h('div', { key: 'tl', style: { ...ROW, gap: '8px', minWidth: 0, flex: 1 } },
                    h('h3', { key: 'title', style: { margin: 0, fontSize: '1.05rem', fontWeight: 600, letterSpacing: '-0.01em', ...TRUNC, color: selected.enabled === false ? 'color-mix(in srgb, var(--ui-text-tertiary) 68%, transparent)' : 'var(--foreground)' } }, selected.label),
                    selected.pinned ? h(Badge, { key: 'pb', variant: 'default', size: 'xs' }, t('manage.pinnedBadge')) : null
                  ),
                  h('div', { key: 'tr', style: { ...ROW, gap: '6px', flexShrink: 0, flexWrap: 'wrap' } },
                    h(Button, { key: 'ed', variant: 'outline', size: 'xs', onClick: () => openEdit(selected) }, h(Codicon, { key: 'i', name: 'edit', size: '0.75rem' }), t('manage.edit')),
                    h(Button, { key: 'dup', variant: 'outline', size: 'xs', title: t('manage.duplicate'), onClick: () => dispatch({ type: 'duplicate', id: selected.id }) }, h(Codicon, { key: 'i', name: 'files', size: '0.75rem' }), t('manage.duplicateShort')),
                    h(Button, { key: 'pinbtn', variant: selected.pinned ? 'secondary' : 'outline', size: 'xs', title: selected.pinned ? t('manage.unpin') : t('manage.pin'), onClick: () => dispatch({ type: 'pin', id: selected.id }) },
                      h(Codicon, { key: 'i', name: selected.pinned ? 'pinned' : 'pin', size: '0.75rem' }),
                      selected.pinned ? t('manage.pinnedShort') : t('manage.pin')
                    ),
                    h(Button, {
                      key: 'en', variant: selected.enabled !== false ? 'outline' : 'secondary', size: 'xs',
                      title: t('manage.toggleLabel'),
                      onClick: () => dispatch({ type: 'toggle', id: selected.id })
                    },
                      h('span', { key: 'dot', style: { width: '6px', height: '6px', borderRadius: '999px', background: selected.enabled !== false ? ACCENT_OK : 'var(--ui-text-tertiary)', opacity: selected.enabled !== false ? 1 : 0.55 } }),
                      selected.enabled !== false ? t('manage.on') : t('manage.off')
                    ),
                    h(Button, {
                      key: 'del', variant: pendingDel === selected.id ? 'destructiveOutline' : 'outline', size: 'xs',
                      title: t('manage.del'),
                      style: pendingDel === selected.id ? null : { color: 'var(--ui-text-tertiary)' },
                      onClick: () => dispatch({ type: pendingDel === selected.id ? 'delete' : 'arm-delete', id: selected.id })
                    }, h(Codicon, { key: 'i', name: 'trash', size: '0.75rem' }), pendingDel === selected.id ? t('manage.confirmDel') : t('manage.del'))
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
                  h('div', { key: 'meta', style: { ...ROW, gap: '8px' } },
                    h('span', { key: 'cl', style: S.formLabel }, t('manage.contentLabel')),
                    h('span', { key: 'stats', style: { fontSize: '0.7rem', color: 'var(--ui-text-tertiary)' } }, `${selected.text.length} ${t('manage.charsUnit')} · ${selected.text.split('\n').length} ${t('manage.linesUnit')}`)
                  ),
                  h('div', { key: 'acts', style: { ...ROW, gap: '6px' } },
                    selectedHasDynamic ? h(Button, { key: 'sim', variant: simulateExpand ? 'secondary' : 'outline', size: 'xs', onClick: () => setSimulateExpand(!simulateExpand) },
                      h(Codicon, { key: 'i', name: 'eye', size: '0.75rem' }),
                      t('manage.simulateExpand')
                    ) : null,
                    h(SegmentedControl, { key: 'pm', value: previewMode, onChange: setPreviewMode, sizing: 'content', options: [{ id: 'source', label: t('manage.modeSource') }, { id: 'markdown', label: t('manage.modePreview') }] }),
                    h(Button, { key: 'cp', variant: 'outline', size: 'xs', onClick: () => void expandAndCopySnippet(selected, openSid, t) }, h(Codicon, { key: 'i', name: 'copy', size: '0.75rem' }), t('manage.copy')),
                    h(UsageGuideDialog, { key: 'help', t })
                  )
                ),
                h('div', { key: 'card', style: { ...S.card, cursor: 'text' }, title: t('manage.dblClickEditHint'), onDoubleClick: () => openEdit(selected) },
                  renderTokenContractBar(selectedVars, selectedSlots, t),
                  previewMode === 'markdown' && typeof Streamdown === 'function'
                    ? h('div', { style: S.prose }, h(Streamdown, { mode: 'static', controls: false, parseIncompleteMarkdown: false }, previewText))
                    : h('pre', { style: S.pre }, simulateExpand ? renderSimulatedWithPills(selected.text, detailSimOpts) : renderTextWithTokenPills(selected.text))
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
        if (slotFill) { e.preventDefault(); setSlotFill(null) }
        else if (view === 'edit') { e.preventDefault(); guardDirty(() => { setEditing(null); setEditInitial(null); setEditSim(false); setView('preview') }) }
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
          if (inField || view !== 'preview' || selectMode || slotFill) return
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
            const onInteractive = Boolean(e.target?.closest?.('button, a, [role="button"], [role="menuitem"]'))
            if (e.metaKey || e.ctrlKey) { e.preventDefault(); void submitSnippet(selected) }
            else if (!onInteractive) { e.preventDefault(); void insertSnippet(selected) }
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
            h(Button, {
              key: 'shortcut', variant: 'outline', size: 'sm', title: t('manage.shortcutTip'),
              style: { color: 'var(--ui-text-secondary)', cursor: canOpenKb ? 'pointer' : 'default' },
              onClick: () => { if (canOpenKb) guardDirty(() => { $managerOpen.set(false); pluginRunAction('keybinds.openPanel') }) }
            },
              h('span', { key: 'sl' }, t('manage.shortcutLabel')),
              quickKeys.length > 0 && typeof KbdGroup === 'function'
                ? h(KbdGroup, { key: 'kbd', keys: quickKeys, size: 'sm', variant: 'ghost' })
                : h('span', { key: 'fb', style: { color: 'var(--foreground)', fontWeight: 500 } }, quickKeys.length > 0 ? quickKeys.join('+') : t('manage.shortcutUnbound'))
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
                  allTags.length > 0 ? (() => {
                    const { shown, hiddenCount } = visibleTagSlice(allTags, tagsExpanded, TAG_COLLAPSE_LIMIT, tagFilter)
                    return h('div', { key: 'tags', style: S.tagWrap },
                      ...shown.map(tag => h('button', {
                        key: tag, type: 'button',
                        style: tagFilter === tag ? { ...S.tagChip, ...S.tagChipOn } : S.tagChip,
                        onClick: () => setTagFilter(tagFilter === tag ? null : tag)
                      },
                        h('span', { key: 'n', style: TRUNC }, `#${tag}`),
                        h('span', { key: 'c', style: S.tagCount }, String(tagCounts.get(tag) || 0))
                      )),
                      hiddenCount > 0 ? h('button', { key: 'more', type: 'button', style: S.tagToggleBtn, onClick: () => setTagsExpanded(true) }, t('manage.tagsMore').replace('{n}', String(hiddenCount))) : null,
                      tagsExpanded && allTags.length > TAG_COLLAPSE_LIMIT ? h('button', { key: 'less', type: 'button', style: S.tagToggleBtn, onClick: () => setTagsExpanded(false) }, t('manage.tagsLess')) : null
                    )
                  })() : null,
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
                    h(Button, { key: 'en', variant: 'outline', size: 'xs', disabled: checkedIds.size === 0, onClick: () => dispatch({ type: 'batch-toggle', enabled: true }) }, t('manage.enableSelected')),
                    h(Button, { key: 'dis', variant: 'outline', size: 'xs', disabled: checkedIds.size === 0, onClick: () => dispatch({ type: 'batch-toggle', enabled: false }) }, t('manage.disableSelected')),
                    h(Button, { key: 'tag', variant: 'outline', size: 'xs', disabled: checkedIds.size === 0, onClick: () => setBatchTagOpen(true) }, t('manage.batchAddTag')),
                    h(Button, { key: 'del', variant: batchArm ? 'destructiveOutline' : 'outline', size: 'xs', style: { marginLeft: 'auto' }, disabled: checkedIds.size === 0, onClick: () => dispatch({ type: batchArm ? 'batch-delete' : 'arm-batch-delete' }) }, batchArm ? t('manage.batchConfirmDel') : t('manage.batchDelete'))
                  ]
            ) : [
              h(Button, { key: 'sel', variant: 'outline', size: 'xs', disabled: list.length === 0, onClick: () => { setSelectMode(true); setCheckedIds(new Set()); setBatchArm(false); setPendingDel(null) } }, h(Codicon, { key: 'i', name: 'checklist', size: '0.75rem' }), t('manage.select')),
              h('span', { key: 'sp', style: { flex: 1 } }),
              fileSyncSupported ? h(Button, {
                key: 'sync', variant: fileSyncOn ? 'secondary' : 'outline', size: 'xs',
                title: `${fileSyncOn ? t('manage.syncOn') : t('manage.syncOff')} — ${t('manage.syncTip')}`,
                onClick: () => void toggleFileSync(t)
              },
                h('span', { key: 'dot', style: { width: '6px', height: '6px', borderRadius: '999px', background: fileSyncOn ? ACCENT_OK : 'var(--ui-text-tertiary)', opacity: fileSyncOn ? 1 : 0.55 } }),
                t('manage.syncShort')
              ) : null,
              h(Button, { key: 'imp', variant: 'outline', size: 'xs', onClick: () => guardDirty(() => { setImportText(''); setImportMode('merge'); setSlotFill(null); setView('import') }) }, h(Codicon, { key: 'i', name: 'cloud-download', size: '0.75rem' }), t('manage.import')),
              h(ExportMenuPopover, { key: 'exp', t, disabled: list.length === 0, onCopyJson: () => void exportCopy(), onDownloadJson: exportDownload })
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
