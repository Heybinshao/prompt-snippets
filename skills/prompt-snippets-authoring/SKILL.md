---
name: prompt-snippets-authoring
description: Author, normalize, and validate JSON snippets for Hermes Desktop prompt-snippets v2.4+ (11 auto variables, structured fill-in slots, local sync).
version: 0.2.0
author: Heybinshao
license: MIT
platforms: [linux, macos, windows]
metadata:
  hermes:
    tags: [prompt-snippets, snippets, json, prompts, desktop]
    category: productivity
    related_skills: []
---

# Prompt Snippets Authoring (v2.4+)

Author, normalize, validate, and deliver JSON snippet entries for the Hermes Desktop **Prompt Snippets** plugin (`prompt-snippets` v2.4.0+).

## When to Use

- User asks to write, convert, or batch-import custom prompt snippets for `prompt-snippets`.
- User wants to update existing snippets via JSON import or local file sync (`snippets.json`).
- User wants to turn a reusable prompt with manual placeholders (`<...>`, `[...]`, etc.) into a `prompt-snippets` template using auto variables and structured fill-in slots.

## JSON Schema (v2.4 Contract)

Top-level payload **must be a JSON array** (`[...]`). Each item passes through `normalizeSnippet`:

```json
[
  {
    "id": "kebab-case-stable-id",
    "label": "Short action title",
    "description": "One-sentence purpose shown under the title",
    "text": "Prompt body with {{draft}} or {{风格|简洁|详细}}...",
    "tags": ["review", "code"],
    "enabled": true,
    "pinned": false
  }
]
```

| Field | Type | Required | Rules & Defaults |
|---|---|---|---|
| `label` | `string` | **Yes** | Short verb phrase or task title. Missing or non-string → entry silently skipped on import. |
| `text` | `string` | **Yes** | Full prompt body. Missing or non-string → entry silently skipped on import. |
| `id` | `string` | Recommended | Stable kebab-case ID (e.g. `handoff-write`, `code-review-diff`) or `s-<id>`. Required for deduplication and overwrite updates; auto-generated if omitted. |
| `description` | `string` | Optional | One concise sentence explaining when to use it. Default `""`. |
| `tags` | `string[]` or `string` | Optional | Preferred: string array `["review", "git"]` (comma-separated string is also accepted and normalized, deduplicated case-insensitively). Default `[]`. |
| `enabled` | `boolean` | Optional | Default `true`. Set `false` to keep archived/disabled. |
| `pinned` | `boolean` | Optional | Default `false`. Pinned items stay at the top of QuickPicker and Manager. |

Runtime metadata fields (`useCount`, `lastUsedAt`, `createdAt`, `updatedAt`) are managed by the plugin—**omit them** when authoring new snippets unless migrating an existing backup.

## Template Syntax (Only 2 Concepts: Auto Variables & Fill-in Slots)

`prompt-snippets` v2.4 intentionally keeps the mental model simple—**only** built-in auto variables and fill-in slots (do **not** emit Mustache conditional blocks like `{{#key}}...{{/key}}`, which are not supported).

### 1. Built-in Auto Variables (11 auto-expanded, case-insensitive)

#### Everyday (6)
| Variable | Behavior |
|---|---|
| `{{draft}}` | Wraps current composer draft (replaces draft when non-empty; inserts body as-is when empty). |
| `{{clipboard}}` | Inserts current system clipboard text. |
| `{{date}}` | Current local date (`YYYY-MM-DD`). |
| `{{time}}` | Current local time (`HH:mm`). |
| `{{datetime}}` | Current local date and time (`YYYY-MM-DD HH:mm`). |
| `{{weekday}}` | Current local day of week (e.g. `星期五` / `Friday`, prevents weekday hallucination). |

#### Workspace & Session Context (5)
| Variable | Behavior |
|---|---|
| `{{project}}` | Current workspace leaf folder name (derived from `cwd`). |
| `{{model}}` | Current chat main model name. |
| `{{cwd}}` | Current workspace directory full path. |
| `{{profile}}` | Active Hermes profile name. |
| `{{session}}` | Current stored session ID (useful for handoff/debugging). |

### 2. Fill-in Slots (interactive micro-form on `⌃S` or Manager insert/send)

Any `{{...}}` token that is **not** a plain built-in variable becomes a **fill-in slot**:

| Form | Syntax Example | UI Behavior |
|---|---|---|
| Single-line text | `{{任务名}}` | Single-line input (remembers last 3 MRU values) |
| With default | `{{语言=中文}}` | Pre-filled input; hit Enter to keep default |
| Quick choices | `{{风格\|简洁\|详细\|口语}}` | Clickable option buttons (defaults to first choice) |
| Multiline text | `{{背景:text}}` | Large textarea (`↵` newline, `⌘↵` send) |
| Optional | `{{补充?}}` or `{{补充?:text}}` | Allowed to stay blank without triggering empty-required-slot send warning |

Authoring rules:
- Use `{{槽位名}}` for actual interactive inputs instead of static `<...>` or `[...]` placeholders.
- **Chinese section headers like `【第一步】`, `【输出】`, `【禁止】` are completely fine as normal prompt structure**—do NOT convert section headings into slots.
- Duplicate slot names in the same snippet automatically share one input field and inherit the richest modifier definition (write the full modifier once, e.g. `{{风格|简洁|口语}}`, and short `{{风格}}` elsewhere).
- Never emit empty `{{}}` braces or `{{#...}}`/`{{/...}}` tags.

## Authoring Workflow

1. **Inspect existing library first (read-only)** if `~/.hermes/plugin-data/prompt-snippets/snippets.json` exists:
   - Reuse existing tag taxonomy and match the user's concise naming style.
   - Check existing `id`s to avoid accidental collisions (or intentionally reuse an `id` when updating).
2. **Draft the snippet array**:
   - Keep `label` scannable (verb phrase, ≤ 12 CJK chars or ≤ 4 English words).
   - Keep `description` to one sentence of trigger condition / discipline.
   - Prefer auto variables (`{{draft}}`, `{{clipboard}}`, `{{date}}`, `{{weekday}}`, `{{project}}`, etc.) whenever context is automatic; use structured slots (`{{风格|A|B}}`, `{{语言=中文}}`, `{{材料:text}}`, `{{备注?}}`) when the user picks or supplies parameters at send time.
   - Assign deterministic kebab-case `id`s for recurring updates or paired snippets.
   - For external collections, attach a source tag so the user can filter or batch-manage later.
3. **Validate mechanically before delivery**:
   Run the bundled validator script:
   ```bash
   python3 scripts/validate_snippets.py /path/to/snippets-import.json
   ```
   Verify: valid UTF-8 JSON, top-level array, non-empty string `label` & `text`, unique `id`s, no empty `{{}}` or unsupported conditional tags, and accurate variable/slot summary.
4. **Deliver through the right channel** (never touch Electron's live LevelDB):

| Scenario | Delivery Channel |
|---|---|
| **Local file sync is ON** (`~/.hermes/plugin-data/prompt-snippets/snippets.json` exists and user wants direct update) | Read existing `snippets.json`, merge/update cleanly (preserving existing order and runtime counters `useCount`/`lastUsedAt`/`createdAt`), validate with `validate_snippets.py`, then write back. Opening QuickPicker or Manager auto-reloads it. |
| **Local file sync is OFF** (or user asked for an importable package) | Save a standalone `.json` file (and optionally copy to clipboard for single snippets). Instruct the user: `⌃S` → gear icon (Manager) → bottom-left **Import** → choose `.json` file or paste → **Merge** (add new only) or **Overwrite** (update matching `id`s + add new). |

## Import Semantics Quick Reference

- **Merge (`overwrite: false`)**: Keeps existing local entries when `id` matches; only appends new entries.
- **Overwrite (`overwrite: true`)**: Replaces `label`, `description`, `text`, `tags`, `enabled`, `pinned` for matching `id`s while preserving `useCount` / `lastUsedAt` / `createdAt`, and appends new entries.
- Never claim "already imported" when delivering a standalone JSON file—report it as ready to import with exact UI steps.
