# Prompt Snippets — Hermes 桌面端自定义提示词片段 ![版本](https://img.shields.io/badge/版本-v2.1.0-blue)

[![Hermes 官方插件目录](https://img.shields.io/badge/Hermes_官方插件目录-已收录-blue)](https://hermes-agent.nousresearch.com/docs/plugins)

Hermes Agent 桌面端插件：把你高频使用的提示词存成片段，随时通过快捷键一键插入、填参或直接发送。

官方自带的「提示词片段」是写死的三条（code review / implementation plan / explain this），无法自定义。这个插件在**保持零配置负担、完全可控（想怎么写就怎么写、想怎么排就怎么排）**的前提下，提供了三条顺手的使用路径：

| 入口 | 界面 | 用途 |
|---|---|---|
| 全局快捷键（默认 **⌃S**，可改绑） | 快捷浮窗（官方 `/` 同款玻璃卡片）：`#标签` 快选条（`Tab` 循环）→ 多词模糊过滤 → 底部微预览 + 变量高亮 → **`↵` 插入 / `⌘↵` 直发 / `⌥↵` 行内 / `⇧↵` 复制 / `⌘E` 编辑** | 日常高频调用，手不离键盘 |
| 输入框「+」菜单 / ⌘K「我的片段」/ 浮层齿轮按钮 | 80% 视口 Master-Detail 管理浮窗：左栏检索、状态筛选（含「未用过」）、拖拽排序 ⠿ 与批量操作（含批量 `+标签`）；右栏源码变量高亮、模拟展开、双击正文直进编辑与实时预览 | 维护、筛选与整理片段库 |
| 输入框选中文字 → 右键「存为提示词片段」 | 自动打开管理面板新建页并预填所选文本 | 写到好用的 prompt 随手沉淀 |

---

## 核心特性（v2.1.0）

### 1. 快捷浮窗（`QuickPicker`）
- **一键直发 & 原地跳转**：支持 `↵` 块级插入、**`⌘↵` 直接发送**（接入官方 `host.composer.submit`）、`⌥↵` 行内插入、`⇧↵` 复制到剪贴板、**`⌘E` 直达该条编辑页**
- **告别盲选**：搜索框下方提供可横向滚动的 `#标签` 快选条（支持 `Tab` 键循环切换）；底部展示 2~3 行正文微预览与高亮变量胶囊，含 `{{draft}}` 时明确提示「包裹当前草稿」
- **原地命名槽位填参**：命中含自定义 `{{槽位名}}` 的片段时，浮窗原地切为轻量填参表单，实时预览拼装结果，填完 `↵` 插入或 `⌘↵` 直发，`Esc` 返回列表

### 2. 动态变量 & 命名填参槽位
- **6 个内置变量**（自动展开）：
  - `{{draft}}`：包裹输入框当前草稿（空输入框时直接插入正文）
  - `{{clipboard}}`：自动填入系统剪贴板内容
  - `{{cwd}}`：自动填入当前会话工作区路径（适合代码仓库类提示词）
  - `{{date}}` / `{{time}}` / `{{datetime}}`：自动填入当前日期与时间
- **任意命名槽位**：正文里写入非内置变量名（如 `{{操作}}`、`{{样本}}`、`{{时间}}`），即自动识别为填参槽位，编辑态与预览态均以琥珀色虚线胶囊高亮；编辑页检测到中文 `【...】` 占位符时，自动浮现「`【】` 转 `{{槽位}}`」一键转换按钮

### 3. 管理与编辑窗口（`ManagerDialog`）
- **清晰的动线分层**：预览态顶栏集中「编辑 / 创建副本 / 置顶 / 启用 / 删除」，底栏只留「插入输入框 / 直接发送」；**双击预览正文**直接进入编辑；点击顶栏 `#标签` 可反向筛选左栏；创建副本后直接进入编辑态，新建保存后自动滚动定位
- **所见即所得**：预览态源码视图内联高亮所有 `{{变量}}` 与 `{{槽位}}`，支持「模拟展开」一键查看替换效果；编辑态头部提供「编写 / 预览」切换、置顶开关与 `• 未保存` 状态标；标签支持回车生成胶囊与已有标签快速点选
- **不破坏手排的轻量化治理**：严格保持手动拖拽 + 置顶顺序；每行显示极淡使用次数（如 `×6`），状态筛选新增「未用过」方便定期清理；批量模式采用顶/底分离布局并支持 **批量 `+标签`**；支持 `↑↓ / Enter / ⌘↵ / E / ⌘F` 全键盘操作
- **导入导出 & 本地文件同步**：左下常驻「导入 / 复制 JSON / 下载 `.json`」，导入前实时显示解析摘要（新增/已存在条数）；顶栏提供 **`ctx.files` 本地同步开关**，开启后与插件数据目录 `snippets.json` 双向同步，方便备份与让 Hermes Agent 直接帮你整理维护

---

## 界面预览

**快捷浮窗（`⌃S` 呼出）**——贴合输入框上方，支持 `#标签` 快选、底部微预览、填槽与 `⌘↵` 一键直发：

![quick-picker](assets/quick-picker.jpg)

**管理与编辑窗口**——80% Master-Detail 布局，含本地同步、使用次数微标、源码变量高亮、模拟展开与直接发送：

![manager](assets/manager.jpg)

---

## 安装

### 方式一：官方插件目录（推荐，已通过官方审查收录）

```bash
hermes plugins install prompt-snippets
```

装完重启 Hermes 桌面端（⌘Q 后重新打开）即可。升级：

```bash
hermes plugins update prompt-snippets
```

> 目录条目钉在某个已评审的 commit 上——仓库后续提交不会自动进目录，实际装到的版本以插件卡片版本号为准。

### 方式二：从 Git 安装（装仓库最新提交）

把下面这段话直接发给 Hermes：

```text
从 Git 安装这个桌面插件：https://github.com/Heybinshao/prompt-snippets
```

也可以走桌面端「技能与工具 → 插件」页面上方的「从 Git 安装」按钮；升级时重做一遍并在弹窗里勾「强制重装」。

### 方式三：手动放置

1. 确认安装了 [Hermes Agent](https://github.com/NousResearch/hermes-agent) 桌面端
2. 下载本仓库的 [`desktop/plugin.js`](desktop/plugin.js)，放到 `~/.hermes/desktop-plugins/prompt-snippets/plugin.js`（目录不存在就创建）
3. 桌面端每 5 秒扫描该目录，落盘即自动加载（也可 `⌘K` → **Reload desktop plugins**）

> ⚠️ 插件入口在仓库的 `desktop/` 子目录里，别把整个仓库 clone 进 `~/.hermes/desktop-plugins/`——多出一层目录，宿主就找不到入口文件了。

---

## 使用速查

### 快捷键总表

| 场景 | 快捷键 | 效果 |
|---|---|---|
| 聊天界面 | `⌃S`（可改绑） | 呼出 / 收起快捷浮窗 |
| 快捷浮窗 | `↑ / ↓` 或 `⌃N / ⌃P` | 上下选择片段 |
| 快捷浮窗 | `Tab` / `⇧Tab` | 循环切换 `#标签` 过滤 |
| 快捷浮窗 | `↵` | 块级插入（含槽位则进入填参） |
| 快捷浮窗 | `⌘↵` | 直接发送到当前会话 |
| 快捷浮窗 | `⌥↵` / `⇧↵` | 行内插入 / 复制到剪贴板 |
| 快捷浮窗 | `⌘E` | 打开管理窗并直接编辑当前片段 |
| 管理窗口（浏览态） | `⌘F` / `↑↓` / `E` / `↵` / `⌘↵` | 搜索 / 切换 / 编辑 / 插入 / 直发 |
| 管理窗口（编辑态） | `⌃S` 或 `⌘S` 或 `⌘↵` / `Esc` | 保存当前草稿 / 取消编辑 |

> 改绑快捷键：点击管理浮窗顶栏右上角的快捷键胶囊（默认 `⌃S`），直达 **Settings → 键盘快捷键 → Composer → 我的片段**。⚠️ 纯 Option/Alt 组合（如 `⌥S`）在输入框内会被 Hermes 忽略，建议使用 `⌃` / `⌘` 组合。

---

## 数据与同步

- **默认存储**：浏览器 `localStorage`，key `hermes.plugin.prompt-snippets.snippets-v1`，零构建、零后端
- **本地文件同步（可选）**：管理窗顶栏开启「本地同步」后，自动读写插件数据目录的 `snippets.json`（走官方 `ctx.files`）；外部（如 Hermes Agent）修改该文件后，打开浮窗或管理窗会自动热加载
- **备份与迁移**：管理窗左下直接「复制 JSON」或「下载 `.json`」；导入支持合并或覆盖，并带导入前摘要
- **卸载**：删除 `~/.hermes/desktop-plugins/prompt-snippets/` 目录即可

---

## 配套 Agent Skill（让 Hermes 帮你写片段）

仓库内置了一个零依赖的配套 Skill [`skills/prompt-snippets-authoring`](skills/prompt-snippets-authoring/SKILL.md)（附带机械校验脚本 `scripts/validate_snippets.py`），装上后可以直接让 Hermes 按 v2.1.0 规范帮你编写、批量转换与维护片段：

- 自动按插件 Schema 生成顶层 JSON 数组（含固定 `id`、`tags`、`pinned` 等字段）
- 自动选用 6 个内置变量（`{{draft}}`/`{{clipboard}}`/`{{cwd}}`/`{{date}}`/`{{time}}`/`{{datetime}}`）与 QuickPicker 原地填参槽位 `{{槽位名}}`
- 交付前自动运行 `validate_snippets.py` 校验字段完整、`id` 唯一、无遗留静态占位符
- 开启「本地同步」时可直接合并写回 `~/.hermes/plugin-data/prompt-snippets/snippets.json`（打开浮窗即热加载）；未开启时产出标准 `.json` 导入文件

### 安装配套 Skill

```bash
hermes skills install Heybinshao/prompt-snippets/skills/prompt-snippets-authoring
```

也可以手动把本仓库的 `skills/prompt-snippets-authoring/` 目录复制到 `~/.hermes/skills/prompt-snippets-authoring/`。

### 使用示例

直接对 Hermes 说：

```text
帮我写一条代码审查的提示词片段加进 prompt-snippets，支持包裹当前草稿并带一个 {{重点关注}} 槽位。
```

```text
把这份提示词合集整理成 prompt-snippets 可导入的 JSON，打上对应标签并跑一遍校验。
```

---

## 技术说明

- 插入与直发全部走 Hermes 官方 `host.composer` 接口（`insertText` / `getDraft` / `setDraft` / `submit` / `focus`），按会话精确寻址、零 DOM 侵入
- 多会话隔离走官方 `useComposerSession()`，IME 确认回车走官方 `isSubmitEnter()`，剪贴板走官方 `writeClipboardText()`，本地同步走官方 `ctx.files`
- 浮窗与管理窗口全部采用官方 SDK 组件渲染，自动跟随应用主题与语言（EN / 简中 / 繁體）
- 插件热重载 / 停用时自动清理全部状态与监听器，无残留

---

## 关于作者

**彬少** —— 一个什么都折腾一下的人：装系统 · 玩AI · 搭知识库 · 做设计。这个仓库里的东西都是我自己的卡点长出来的，日常在用，做完就开源。

微信公众号 **「宝藏彬少」**：折腾，是为了更好用。欢迎关注交流。

## 许可证

[CC BY-NC 4.0](LICENSE) © 2026 Binshao
