# dev-hub clipper (Chrome extension)

> [English](./README.md) · **한국어**

현재 웹페이지를 마크다운으로 변환해 Obsidian **`dev-hub/_clips/`** 폴더에 직접 저장하는 크롬 익스텐션. 저장된 raw 클립은 Mac mini watcher(`_meta/pipeline/`)가 `claude -p`로 정제해 `0-inbox/`로 보낸다.

- 본문 추출: Mozilla **Readability**
- HTML→Markdown: **Turndown** (+ GFM 플러그인: 표 등)
- 파일 쓰기: **File System Access API** (앱/플러그인/데몬 불필요, 길이 제한 없음)
- 디렉터리 권한은 IndexedDB에 영속 — 최초 1회만 폴더 선택

## 설치 (개발자 모드 로드)

1. Chrome → `chrome://extensions`
2. 우상단 **개발자 모드** 켜기
3. **압축해제된 확장 프로그램을 로드** → 이 폴더(`obsidian-dev-hub-clipper`) 선택
4. 툴바의 퍼즐 아이콘에서 **dev-hub clipper** 고정(선택)

## 사용

1. 익스텐션 팝업 → **📁 _clips 폴더 설정/변경** → 파일 선택창에서
   `…/iCloud~md~obsidian/Documents/Obsidian/dev-hub/_clips` 선택 후 권한 허용
   - (최초 1회. 브라우저 재시작 후 첫 클립 시 권한 재확인 팝업이 뜰 수 있음 — 허용하면 됨)
2. 저장할 페이지에서 팝업 → **이 페이지 클립 → _clips**
3. `_clips/<제목>.md` 로 raw 저장 → iCloud 동기화 → Mac mini watcher가 정제 → `0-inbox/`

## 저장되는 raw 포맷

```markdown
---
title: "페이지 제목"
source: "https://원본URL"
clipped: YYYY-MM-DD
tags:
  - clippings
---

(본문 마크다운)
```

`tags: [clippings]`는 "아직 미정제" 표시. watcher 정제 단계가 `type/status/summary/related`와 실제 태그를 채워 `0-inbox/`에 새로 작성한다.

## 메모 / 한계

- **데스크톱 Chrome 전용** (File System Access API). 모바일 미지원.
- 일부 페이지(`chrome://`, PDF, 일부 CSP 강한 사이트)는 스크립트 주입이 막혀 추출이 안 될 수 있음 — 그 경우 상태창에 오류 표시, 가능하면 fallback으로 raw body 저장.
- 라이브러리는 `vendor/`에 동봉(원격 로드 없음, MV3 CSP 준수).
- 클립이 `_clips/`가 아니라 다른 폴더로 가면, 폴더 설정에서 경로를 다시 확인.

## 파일

| 파일 | 역할 |
|---|---|
| `manifest.json` | MV3 정의 (권한: activeTab, scripting) |
| `popup.html` / `popup.js` | UI + 추출·변환·저장 로직 |
| `extract.js` | 페이지에 주입되어 Readability로 본문 추출 |
| `vendor/` | Readability.js, turndown.js, turndown-plugin-gfm.js |
