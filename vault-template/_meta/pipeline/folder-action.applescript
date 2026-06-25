-- Folder Action trigger for macOS + iCloud.
--
-- WHY: launchd + WatchPaths does NOT reliably fire on iCloud Drive folders.
-- A Folder Action attached to _clips/ fires when items are added and works on iCloud.
--
-- IMPORTANT: point this at a LOCAL copy of refine-clips.sh (e.g. ~/.local/bin/), not the
-- iCloud vault copy — running the script from iCloud under a folder-action context can EINTR.
--
-- INSTALL (see SETUP.md):
--   1) cp "$DEVHUB/_meta/pipeline/refine-clips.sh" ~/.local/bin/devhub-refine-clips.sh
--      chmod +x ~/.local/bin/devhub-refine-clips.sh
--   2) Replace __HOME__ (your home, e.g. /Users/yourname) and __SCRIPT__ below.
--   3) Save this as a Folder Action script and attach it to .../dev-hub/_clips
--      (Finder → right-click _clips → Services/Quick Actions → Folder Actions Setup,
--       or use Automator "Folder Action" → Run AppleScript with this body).
--
-- The worker reads DEVHUB from the env or its own default; HOME is set so ~ resolves.

on adding folder items to theFolder after receiving addedItems
	do shell script "HOME=__HOME__ /bin/bash __SCRIPT__ >> __HOME__/.local/share/devhub/folder-action.log 2>&1 &"
end adding folder items to
