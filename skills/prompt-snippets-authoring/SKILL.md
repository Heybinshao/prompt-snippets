---
name: prompt-snippets-authoring
description: Author and validate JSON snippets for prompt-snippets v2.1+.
version: 0.1.0
author: Heybinshao
license: MIT
platforms: [linux, macos, windows]
metadata:
  hermes:
    tags: [prompt-snippets, snippets, json, prompts, desktop]
    category: productivity
    related_skills: []
---

# Prompt Snippets Authoring (v2.1+)

Author, normalize, validate, and deliver JSON snippet entries for the Hermes Desktop **Prompt Snippets** plugin (`prompt-snippets` v2.1.0+).

## When to Use

- User asks to write, convert, or batch-import custom prompt snippets for `prompt-snippets`.
- User wants to update existing snippets via JSON import or local file sync (`snippets.json`).
- User wants to turn a reusable prompt with placeholders into a `prompt-snippets` template using dynamic variables and named fill-in slots.

## JSON Schema (v2.1.0 Contract)

Top-level payload **must be a JSON array** (`[...]`). Each item passes through `normalizeSnippet`:

```json
[
  {
    "id": "kebab-case-stable-id",
    "label": "Short action title",
    "description": "One-sentence purpose shown under the title",
    "text": "Prompt body with {{draft}} or {{SlotName}}...",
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

## Template Variables & Named Slots

Use v2.1.0 template syntax inside `text`:

### 1. Built-in Dynamic Variables (auto-expanded, case-insensitive)

| Variable | Behavior |
|---|---|
| `{{draft}}` | Wraps current composer draft (replaces draft when non-empty; inserts body as-is when empty). |
| `{{clipboard}}` | Inserts current system clipboard text. |
| `{{cwd}}` | Inserts current session workspace path. |
| `{{date}}` | Current local date (`YYYY-MM-DD`). |
| `{{time}}` | Current local time (`HH:MM`). |
| `{{datetime}}` | Current local date and time (`YYYY-MM-DD HH:MM`). |

### 2. Named Fill-in Slots (interactive form in QuickPicker)

Any `{{Name}}` token that is **not** one of the 6 built-in variables (e.g. `{{目标文件}}`, `{{受众}}`, `{{PR}}`) is automatically detected as a **named slot**:
- Triggering the snippet in QuickPicker (`⌃S`) switches inline to a lightweight fill-in form with live preview.
- Do **not** use static brackets like `「...」`, `<...>`, or `【...】` for interactive parameters—use `{{槽位名}}` directly.
- Keep slot names short, unambiguous, and consistent when reused in the same snippet (duplicate names share one input field).

## Authoring Workflow

1. **Check existing library first (read-only)** if `~/.hermes/plugin-data/prompt-snippets/snippets.json` exists:
   - Reuse existing tag taxonomy and match the user's concise style.
   - Check existing `id`s to avoid accidental collisions (or intentionally reuse an `id` when updating).
2. **Draft the snippet array**:
   - Keep `label` scannable (verb phrase, ≤ 12 CJK chars or ≤ 4 English words).
   - Keep `description` to one sentence of trigger condition / discipline.
   - Use `{{draft}}` / `{{clipboard}}` / `{{cwd}}` / `{{date}}` where context is automatic, and `{{槽位名}}` where the user supplies parameters at send time.
   - For paired snippets or recurring updates, always assign deterministic kebab-case `id`s.
   - For external collections, add a source tag (e.g. author/source name) so the user can filter or bulk-delete later.
3. **Validate mechanically before delivery**:
   Run the bundled validator script:
   ```bash
   python3 scripts/validate_snippets.py /path/to/snippets-import.json
   ```
   Verify: valid UTF-8 JSON, top-level array, non-empty string `label` & `text`, unique `id`s, no accidental `【...】` bracket placeholders left unconverted.
4. **Deliver through the right channel** (never touch Electron's live LevelDB):

| Scenario | Delivery Channel |
|---|---|
| **Local file sync is ON** (`~/.hermes/plugin-data/prompt-snippets/snippets.json` exists and user wants direct update) | Read existing `snippets.json`, merge/update cleanly (preserving existing order and runtime counters like `useCount`/`lastUsedAt`), validate with `validate_snippets.py`, then write back. Opening QuickPicker or Manager auto-reloads it. |
| **Local file sync is OFF** (or user asked for an importable package) | Save a standalone `.json` file (and optionally `pbcopy` on macOS for single/small snippets). Instruct the user: `⌃S` → gear icon (Manager) → bottom-left **Import** → choose `.json` file or paste → **Merge** (add new only) or **Overwrite** (update matching `id`s + add new). |

## Import Semantics Quick Reference

- **Merge (`overwrite: false`)**: Keeps existing local entries when `id` matches; only appends new entries.
- **Overwrite (`overwrite: true`)**: Replaces `label`, `description`, `text`, `tags`, `enabled`, `pinned` for matching `id`s while preserving `useCount` / `lastUsedAt` / `createdAt`, and appends new entries.
- Never claim "already imported" when delivering a standalone JSON file—report it as ready to import with exact UI steps.
