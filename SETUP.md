# SETUP

> **English** · [한국어](./SETUP-ko.md)

For the concept/architecture, see [README.md](./README.md). This is **install steps** only.

## 0. Components

```
dev-hub-system/
├── chrome-extension/   # capture: page → markdown → _clips/ (File System Access)
├── vault-template/     # knowledge vault skeleton + standard + refine pipeline
│   ├── _meta/standard.md            # knowledge standard (SSOT)
│   ├── _meta/pipeline/              # refine worker
│   │   ├── refine-prompt.md         # LLM refine instructions
│   │   ├── refine-clips.sh          # worker (cross-platform)
│   │   ├── com.example.devhub-clip-refiner.plist  # macOS launchd
│   │   ├── folder-action.applescript              # macOS+iCloud trigger
│   │   ├── devhub-refiner.service/.path           # Linux systemd
│   ├── _templates/                  # 6 note-type templates
│   └── 0-inbox/ 1-notes/ 2-moc/ 9-archive/ _clips/ ...
├── claude-skill/obsidian-doc/       # Claude Code "organize" skill
├── README.md
└── SETUP.md
```

## 1. Create the vault

Copy the contents of `vault-template/` to **your vault location**. Call that path `$DEVHUB`.

```bash
# e.g. as a dev-hub folder inside an Obsidian vault
DEVHUB="/path/to/your/Obsidian/dev-hub"
cp -R vault-template/ "$DEVHUB"
```

With Obsidian, open that vault and (optionally) enable the core **Bases** plugin to add dashboards in `_meta`. Works without Obsidian in any markdown editor too.

## 2. Choose a sync method (worker machine ↔ capture machine)

You only need `$DEVHUB` to point at the same folder on both machines. Pick one:

- **Single machine**: no sync needed (capture + worker on one PC). Simplest.
- **Syncthing** (recommended, self-hosted): share the `$DEVHUB` folder on both machines.
- **Dropbox/Google Drive/iCloud**: put the vault in that folder. Turn off cloud "optimize/selective sync" (avoids placeholders).
- **git**: vault as a repo. Capture pushes; worker pulls → refines → commits/pushes (needs automation).

## 3. Capture — Chrome extension

1. `chrome://extensions` → enable Developer mode → **Load unpacked** → select `chrome-extension/`
2. Popup → **📁 Set _clips folder** → select `$DEVHUB/_clips` + grant permission (once)
3. On a page → popup → **Extract/Preview** → review → **Save** → raw saved to `_clips/`

> Alternative: use Obsidian Web Clipper (app handoff) to save into `_clips/`, or ask an LLM to "organize this" directly.

## 3b. Capture — "organize" skill (Claude Code, optional)

The interactive path: turn conversation knowledge into a standard note with one phrase.

1. Open `claude-skill/obsidian-doc/SKILL.md` and **edit `VAULT_DEVHUB` to your dev-hub absolute path** (one line).
2. Copy into the Claude Code skills location:
   - global: `cp -R claude-skill/obsidian-doc ~/.claude/skills/`
   - or project: `<repo>/.claude/skills/obsidian-doc/`
3. In Claude Code, after a Q&A, say **"organize this into Obsidian"** → the skill classifies/links/summarizes into `0-inbox/`.

> Follows the **same standard** as the headless refiner (`refine-prompt.md`). On a non-Claude-Code agent, reuse the skill's "save protocol" as a system prompt.

## 4. Install the refine worker (on ONE machine only!)

Prereq: the worker machine must be able to run a **headless LLM**. For Claude Code, log in (`claude` once) or use an API key.

```bash
export DEVHUB="/path/to/your/dev-hub"
chmod +x "$DEVHUB/_meta/pipeline/refine-clips.sh"
# verify manually:
DEVHUB="$DEVHUB" bash "$DEVHUB/_meta/pipeline/refine-clips.sh"
tail -n 20 "$DEVHUB/_meta/pipeline/refine.log"
```

### macOS + iCloud → Folder Action (AppleScript) ★recommended★
> ⚠️ **launchd + WatchPaths does not reliably fire on iCloud Drive folders** (verified). On iCloud, use a Folder Action.

```bash
# 1) Copy the worker to a LOCAL path (running from iCloud under a folder-action context EINTRs)
mkdir -p ~/.local/bin ~/.local/share/devhub
cp "$DEVHUB/_meta/pipeline/refine-clips.sh" ~/.local/bin/devhub-refine-clips.sh
chmod +x ~/.local/bin/devhub-refine-clips.sh
# (the script reads DEVHUB from env/default. If your default isn't ~/dev-hub, either add
#  'DEVHUB=... ' to the AppleScript's do shell script, or edit the default at the top of the script)

# 2) Substitute __HOME__/__SCRIPT__ in folder-action.applescript
sed -e "s|__HOME__|$HOME|g" -e "s|__SCRIPT__|$HOME/.local/bin/devhub-refine-clips.sh|g" \
    "$DEVHUB/_meta/pipeline/folder-action.applescript" > /tmp/devhub-folder-action.applescript
cat /tmp/devhub-folder-action.applescript   # review before using
```
3. **Attach the Folder Action**: in Finder, right-click `dev-hub/_clips` → *Quick Actions/Services → Folder Actions Setup*, or use **Automator → new "Folder Action"** → target folder `_clips` → *Run AppleScript* with the body above → save.
4. Verify: drop a `.md` into `_clips/`, then check `~/.local/share/devhub/refine.log` and `folder-action.log`.

> Logs/lock are written locally (`~/.local/share/devhub/`); the iCloud log is a best-effort mirror (avoids EINTR). Enable automatic login on a headless Mac.

<details><summary>Reference: launchd template (only for non-iCloud sync)</summary>

For local/network folders (not iCloud), launchd WatchPaths also works:
```bash
sed -e "s|__DEVHUB__|$DEVHUB|g" -e "s|__CLAUDE_BIN__|$(which claude)|g" \
    "$DEVHUB/_meta/pipeline/com.example.devhub-clip-refiner.plist" \
    > ~/Library/LaunchAgents/com.example.devhub-clip-refiner.plist
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.devhub-clip-refiner.plist
```
</details>

### Linux (systemd user)
```bash
mkdir -p ~/.config/systemd/user
cp "$DEVHUB"/_meta/pipeline/devhub-refiner.{service,path} ~/.config/systemd/user/
# edit Environment=DEVHUB=%h/dev-hub in the .service to your real path
systemctl --user daemon-reload
systemctl --user enable --now devhub-refiner.path
loginctl enable-linger "$USER"   # headless: run without an active login
```

### Any OS (cron polling — most robust)
```cron
* * * * * DEVHUB=/path/to/dev-hub /usr/bin/env bash /path/to/dev-hub/_meta/pipeline/refine-clips.sh >/dev/null 2>&1
```
(Resilient to environments where event triggers don't fire / sync is delayed. The lock + debounce prevent duplicates.)

## 5. Review

Once the worker refines `_clips/` → `0-inbox/`, read `0-inbox/` in Obsidian/your editor:
- useful → move to `1-notes/` + `status: living|stable`
- not useful → delete
- keep for later → `9-archive/` + `status: archived`

## Status

Open `$DEVHUB/_meta/pipeline/status.md` to see last run time + queue counts.

## Platform notes

- `refine-clips.sh` runs on both mac/Linux (`stat` auto-detected; `brctl` only works on mac, skipped otherwise).
- On Windows, run the Linux steps under WSL.
- The worker must run in **exactly one place** — two locations refine the same clip twice.
