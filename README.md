# LLM-Maintained Knowledge Hub (Dev Knowledge Hub)

> **English** · [한국어](./README-ko.md)

> Clip something from the web, or ask an LLM a question, and the **LLM automatically organizes, classifies, and links it** into a markdown wiki. You only **capture and review**; the **LLM** does the organizing.

This single document explains the architecture and lets you reproduce it in **non-iCloud environments too** (Dropbox, Syncthing, git, single machine, etc.).

---

## TL;DR

- **Knowledge standard**: an Obsidian (or any markdown) vault. Folders represent lifecycle only (`0-inbox → 1-notes → 2-moc → 9-archive`); classification lives in **frontmatter** (`type`/`status`/`tags`), not folders.
- **Capture**: a Chrome extension (page → markdown) or "ask the LLM to organize it" drops a raw clip into `_clips/`.
- **Refine**: a folder watcher detects new clips → a **headless LLM** (`claude -p`) summarizes/translates/tags/links per the standard and writes into `0-inbox/`.
- **Review**: you read `0-inbox/`, promote good notes to `1-notes/`, archive/delete the rest.
- **Sync is a swappable layer** — iCloud is just one option.

Inspired by Andrej Karpathy's ["LLM Wiki"](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f): instead of re-retrieving raw docs on every query like RAG, the LLM **incrementally compiles a persistent wiki** so knowledge compounds over time.

---

## Architecture (4 layers)

```
┌──────────────┐   ┌───────────────┐   ┌──────────────────┐   ┌────────────┐
│ 1. Capture   │ → │ 2. Sync       │ → │ 3. Refine worker │ → │ 4. Review  │
├──────────────┤   ├───────────────┤   ├──────────────────┤   ├────────────┤
│ Chrome ext   │   │ ★ SWAPPABLE ★ │   │ folder watcher   │   │ human:     │
│ / "organize" │   │ iCloud/Dropbox│   │  + headless LLM  │   │ 0-inbox →  │
│ / manual     │   │ /Syncthing/git│   │  (claude -p)     │   │ 1-notes /  │
│              │   │ /single host  │   │                  │   │ archive    │
│ → _clips/    │   │ propagate vault│  │ _clips→0-inbox   │   │            │
└──────────────┘   └───────────────┘   └──────────────────┘   └────────────┘
        Everyone looks at one shared vault directory. Layers talk only through files.
```

Core principle: **each layer communicates only via "shared folder + markdown files."** So any layer is independently replaceable.
- Swap the capture tool (extension → another clipper) — it just needs to drop into `_clips/`.
- Swap sync (iCloud → Syncthing) — the rest is unchanged.
- Swap the LLM engine (`claude -p` → API) — just honor the worker contract.

---

## Layer 1 — Knowledge standard (vault convention)

A **convention**, not a tool. Works without Obsidian, in any markdown editor.

### Folders (lifecycle only)
```
dev-hub/
├── 0-inbox/      # refined but not-yet-reviewed queue
├── 1-notes/      # reviewed & promoted permanent notes (1-level topic subfolders allowed)
├── 2-moc/        # Map of Content = topic index/hub notes
├── 9-archive/    # graduated/retired (not a trash can)
├── _templates/   # per-type note templates
├── _attachments/ # images, etc.
├── _clips/       # capture landing zone (+ _processing/_done/_failed)
└── _meta/        # standard.md (SSOT), pipeline scripts, status.md
```
> **Why not classify by folder**: "which folder does this note go in?" is the biggest friction. Folders express lifecycle only; topical classification is handled by `tags`/MOC, removing the friction.

### Frontmatter schema (all notes)
```yaml
---
title:                       # human-readable title
type: reference              # reference|concept|howto|log|decision|moc
status: inbox                # inbox|living|stable|archived
created: 2026-06-25
updated: 2026-06-25
tags: [web3, testing]        # lowercase kebab, reuse existing first
source: https://...          # origin (if any)
summary: one-line summary    # REQUIRED — human scan + LLM context
related: ["[[other-note]]"]  # directly linked notes
---
```
- Classification = `type` + `status` + `tags`. Query/filter on these instead of folders.
- `summary` is **required**: serves fast human scanning and LLM/RAG injection at once (machine-readable, consistent metadata).

### Note types (6)
| type | use | atomicity |
|---|---|---|
| `reference` | external knowledge digest (library/paper/article) | loose |
| `concept` | a concept in your own words | 1 note = 1 concept |
| `howto` | procedure/recipe | loose |
| `log` | work/debug record (date-prefixed) | loose |
| `decision` | tech decision (ADR-lite, date-prefixed) | 1 decision |
| `moc` | topic index | - |

### Lifecycle
```
capture(_clips) → [LLM refine] → 0-inbox(status:inbox)
              → [human review] → 1-notes(living|stable) → when stale → 9-archive
```

---

## Layer 2 — Capture (→ `_clips/`)

Anything that drops raw markdown into `_clips/` works.

| Method | Description | Note |
|---|---|---|
| **Chrome extension** | current page → Readability (main text) + Turndown (MD) → saves to `_clips/`. Preview/edit supported | this repo's `chrome-extension/` |
| **"ask the LLM to organize"** | LLM writes a standard-compliant note from the conversation | Claude Code skill, etc. |
| **Manual** | just drop a `.md` into `_clips/` | |

### Three ways a browser can write into the vault (important)
Browsers can't write to arbitrary paths. Pick one:
1. **File System Access API** — grant the folder once → the extension writes directly. No app/plugin needed. (desktop Chrome only)
2. **App handoff** (`obsidian://`) — the Obsidian desktop app writes it. Needs the app; long articles need the Advanced URI plugin.
3. **Native Messaging / local daemon** — a native helper writes it.

> This repo's extension uses the **File System Access API** (self-contained). You can also just use Obsidian Web Clipper (app-handoff).

---

## Layer 3 — Sync (★ swappable ★ — the non-iCloud key)

You only need the **worker machine** and the **capture machine** to see the same `dev-hub/` folder. The mechanism is up to you.

| Method | Good for | Watch out |
|---|---|---|
| **iCloud Drive** | mac ecosystem | turn off "Optimize Mac Storage" (placeholders), sync latency |
| **Dropbox / Google Drive** | cross-platform | disable selective sync, ignore `.tmp` conflict files |
| **Syncthing** | self-hosted/privacy | P2P, no cloud needed. **Recommended alternative** |
| **git repo** | team sharing + history | capture/refine must commit·pull/push (needs automation); manage conflicts |
| **single machine** | simplest | no sync at all; capture + worker on one box → works immediately |
| **NFS/SMB share** | shared server | worker watches the mount path |

**Team example**: use a shared git repo or Syncthing folder as the vault, run the watcher on **one worker machine** (or CI). Everyone just pushes/syncs clips.

> ⚠️ **Run the worker (watcher) in only one place.** Two machines watching the same `_clips/` cause duplicate refinement (locks are per-machine).

---

## Layer 4 — Refine worker (watcher + headless LLM)

The heart: detect new clips and refine via LLM. **Two parts**:

### (a) Folder watcher — per OS
| OS | Method |
|---|---|
| **macOS + iCloud** | **Folder Action (AppleScript)** ★ — launchd+WatchPaths does NOT reliably fire on iCloud (verified). Run the worker from a local path (`~/.local/bin`) |
| **macOS (non-iCloud)** | `launchd` + `WatchPaths` (needs a GUI session), or `cron`/polling |
| **Linux** | `systemd .path` unit, `inotifywait` (inotify-tools), or cron polling |
| **Windows** | Task Scheduler + polling, or a `ReadDirectoryChangesW` script |
| **Any OS** | **N-second polling loop** (most portable — works even when events don't fire) |

> Event-based (WatchPaths/inotify) is faster, but **polling is the most robust** (resilient to sync latency / headless contexts). On a headless server, prefer polling.

### (b) Refine engine — headless LLM
| Engine | Description |
|---|---|
| **`claude -p`** (Claude Code headless) | uses file read/search/write tools directly; easy to reference the skill/standard. **Recommended** |
| **Anthropic/OpenAI API script** | lighter, but you reimplement file-search/write logic |
| other LLM CLI | anything that honors the contract below |

### Worker contract (what the refine script does)
1. Move a new `.md` from `_clips/` into `_processing/` (makes the in-flight state visible).
2. Hand the LLM the **refine prompt** → the LLM:
   - reads `_meta/standard.md` (the standard)
   - decides `type`, searches the vault for `related` links, reuses existing tags
   - **for non-Korean sources: writes a Korean rendering + keeps the original**
   - writes `0-inbox/<kebab>.md` with complete frontmatter (`status: inbox`)
3. On success → move raw to `_done/`; on failure → `_failed/`.
4. Updates `_meta/pipeline/status.md` (dashboard) and `refine.log`.

### Observability
- Files piling up in top-level `_clips/` = worker not running.
- Stuck in `_processing/` = refine stalled.
- `_failed/` = failed (check the log, move back to `_clips/` to retry).
- `status.md` = last run time + queue counts at a glance.

---

## Repository layout

This repo is self-contained — **one clone gets everything**. Setup steps in [SETUP.md](./SETUP.md).

```
dev-hub-system/
├── README.md                 # this doc (concept · architecture)
├── SETUP.md                  # per-environment setup
├── chrome-extension/         # [capture] page → markdown → _clips/
│   ├── manifest.json         #   MV3, permissions: activeTab, scripting
│   ├── popup.html / popup.js #   UI: extract → preview (render + edit) → save
│   ├── extract.js            #   injected (Readability main-text extraction)
│   └── vendor/               #   Readability.js, turndown(+gfm), marked
├── claude-skill/obsidian-doc/ # [capture-conversational] Claude Code "organize" skill (edit 1 path on install)
└── vault-template/           # [knowledge vault] copy into your vault location
    ├── _meta/
    │   ├── standard.md       #   knowledge standard SSOT (LLM + human)
    │   └── pipeline/         #   [refine worker]
    │       ├── refine-prompt.md            # LLM refine instructions ({{CLIP}}/{{TODAY}})
    │       ├── refine-clips.sh             # worker (mac/Linux cross-platform)
    │       ├── com.example.devhub-clip-refiner.plist  # macOS launchd template
    │       ├── folder-action.applescript              # macOS+iCloud trigger template
    │       └── devhub-refiner.service/.path           # Linux systemd templates
    ├── _templates/           #   6 note-type templates
    └── 0-inbox/ 1-notes/ 2-moc/ 9-archive/ _clips/ _attachments/
```
> `_meta/pipeline/` lives inside the vault, so it **travels to the worker machine via the sync layer** (no separate deployment).
> `refine-clips.sh` takes its path from the `$DEVHUB` env var, so it **works from any vault location** (no hardcoding).

---

## Per-environment setup (quick)

### A. macOS + iCloud (the reference setup)
1. Create the folder skeleton + `_meta/standard.md` + `_meta/pipeline/*` in the vault.
2. Capture: load the Chrome extension (developer mode) → grant the `_clips/` folder once.
3. Worker machine (e.g. an always-on Mac): trigger `refine-clips.sh` via a **Folder Action** on `_clips/` (launchd+WatchPaths is unreliable on iCloud); run the script from a local path; enable automatic login.
4. Log in to Claude Code (so headless `claude -p` works).

### B. Linux worker + Syncthing (non-iCloud example)
1. Share `dev-hub/` between capture machine and Linux worker via Syncthing.
2. Worker: run `refine-clips.sh` via a `systemd .path` unit or cron polling (adjust `stat` flags for GNU).
3. Engine: `claude -p` (logged in) or an API-key script.

### C. Team (git + CI worker)
1. Vault as a git repo; everyone pushes clips.
2. CI (or a dedicated worker) pulls → `refine-clips.sh` → commits/pushes results.
3. Standard + prompt live in the repo, so everyone refines with the same convention.

> **Porting note**: `refine-clips.sh` uses macOS `stat -f`/`brctl`. On Linux it auto-falls back to `stat -c` and skips `brctl`. The polling variant needs no launchd/plist.

---

## Operational gotchas

- **One worker only** (prevents duplicate refinement).
- **Debounce**: wait a few seconds so a still-syncing file isn't read too early.
- **placeholder** (cloud optimization): a dataless stub still reports a logical size to `stat`, so `[ -s ]` won't catch it → **always `brctl download` first**, then check. Or turn optimization off.
- **iCloud field lessons (macOS)**:
  - launchd+WatchPaths **does not fire on iCloud folders** → use a **Folder Action (AppleScript)**.
  - Run the worker script from a **local path** (`~/.local/bin`) — running from the iCloud path under a folder-action context throws **EINTR**.
  - Keep **logs & lock local** (`~/.local/share/devhub/`); the iCloud log is a best-effort mirror.
- **Auth**: a headless LLM needs the worker machine logged in / an API key.
- **Cost**: one LLM call per clip. Prevent runaways (lock + debounce).
- **human-in-the-loop**: refinement stops at `0-inbox`; it never auto-promotes to `1-notes` (quality + dedup).

---

## What this system gives you

- Knowledge scattered across chats/bookmarks instead **accumulates into a consistently-structured wiki**.
- Consistent frontmatter → directly usable by **human search + LLM RAG**.
- Organizing labor is delegated to the LLM → removes the maintenance burden that kills manual wikis.
- Tool, sync, and LLM are all **swappable** → adoptable per team/environment.

## Extension ideas

- `log.md` (append-only activity log) and periodic **lint** (contradictions/orphans/staleness) — the rest of the Karpathy pattern.
- Semantic re-discovery: local embeddings (e.g. Smart Connections) for related-note suggestions.
- Auto-MOC suggestion: when a tag exceeds N notes, propose an index.
