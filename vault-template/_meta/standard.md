---
title: Dev Hub Standard
type: reference
status: stable
created: 2026-06-24
updated: 2026-06-25
tags: [meta, dev-hub]
summary: Folder / frontmatter / note-type / capture conventions and plugin setup for the dev-hub knowledge hub
related: []
---

# Dev Hub Standard

This folder (`dev-hub/`) is a dev/technical knowledge hub. One human-first, LLM-friendly standard.
(한국어: [standard-ko.md](./standard-ko.md))

## Folders
- `0-inbox/` — capture landing zone. The "classified but unreviewed" queue.
- `1-notes/` — reviewed & promoted permanent notes. One level of topic subfolders allowed (created after the fact; name matches the corresponding MOC).
- `2-moc/` — topic index (Map of Content).
- `9-archive/` — things you no longer look at.
- `_templates/` `_attachments/` `_meta/` — tooling/meta.

## Frontmatter (all notes)
`title, type, status, created, updated, tags, summary, related` (+ optional `source`, `aliases`).
- `type`: reference | concept | howto | log | decision | moc
- `status`: inbox | living | stable | archived
- `tags`: lowercase kebab, reuse existing first
- `summary`: **required** one line (human scan + LLM context)
- These fields are all of them. Do not add more (YAGNI).

## Note types
| type | use | atomicity | filename |
|---|---|---|---|
| reference | external knowledge digest (library/paper/tool) | loose | topic name |
| concept | a concept in your own words | 1 note = 1 concept | topic name |
| howto | procedure/recipe | loose | topic name |
| log | work/debug record | loose | `YYYY-MM-DD-` |
| decision | tech decision (ADR-lite) | 1 decision | `YYYY-MM-DD-` |
| moc | topic index | - | topic name |

## Lifecycle
capture (`0-inbox`, `status: inbox`) → human review (read) → promote (`1-notes`, `status: living|stable`) → when stale → `9-archive`.

## "Organize into Obsidian" protocol (LLM)
1. auto-detect `type`
2. search `1-notes/` & `2-moc/` → link existing notes via `related` / if same topic exists, append·update it
3. complete the frontmatter (`status: inbox`)
4. reuse existing tags
5. save into `0-inbox/`
6. report the saved path + linked/updated notes
7. when a topic exceeds ~5–6 notes, propose a MOC

## Tags / links
- **tags** = broad topic domains (`tts`, `web3`, `react`, `llm`). For filtering·RAG.
- **links / `related`** = specific directly-connected notes. For navigation·graph.
- **MOC** = when a tag grows, promote to `2-moc/<topic>.md`. Structure grows bottom-up.

## Plugin setup (manual, in the Obsidian GUI)
- **Bases** (core): Settings → Core plugins → enable Bases. Queries/dashboards (`_meta/*.base`).
- **Templater** (community): Template folder = `dev-hub/_templates`. Auto date·title.
- **QuickAdd** (community): "Capture to inbox" macro → apply template into `dev-hub/0-inbox`.
- **Tag Wrangler** (community): rename/merge tags (clean up `web3` vs `web-3`).
- (optional) **Linter**: refresh `updated` / enforce fields — but watch the `updated` owner conflict with Templater (only one).
- **LLM / re-discovery — Smart Connections first**: local·free·no API key. A "related notes" side panel + semantic search that complements `related`/MOC. Directly serves the re-discovery goal and avoids the OAuth ban issue.
  - When you need in-vault **conversational RAG**, switch Smart Connections off and use **Copilot** instead. With Copilot, use a Claude **API key** (no subscription OAuth — Jan-2026 third-party OAuth restriction, ban risk).
  - "Chatting with the vault" is usually done via Claude Code/chat anyway, so in-vault chat (Copilot) isn't required.

### Conflict-avoidance rules
1. No two query engines (Bases only; reach for Dataview only when you hit a TASK/inline-field wall).
2. One `updated` owner (Templater or Linter).
3. One field-prompt owner (QuickAdd or Templater).
4. One RAG index owner (Copilot or Smart Connections).
5. Kanban overlaps the `status`+Bases workflow → don't use it as a status tracker.

## QoL picks (high-value)
Omnisearch (full-text search) · Commander · Advanced Tables · Style Settings · Recent Files.

## Dashboards
- `_meta/inbox-queue.base` — `status: inbox` review queue.
- `_meta/needs-attention.base` — notes missing `summary`/`type`/`tags`.
