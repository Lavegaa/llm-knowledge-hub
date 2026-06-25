#!/usr/bin/env bash
# refine-clips.sh — cross-platform (macOS / Linux) clip refiner worker.
# Reads raw clips from $DEVHUB/_clips and refines them into $DEVHUB/0-inbox via a headless LLM.
#
# Lifecycle:  _clips/ (pending) -> _clips/_processing/ -> _clips/_done/ | _clips/_failed/
#
# CONFIG (choose one):
#   export DEVHUB=/path/to/your/dev-hub   # path to the vault's dev-hub folder
#   export CLAUDE_BIN=$(command -v claude) # optional; auto-detected otherwise
# Run via launchd/systemd/cron/polling. See SETUP.md.
set -uo pipefail

# --- config ---
DEVHUB="${DEVHUB:-$HOME/dev-hub}"
CLAUDE="${CLAUDE_BIN:-$(command -v claude || echo claude)}"

CLIPS="$DEVHUB/_clips"
PROCESSING="$CLIPS/_processing"
DONE="$CLIPS/_done"
FAILED="$CLIPS/_failed"
PROMPT_TPL="$DEVHUB/_meta/pipeline/refine-prompt.md"
LOG="$DEVHUB/_meta/pipeline/refine.log"
STATUS="$DEVHUB/_meta/pipeline/status.md"
LOCK="$CLIPS/.refine.lock"

mkdir -p "$PROCESSING" "$DONE" "$FAILED"
log(){ echo "[$(date '+%F %T')] $*" >> "$LOG"; }
count_md(){ find "$1" -maxdepth 1 -name '*.md' 2>/dev/null | wc -l | tr -d ' '; }

# cross-platform mtime (BSD/mac: stat -f %m ; GNU/Linux: stat -c %Y)
file_mtime(){ stat -f %m "$1" 2>/dev/null || stat -c %Y "$1" 2>/dev/null || echo 0; }
# materialize cloud placeholder if applicable (macOS iCloud only; no-op elsewhere)
materialize(){ command -v brctl >/dev/null 2>&1 && brctl download "$1" 2>/dev/null || true; }

write_status(){
  local state="$1"
  cat > "$STATUS" <<EOF
---
title: 클립 파이프라인 상태
type: reference
status: stable
tags: [meta, dev-hub]
summary: 클립 정제 watcher의 실행 상태·큐 카운트 (watcher 실행 시마다 자동 갱신)
---

# 클립 파이프라인 상태

- **상태**: ${state}
- **마지막 실행**: $(date '+%F %T')
- **⏳ 대기(\`_clips/\`)**: $(count_md "$CLIPS") 개
- **⚙️ 처리 중(\`_processing/\`)**: $(count_md "$PROCESSING") 개
- **✅ 완료(\`_done/\`)**: $(count_md "$DONE") 개
- **❌ 실패(\`_failed/\`)**: $(count_md "$FAILED") 개

## 상태 읽는 법
- \`_clips/\` 최상위에 계속 쌓임 → 워커가 안 돎.
- \`_processing/\`에 오래 남음 → 정제 멈춤(refine.log 확인).
- \`_failed/\`에 있음 → 실패. 고친 뒤 \`_clips/\`로 옮기면 재시도.
- 결과물은 \`0-inbox/\`에 생성.

## 최근 로그
\`\`\`
$(tail -n 10 "$LOG" 2>/dev/null)
\`\`\`
EOF
}

# single-instance lock (mkdir is atomic); path/watch triggers can fire repeatedly
if ! mkdir "$LOCK" 2>/dev/null; then log "another instance running; exit"; exit 0; fi
trap 'rmdir "$LOCK" 2>/dev/null' EXIT

[ -f "$PROMPT_TPL" ] || { log "prompt template missing: $PROMPT_TPL"; exit 1; }
command -v "$CLAUDE" >/dev/null 2>&1 || { log "LLM CLI not found: $CLAUDE"; write_status "오류: LLM CLI 미발견"; exit 1; }

today="$(date +%F)"
processed=0

for clip in "$CLIPS"/*.md; do
  [ -e "$clip" ] || continue              # guard against literal glob when empty
  base="$(basename "$clip")"
  [ "$base" = ".gitkeep" ] && continue

  # debounce: skip files modified in the last 8s (still being written / syncing)
  now=$(date +%s); mt=$(file_mtime "$clip")
  if [ $(( now - mt )) -lt 8 ]; then log "skip (too fresh): $base"; continue; fi

  # ensure materialized (cloud placeholder)
  if [ ! -s "$clip" ]; then
    materialize "$clip"; sleep 2
    [ ! -s "$clip" ] && { log "empty/placeholder, skip: $base"; continue; }
  fi

  mv "$clip" "$PROCESSING/$base" 2>/dev/null || true
  log "refining: $base"; write_status "처리 중: $base"
  prompt="$(sed -e "s|{{CLIP}}|_clips/_processing/$base|g" -e "s|{{TODAY}}|$today|g" "$PROMPT_TPL")"

  if ( cd "$DEVHUB" && "$CLAUDE" -p "$prompt" \
        --permission-mode acceptEdits \
        --allowedTools "Read Write Edit Grep Glob" < /dev/null ) >> "$LOG" 2>&1; then
    mv "$PROCESSING/$base" "$DONE/$base" 2>/dev/null || true
    log "DONE: $base -> _done/"; processed=$((processed+1))
  else
    mv "$PROCESSING/$base" "$FAILED/$base" 2>/dev/null || true
    log "FAILED (LLM exit != 0): $base -> _failed/"
  fi
done

log "run complete; processed=$processed"
write_status "대기 중 (idle)"
