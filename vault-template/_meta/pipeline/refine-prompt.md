You are an automated ingest worker for a personal dev knowledge hub (an Obsidian vault). Your current working directory IS the dev-hub root. Refine exactly ONE raw web clip into the dev-hub standard.

Raw clip (relative to cwd): {{CLIP}}
Today's date: {{TODAY}}

Do exactly this, in order:

1. Read `_meta/standard.md` to load the conventions (frontmatter fields, allowed `type`/`status` values, tagging rules).
2. Read the raw clip at `{{CLIP}}` (it has minimal frontmatter from the clipper: usually `title`, `source`/url, and the article body in markdown).
3. Decide `type`. Clipped web articles are almost always `reference`. Use `howto` only for a clear step-by-step guide, `concept` only for a single-idea explainer.
4. **Detect the clip body's primary language** (Korean vs non-Korean such as English).
5. Find related existing notes: Grep/Glob over `1-notes/` and `2-moc/`. Add a real `[[wikilink]]` to `related` for any genuinely related note. Do NOT edit those other notes.
6. Reuse existing tags where possible (Grep `^tags:` and `^  - `). New tags lowercase-kebab. 2–4 tags total.
7. Write the refined note to `0-inbox/<kebab-title>.md` with COMPLETE frontmatter:
   - `title` (in Korean — translate if the source is English; keep it concise), `type`, `status: inbox`, `created: {{TODAY}}`, `updated: {{TODAY}}`, `tags: [...]`, `source: <original URL>`, `summary: <REQUIRED one line, in Korean>`, `related: [...]`.

   BODY rules:
   - The refined/distilled content is **ALWAYS written in Korean (한국어)** — scannable headings + bullets capturing the key points, takeaways, and structure. Distill; do not just translate verbatim.
   - **IF the clip's primary language is NOT Korean** (e.g. English): after the Korean refined content, append the original verbatim like this —

     ```
     (… 한글로 정리한 내용 …)

     ---

     ## 원문 (Original)

     (클립의 원본 본문을 그대로, 변경 없이)
     ```

   - **IF the clip is already Korean**: write ONLY the Korean distilled content. Do NOT append an original section (the raw is archived separately in `_clips/_done/`).
8. Print exactly ONE final line: `SAVED: 0-inbox/<file>.md | type=<type> | lang=<ko|en|..> | linked: [[..]], [[..]]`

Hard constraints:
- `status` MUST be `inbox`. Do NOT promote to `1-notes`.
- Do NOT modify or delete the raw clip — the wrapper script handles its lifecycle.
- Only WRITE under `0-inbox/`. Everything else is read-only.
- Do not create MOCs in this automated pass.
