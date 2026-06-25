# dev-hub clipper (Chrome extension)

> **English** · [한국어](./README-ko.md)

A Chrome extension that converts the current web page to markdown and saves it directly into the Obsidian **`dev-hub/_clips/`** folder. The saved raw clip is then refined by the Mac mini watcher (`_meta/pipeline/`) into `0-inbox/` via `claude -p`.

- Main-text extraction: Mozilla **Readability**
- HTML→Markdown: **Turndown** (+ GFM plugin: tables, etc.)
- Markdown preview: **marked** (rendered viewer + edit toggle)
- File writing: **File System Access API** (no app/plugin/daemon, no length limit)
- The directory permission is persisted in IndexedDB — pick the folder only once

## Install (load unpacked)

1. Chrome → `chrome://extensions`
2. Enable **Developer mode** (top right)
3. **Load unpacked** → select this folder (`chrome-extension`)
4. Pin **dev-hub clipper** from the puzzle icon (optional)

## Usage

1. Extension popup → **📁 Set/Change _clips folder** → in the file picker choose
   `…/<your vault>/dev-hub/_clips` and grant permission
   - (Once. After a browser restart the first clip may re-prompt for permission — just allow.)
2. On the page to save → popup → **👁 Extract / Preview**
3. Review the rendered markdown (toggle 👁 View / ✏️ Edit), tweak if needed
4. **💾 Save to _clips** → saved as `_clips/<title>.md` → syncs → the worker refines → `0-inbox/`

## Raw format saved

```markdown
---
title: "Page title"
source: "https://original-url"
clipped: YYYY-MM-DD
tags:
  - clippings
---

(body markdown)
```

`tags: [clippings]` marks "not yet refined." The worker's refine step fills in `type/status/summary/related` and real tags, writing a fresh note into `0-inbox/`.

## Notes / limits

- **Desktop Chrome only** (File System Access API). Mobile not supported.
- Some pages (`chrome://`, PDFs, strict-CSP sites) block script injection so extraction may fail — the status line shows an error, and where possible it falls back to saving the raw body.
- Libraries are vendored under `vendor/` (no remote loading; MV3 CSP compliant).
- If clips land somewhere other than `_clips/`, re-check the path in folder settings.

## Files

| File | Role |
|---|---|
| `manifest.json` | MV3 definition (permissions: activeTab, scripting) |
| `popup.html` / `popup.js` | UI + extract/convert/save logic |
| `extract.js` | injected into the page (Readability main-text extraction) |
| `vendor/` | Readability.js, turndown.js, turndown-plugin-gfm.js, marked.min.js |
