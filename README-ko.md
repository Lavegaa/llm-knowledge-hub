# LLM이 유지하는 지식 허브 (Dev Knowledge Hub)

> [English](./README.md) · **한국어**

> 웹에서 무언가를 클립하거나 LLM에게 질문하면, **LLM이 자동으로 정리·분류·연결해서** 마크다운 위키에 쌓아주는 개인/팀 지식 시스템.
> 사람은 **수집·검토**만, 정리는 **LLM**이 한다.

이 문서 하나로 구조를 이해하고, **iCloud가 아닌 환경(Dropbox·Syncthing·git·단일 머신 등)에서도** 그대로 재현할 수 있게 정리했다.

---

## TL;DR

- **지식 표준**: Obsidian(또는 아무 마크다운) vault. 폴더는 생애주기만(`0-inbox → 1-notes → 2-moc → 9-archive`), 분류는 폴더가 아니라 **frontmatter**(`type`/`status`/`tags`)가 담당.
- **캡처**: 크롬 익스텐션(페이지→마크다운) 또는 "LLM에게 정리 요청"으로 raw 클립을 `_clips/`에 떨군다.
- **정제**: 폴더 watcher가 새 클립을 감지 → **헤드리스 LLM**(`claude -p`)이 표준대로 요약·번역·태깅·링크해서 `0-inbox/`에 저장.
- **검토**: 사람이 `0-inbox/`를 읽고 좋으면 `1-notes/`로 승격, 아니면 archive/삭제.
- **동기화는 교체 가능한 레이어** — iCloud는 한 가지 선택지일 뿐.

영감: Andrej Karpathy의 ["LLM Wiki"](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) — RAG처럼 매번 재검색하는 대신, LLM이 **영속적 위키를 점진적으로 컴파일**해 지식이 복리로 쌓이게 한다.

---

## 아키텍처 (4개 레이어)

```
┌──────────────┐   ┌───────────────┐   ┌──────────────────┐   ┌────────────┐
│ 1. 캡처      │ → │ 2. 동기화      │ → │ 3. 정제 워커      │ → │ 4. 검토    │
│ (capture)    │   │ (sync)        │   │ (refine worker)  │   │ (review)   │
├──────────────┤   ├───────────────┤   ├──────────────────┤   ├────────────┤
│ 크롬 익스텐션 │   │ ★교체 가능★    │   │ folder watcher   │   │ 사람이     │
│ /"정리해줘"   │   │ iCloud/Dropbox│   │  + headless LLM  │   │ 0-inbox →  │
│ /수동 작성    │   │ /Syncthing/git│   │  (claude -p)     │   │ 1-notes /  │
│              │   │ /단일 머신     │   │                  │   │ archive    │
│ → _clips/    │   │ vault 폴더 전파│   │ _clips→0-inbox   │   │            │
└──────────────┘   └───────────────┘   └──────────────────┘   └────────────┘
        共有 디렉터리(vault) 하나를 모두가 바라본다. 레이어는 파일로만 통신.
```

핵심 설계 원칙: **각 레이어는 "공유 폴더 + 마크다운 파일"로만 통신**한다. 그래서 어느 레이어든 독립적으로 교체 가능하다.
- 캡처 도구를 바꿔도(익스텐션→다른 클리퍼) `_clips/`에만 떨구면 됨.
- 동기화를 바꿔도(iCloud→Syncthing) 나머지는 그대로.
- LLM 엔진을 바꿔도(`claude -p`→API) watcher 계약만 맞추면 됨.

---

## 레이어 1 — 지식 표준 (vault convention)

도구가 아니라 **규약**이다. Obsidian 없이도, 어떤 마크다운 에디터로도 성립한다.

### 폴더 (생애주기만)
```
dev-hub/
├── 0-inbox/      # 정제됐지만 사람이 아직 검토 안 한 대기열
├── 1-notes/      # 검토·승격된 영구 노트 (주제별 1단계 하위폴더 허용)
├── 2-moc/        # Map of Content = 주제 목차/허브 노트
├── 9-archive/    # 졸업/보관 (쓰레기통 아님)
├── _templates/   # 노트 타입별 템플릿
├── _attachments/ # 이미지 등
├── _clips/       # 캡처 raw 착륙 지점 (+ _processing/_done/_failed)
└── _meta/        # standard.md(표준 SSOT), 파이프라인 스크립트, status.md
```
> **왜 폴더로 분류 안 하나**: "이 노트를 어느 폴더에?"가 가장 큰 마찰. 폴더는 생애주기만 표현하고, 주제 분류는 `tags`/MOC가 맡아 마찰을 없앤다.

### Frontmatter 스키마 (전 노트 공통)
```yaml
---
title:                       # 사람이 읽는 제목
type: reference              # reference|concept|howto|log|decision|moc
status: inbox                # inbox|living|stable|archived
created: 2026-06-25
updated: 2026-06-25
tags: [web3, testing]        # 소문자 kebab, 기존 재사용 우선
source: https://...          # 출처(있으면)
summary: 한 줄 요약           # 필수 — 사람 스캔 + LLM 컨텍스트
related: ["[[다른노트]]"]      # 직접 연결 노트
---
```
- 분류 = `type`+`status`+`tags` 3축. 폴더 대신 이걸로 쿼리/필터.
- `summary` **필수**: 사람의 빠른 스캔과 LLM/RAG 주입을 동시에 만족(기계가 읽는 일관 메타데이터).

### 노트 타입 6종
| type | 용도 | 원자성 |
|---|---|---|
| `reference` | 외부 지식 정리(라이브러리/논문/기사) | 느슨 |
| `concept` | 내 말로 이해한 개념 | 1노트 1개념 |
| `howto` | 절차/레시피 | 느슨 |
| `log` | 작업·디버깅 기록(날짜 프리픽스) | 느슨 |
| `decision` | 기술 결정(ADR-lite, 날짜 프리픽스) | 1결정 |
| `moc` | 주제 목차 | - |

### 생애주기
```
캡처(_clips) → [LLM 정제] → 0-inbox(status:inbox)
            → [사람 검토] → 1-notes(living|stable) → 낡으면 9-archive
```

---

## 레이어 2 — 캡처 (→ `_clips/`)

raw 마크다운을 `_clips/`에 떨구기만 하면 되는, 무엇이든 OK인 레이어.

| 방법 | 설명 | 비고 |
|---|---|---|
| **크롬 익스텐션** | 현재 페이지 → Readability(본문) + Turndown(MD) → `_clips/`에 저장. 미리보기/편집 지원 | 이 저장소의 `obsidian-dev-hub-clipper/` |
| **"LLM에게 정리해줘"** | 대화 내용을 LLM이 표준대로 노트로 작성 | Claude Code 스킬 등 |
| **수동 작성** | 그냥 `.md`를 `_clips/`에 둠 | |

### 익스텐션이 파일을 vault에 쓰는 3가지 방법 (중요)
브라우저는 임의 경로에 못 쓴다. 셋 중 택1:
1. **File System Access API** — 최초 1회 폴더 권한 허용 → 익스텐션이 직접 쓰기. 앱·플러그인 불필요. (데스크톱 Chrome 한정)
2. **앱 핸드오프** (`obsidian://`) — Obsidian 데스크톱 앱이 대신 씀. 앱 필요, 긴 글은 Advanced URI 플러그인 권장.
3. **Native Messaging / 로컬 데몬** — 네이티브 헬퍼가 씀.

> 이 프로젝트의 익스텐션은 **File System Access API** 사용(자기완결적). Obsidian Web Clipper를 그냥 써도 됨(앱 핸드오프 방식).

---

## 레이어 3 — 동기화 (★ 교체 가능 ★ — 비-iCloud 핵심)

**watcher가 도는 머신**과 **캡처하는 머신**이 같은 `dev-hub/` 폴더를 보게만 하면 된다. 메커니즘은 자유.

| 방식 | 적합 | 주의 |
|---|---|---|
| **iCloud Drive** | mac 생태계 | "저장 공간 최적화" 끄기(placeholder 방지), 동기화 지연 |
| **Dropbox / Google Drive** | 크로스 플랫폼 | 선택적 동기화 off, `.tmp` 충돌 파일 무시 |
| **Syncthing** | 자가호스팅·프라이버시 | P2P, 클라우드 불필요. **추천 대안** |
| **git 저장소** | 팀 공유·이력 | 캡처/정제가 commit·pull/push 해야 함(자동화 필요). 충돌 관리 |
| **단일 머신** | 가장 단순 | 동기화 자체가 없음. 캡처·watcher가 같은 컴퓨터 → 즉시 동작 |
| **NFS/SMB 공유** | 팀 공용 서버 | watcher가 마운트 경로를 봄 |

**팀 공유 시나리오 예**: 공용 git 저장소 또는 Syncthing 폴더를 vault로 삼고, **한 대의 워커 머신**(또는 CI)이 watcher를 돌려 정제. 각자는 클립만 push/sync.

> ⚠️ **워커(watcher)는 한 곳에서만** 돌려라. 두 머신이 같은 `_clips/`를 동시에 watch하면 중복 정제된다(락이 머신별이라 조율 안 됨).

---

## 레이어 4 — 정제 워커 (watcher + headless LLM)

새 클립을 감지해 LLM으로 정제하는 심장부. **두 부품**으로 구성:

### (a) 폴더 watcher — OS별 선택
| OS | 방법 |
|---|---|
| **macOS + iCloud** | **Folder Action(AppleScript)** ★ — launchd+WatchPaths는 iCloud에서 안정적으로 안 fire됨(실측). 워커는 로컬 경로(`~/.local/bin`)에서 실행 |
| **macOS (비-iCloud)** | `launchd` + `WatchPaths`(GUI 세션 필요) 또는 `cron`/폴링 |
| **Linux** | `systemd .path` 유닛, 또는 `inotifywait`(inotify-tools), 또는 cron 폴링 |
| **Windows** | Task Scheduler + 폴링, 또는 `ReadDirectoryChangesW` 기반 스크립트 |
| **아무 OS** | **N초 폴링 루프**(가장 이식성 높음 — 이벤트 안 잡혀도 동작) |

> 이벤트 기반(WatchPaths/inotify)이 빠르지만, **폴링이 가장 견고**하다(동기화 지연·헤드리스 환경에 강함). 헤드리스 서버면 폴링 권장.

### (b) 정제 엔진 — headless LLM
| 엔진 | 설명 |
|---|---|
| **`claude -p`** (Claude Code 헤드리스) | 파일 읽기·검색·쓰기 도구를 그대로 활용. 스킬/표준 참조 쉬움. **추천** |
| **Anthropic/OpenAI API 스크립트** | 가볍지만 파일검색·쓰기 로직을 직접 구현해야 함 |
| 기타 LLM CLI | 계약(아래)만 맞추면 무엇이든 |

### 워커 계약 (refine 스크립트가 하는 일)
1. `_clips/`의 새 `.md`를 집어 `_processing/`로 이동(처리 중 가시화).
2. LLM에 **정제 프롬프트**를 준다 → LLM이:
   - `_meta/standard.md`(표준) 읽고
   - `type` 판별, vault 검색해 `related` 링크, 기존 태그 재사용
   - **비한국어면 한글로 정리 + 원문 보존**
   - `0-inbox/<kebab>.md`에 완전한 frontmatter로 저장(`status: inbox`)
3. 성공 → raw를 `_done/`, 실패 → `_failed/`로 이동.
4. `_meta/pipeline/status.md`(대시보드)와 `refine.log` 갱신.

### 관측성
- `_clips/` 최상위에 파일이 쌓임 = 워커가 안 돎.
- `_processing/`에 오래 머묾 = 정제가 멈춤.
- `_failed/` = 실패(로그 확인 후 `_clips/`로 옮겨 재시도).
- `status.md` = 마지막 실행 시각·큐 카운트 한눈에.

---

## 저장소 구성 / 파일 위치

이 저장소는 **클론 한 번으로 전체를 받는** 자체완결 구성이다. 설치 절차는 [SETUP.md](./SETUP.md).

```
dev-hub-system/
├── README.md                 # 이 문서 (개념·아키텍처)
├── SETUP.md                  # 환경별 설치 절차
├── chrome-extension/         # [캡처] 페이지 → 마크다운 → _clips/
│   ├── manifest.json         #   MV3, 권한: activeTab, scripting
│   ├── popup.html / popup.js #   UI: 추출→미리보기(렌더+편집)→저장
│   ├── extract.js            #   페이지 주입(Readability 본문 추출)
│   └── vendor/               #   Readability.js, turndown(+gfm), marked
├── claude-skill/obsidian-doc/ # [캡처-대화] Claude Code "정리해줘" 스킬 (설치 시 경로 1줄 수정)
└── vault-template/           # [지식 vault] 본인 vault 위치로 복사해 사용
    ├── _meta/
    │   ├── standard.md       #   지식 표준 SSOT (LLM·사람 참조)
    │   └── pipeline/         #   [정제 워커]
    │       ├── refine-prompt.md            # LLM 정제 지시 ({{CLIP}}/{{TODAY}} 치환)
    │       ├── refine-clips.sh             # 워커 (mac/Linux 크로스플랫폼)
    │       ├── com.example.devhub-clip-refiner.plist  # macOS launchd 템플릿
    │       └── devhub-refiner.service/.path           # Linux systemd 템플릿
    ├── _templates/           #   노트 타입 6종 템플릿
    └── 0-inbox/ 1-notes/ 2-moc/ 9-archive/ _clips/ _attachments/
```
> `_meta/pipeline/`가 vault 안에 있어 **동기화 레이어를 타고 워커 머신에 그대로 전달**된다(별도 배포 불필요).
> `refine-clips.sh`는 `$DEVHUB` 환경변수로 경로를 받아 **어느 vault 위치에서도** 동작한다(하드코딩 없음).

---

## 환경별 셋업 요약

### A. macOS + iCloud (현재 구성)
1. vault에 폴더 골격 + `_meta/standard.md` + `_meta/pipeline/*` 생성.
2. 캡처: 크롬 익스텐션 로드(개발자 모드) → `_clips/` 폴더 권한 1회 허용.
3. 워커 머신(예: 상시 켜진 Mac): `launchd`로 `refine-clips.sh` 등록(WatchPaths=`_clips/`). 자동 로그인 + iCloud 최적화 off.
4. Claude Code 로그인(헤드리스 `claude -p` 가능하게).

### B. Linux 워커 + Syncthing (비-iCloud 예)
1. Syncthing으로 `dev-hub/`를 캡처 머신 ↔ Linux 워커 공유.
2. 워커: `systemd .path` 유닛 또는 cron 폴링으로 `refine-clips.sh` 실행(`stat` 옵션만 GNU에 맞게 조정).
3. 엔진: `claude -p`(로그인) 또는 API 키 스크립트.

### C. 팀 공유 (git + CI 워커)
1. vault를 git 저장소로. 각자 클립을 push.
2. CI(또는 전용 워커)가 pull → `refine-clips.sh` → 결과 commit/push.
3. 표준·프롬프트가 repo에 있으니 누구나 동일 규약으로 정제됨.

> **이식 포인트**: `refine-clips.sh`는 macOS `stat -f`·`brctl`을 쓴다. Linux는 `stat -c`, placeholder 로직 제거. 폴링 버전이면 launchd/plist 불필요.

---

## 운영 주의 (gotchas)

- **워커는 한 대만**(중복 정제 방지).
- **디바운스**: 동기화 중인 파일을 너무 일찍 읽지 않게 N초 대기.
- **placeholder**(클라우드 최적화): dataless 스텁은 `stat`이 논리 크기를 보고하므로 `[ -s ]`로 못 거름 → **항상 `brctl download` 먼저** 하고 검사(스크립트에 반영). 또는 최적화 off.
- **iCloud 실전 교훈 (macOS)**:
  - launchd+WatchPaths가 **iCloud 폴더에서 안 fire됨** → **Folder Action(AppleScript)** 사용.
  - 워커 스크립트를 **로컬 경로**(`~/.local/bin`)에서 실행 — iCloud 경로 직접 실행은 folder-action 컨텍스트에서 **EINTR**.
  - **로그·락은 로컬**(`~/.local/share/devhub/`), iCloud 로그는 best-effort 미러.
- **인증**: 헤드리스 LLM이 무인 실행되려면 워커 머신에 로그인/API 키 필요.
- **비용**: 클립마다 LLM 1회 호출. 폭주 방지(락·디바운스).
- **human-in-the-loop**: 정제는 `0-inbox`까지만. 자동으로 `1-notes`에 넣지 않음(품질·중복 방지).

---

## 이 시스템이 주는 것

- 채팅·북마크에 흩어지던 지식이 **일관된 구조의 위키로 누적**.
- frontmatter가 일정 → **사람 검색 + LLM RAG** 양쪽에 바로 쓰임.
- 정리 노동을 LLM에 위임 → 수동 위키가 죽는 원인(유지 부담)을 제거.
- 도구·동기화·LLM이 전부 **교체 가능** → 팀/환경마다 맞춰 채택 가능.

## 확장 아이디어

- `log.md`(append-only 활동 로그), 주기적 **lint**(모순·고아·낡음 점검) — Karpathy 패턴의 나머지.
- 시맨틱 재발견: 로컬 임베딩(Smart Connections 등)으로 관련 노트 자동 추천.
- MOC 자동 제안: 한 태그 노트가 N개 넘으면 목차 생성.
