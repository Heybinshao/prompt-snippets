#!/usr/bin/env python3
"""Validate a prompt-snippets v2.4+ JSON file before import or local sync write."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

BUILTIN_VARS = {
    "draft", "clipboard", "date", "time", "datetime", "weekday",
    "project", "model", "cwd", "profile", "session",
}
EMPTY_BRACE_RE = re.compile(r"\{\{\s*\}\}")
ANY_TOKEN_RE = re.compile(r"\{\{\s*([^{}\n]+?)\s*\}\}")


def validate_file(path: Path) -> int:
    try:
        raw = path.read_text(encoding="utf-8")
    except OSError as exc:
        print(f"ERROR: cannot read {path}: {exc}", file=sys.stderr)
        return 1

    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        print(f"ERROR: invalid JSON: {exc}", file=sys.stderr)
        return 1

    if not isinstance(data, list):
        print("ERROR: top-level JSON value must be an array ([...]).", file=sys.stderr)
        return 1

    if len(data) == 0:
        print("WARN: snippet array is empty.")
        return 0

    errors: list[str] = []
    warnings: list[str] = []
    seen_ids: set[str] = set()

    for idx, item in enumerate(data):
        prefix = f"item[{idx}]"
        if not isinstance(item, dict):
            errors.append(f"{prefix}: must be a JSON object")
            continue

        label = item.get("label")
        text = item.get("text")
        if not isinstance(label, str) or not label.strip():
            errors.append(f"{prefix}: missing or empty string 'label'")
        if not isinstance(text, str) or not text.strip():
            errors.append(f"{prefix}: missing or empty string 'text'")

        sn_id = item.get("id")
        if sn_id is not None:
            if not isinstance(sn_id, str) or not sn_id.strip():
                errors.append(f"{prefix}: 'id' must be a non-empty string when provided")
            elif sn_id in seen_ids:
                errors.append(f"{prefix}: duplicate id '{sn_id}'")
            else:
                seen_ids.add(sn_id)
        else:
            warnings.append(f"{prefix} ({label!r}): no explicit 'id' (cannot deduplicate or overwrite later)")

        tags = item.get("tags")
        if tags is not None and not isinstance(tags, (list, str)):
            errors.append(f"{prefix}: 'tags' must be a string array or comma-separated string")
        elif isinstance(tags, list) and any(not isinstance(t, str) for t in tags):
            errors.append(f"{prefix}: every element of 'tags' must be a string")

        for bool_field in ("enabled", "pinned"):
            if bool_field in item and not isinstance(item[bool_field], bool):
                errors.append(f"{prefix}: '{bool_field}' must be a boolean")

        if isinstance(text, str):
            if EMPTY_BRACE_RE.search(text):
                errors.append(f"{prefix} ({label!r}): contains empty '{{{{}}}}' placeholder")
            for m in ANY_TOKEN_RE.finditer(text):
                raw_inner = m.group(1).strip()
                if raw_inner.startswith("#") or raw_inner.startswith("/"):
                    warnings.append(
                        f"{prefix} ({label!r}): token '{{{{{raw_inner}}}}}' looks like unsupported conditional syntax (not supported in v2.4+)"
                    )

    for w in warnings:
        print(f"WARN: {w}")

    if errors:
        for e in errors:
            print(f"ERROR: {e}", file=sys.stderr)
        return 1

    builtin_used: set[str] = set()
    slots_used: set[str] = set()
    for item in data:
        for m in ANY_TOKEN_RE.finditer(item["text"]):
            name = m.group(1).strip()
            if not name:
                continue
            if name.lower() in BUILTIN_VARS:
                builtin_used.add(name.lower())
            else:
                slot_name = re.split(r"[|=:]", name, maxsplit=1)[0].rstrip("?").strip()
                if slot_name:
                    slots_used.add(slot_name)

    print(
        f"OK: {len(data)} valid snippet(s), {len(seen_ids)} explicit id(s), "
        f"built-in vars={sorted(builtin_used)}, named slots={sorted(slots_used)}"
    )
    return 0


def main() -> int:
    if len(sys.argv) != 2:
        print(f"Usage: {sys.argv[0]} <snippets.json>", file=sys.stderr)
        return 2
    return validate_file(Path(sys.argv[1]))


if __name__ == "__main__":
    raise SystemExit(main())
