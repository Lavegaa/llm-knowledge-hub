# SETUP

> [English](./SETUP.md) · **한국어**

전체 개념·아키텍처는 [README.md](./README.md) 참고. 여기는 **설치 절차**만.

## 0. 구성요소

```
dev-hub-system/
├── chrome-extension/   # 캡처: 페이지 → 마크다운 → _clips/ (File System Access)
├── vault-template/     # 지식 vault 골격 + 표준 + 정제 파이프라인
│   ├── _meta/standard.md            # 지식 표준 (SSOT)
│   ├── _meta/pipeline/              # 정제 워커
│   │   ├── refine-prompt.md         # LLM 정제 지시
│   │   ├── refine-clips.sh          # 워커(크로스플랫폼)
│   │   ├── com.example.devhub-clip-refiner.plist  # macOS launchd
│   │   ├── devhub-refiner.service/.path           # Linux systemd
│   ├── _templates/                  # 노트 타입 6종 템플릿
│   └── 0-inbox/ 1-notes/ 2-moc/ 9-archive/ _clips/ ...
├── README.md
└── SETUP.md
```

## 1. vault 만들기

`vault-template/`의 내용을 **본인의 vault 위치**에 복사한다. 그 경로를 `$DEVHUB`라 하자.

```bash
# 예: Obsidian vault 안에 dev-hub 폴더로
DEVHUB="/path/to/your/Obsidian/dev-hub"
cp -R vault-template/ "$DEVHUB"
```

Obsidian을 쓰면 그 vault를 열고, (선택) 코어 **Bases** 활성화 → `_meta`에 대시보드 추가 가능. Obsidian 없이 아무 마크다운 에디터로도 됨.

## 2. 동기화 선택 (워커 머신 ↔ 캡처 머신)

`$DEVHUB`가 두 머신에서 같은 폴더를 가리키게만 하면 된다. 택1:

- **단일 머신**: 동기화 불필요(캡처·워커가 같은 PC). 가장 단순.
- **Syncthing**(추천, 자가호스팅): 두 머신에 `$DEVHUB` 공유 폴더 설정.
- **Dropbox/Google Drive/iCloud**: 해당 폴더에 vault를 둠. 클라우드 "최적화/선택 동기화" 끄기(placeholder 방지).
- **git**: vault를 repo로. 캡처는 push, 워커는 pull→정제→commit/push(자동화 필요).

## 3. 캡처 — 크롬 익스텐션

1. `chrome://extensions` → 개발자 모드 ON → **압축해제된 확장 로드** → `chrome-extension/` 선택
2. 팝업 → **📁 _clips 폴더 설정** → `$DEVHUB/_clips` 선택 + 권한 허용 (최초 1회)
3. 페이지에서 팝업 → **추출/미리보기** → 확인 → **저장** → `_clips/`에 raw 저장

> 대안: Obsidian Web Clipper(앱 핸드오프)로 `_clips/`에 저장하거나, LLM에게 "정리해줘"로 직접 작성.

## 3b. 캡처 — "정리해줘" 스킬 (Claude Code, 선택)

대화에서 나온 지식을 "정리해줘" 한마디로 표준 노트화하는 인터랙티브 경로.

1. `claude-skill/obsidian-doc/SKILL.md`를 열어 **`VAULT_DEVHUB`를 본인 dev-hub 절대경로로 1줄 수정**.
2. Claude Code 스킬 위치에 복사:
   - 전역: `cp -R claude-skill/obsidian-doc ~/.claude/skills/`
   - 또는 프로젝트: `<repo>/.claude/skills/obsidian-doc/`
3. Claude Code에서 질문→답변 후 **"정리해줘"** → 스킬이 분류·링크·요약해 `0-inbox/`에 저장.

> 헤드리스 refiner(`refine-prompt.md`)와 **같은 표준**을 따른다. 규약 변경 시 `standard.md` 기준으로 둘 다 맞춘다.
> Claude Code가 아닌 에이전트면 `SKILL.md`의 "저장 프로토콜"을 시스템 프롬프트로 차용하면 된다.

## 4. 정제 워커 설치 (한 머신에서만!)

전제: 워커 머신에 **헤드리스 LLM**이 실행돼야 함. Claude Code면 로그인(`claude` 1회 실행) 또는 API 키.

```bash
export DEVHUB="/path/to/your/dev-hub"
chmod +x "$DEVHUB/_meta/pipeline/refine-clips.sh"
# 동작 검증(수동):
DEVHUB="$DEVHUB" bash "$DEVHUB/_meta/pipeline/refine-clips.sh"
tail -n 20 "$DEVHUB/_meta/pipeline/refine.log"
```

### macOS + iCloud → Folder Action (AppleScript) ★권장★
> ⚠️ **launchd + WatchPaths는 iCloud Drive 폴더에서 안정적으로 fire되지 않는다**(실측). iCloud면 폴더 액션을 쓴다.

```bash
# 1) 워커 스크립트를 LOCAL 경로로 복사 (iCloud에서 직접 실행하면 folder-action 컨텍스트에서 EINTR)
mkdir -p ~/.local/bin ~/.local/share/devhub
cp "$DEVHUB/_meta/pipeline/refine-clips.sh" ~/.local/bin/devhub-refine-clips.sh
chmod +x ~/.local/bin/devhub-refine-clips.sh
# (스크립트는 DEVHUB를 env/기본값으로 읽는다. 기본이 ~/dev-hub가 아니면 아래 export를
#  AppleScript의 do shell script에 'DEVHUB=... ' 로 함께 넣거나 스크립트 상단 기본값을 수정)

# 2) folder-action.applescript 의 __HOME__/__SCRIPT__ 치환
sed -e "s|__HOME__|$HOME|g" -e "s|__SCRIPT__|$HOME/.local/bin/devhub-refine-clips.sh|g" \
    "$DEVHUB/_meta/pipeline/folder-action.applescript" > /tmp/devhub-folder-action.applescript
cat /tmp/devhub-folder-action.applescript   # 내용 확인 후 사용
```
3) **폴더 액션 연결**: Finder에서 `dev-hub/_clips` 우클릭 → *서비스/빠른 동작 → 폴더 액션 설정*, 또는 **Automator → "폴더 액션"** 새로 만들기 → 대상 폴더 `_clips` → *AppleScript 실행*에 위 내용 붙여넣기 → 저장.
4) 검증: `_clips/`에 `.md` 하나 떨군 뒤 `~/.local/share/devhub/refine.log` 와 `folder-action.log` 확인.

> 로그/락은 로컬(`~/.local/share/devhub/`)에 쓰고 iCloud 로그는 best-effort 미러(EINTR 회피). 헤드리스 Mac이면 자동 로그인 권장.

<details><summary>참고: launchd 템플릿(비-iCloud 동기화에서만 권장)</summary>

iCloud가 아닌 로컬/네트워크 폴더면 launchd WatchPaths도 가능:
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
# .service의 Environment=DEVHUB=%h/dev-hub 를 실제 경로로 수정
systemctl --user daemon-reload
systemctl --user enable --now devhub-refiner.path
loginctl enable-linger "$USER"   # 헤드리스: 로그인 없이도 실행
```

### 아무 OS (cron 폴링 — 가장 견고)
```cron
* * * * * DEVHUB=/path/to/dev-hub /usr/bin/env bash /path/to/dev-hub/_meta/pipeline/refine-clips.sh >/dev/null 2>&1
```
(이벤트 트리거가 안 잡히는 환경/동기화 지연에 강함. 락·디바운스가 중복을 막아줌.)

## 5. 검토

워커가 `_clips/` → `0-inbox/`로 정제하면, Obsidian/에디터에서 `0-inbox/`를 읽고:
- 유용 → `1-notes/`로 이동 + `status: living|stable`
- 별로 → 삭제
- 보관 → `9-archive/` + `status: archived`

## 상태 확인

`$DEVHUB/_meta/pipeline/status.md` 를 열면 마지막 실행 시각·큐 카운트가 보인다.

## 플랫폼 메모

- `refine-clips.sh`는 mac/Linux 모두 동작(`stat` 자동 감지, `brctl`은 mac에서만 작동, 없으면 무시).
- Windows는 WSL에서 위 Linux 절차 권장.
- 워커는 **반드시 한 곳에서만** — 두 곳이면 같은 클립을 중복 정제.
