---
name: obsidian-doc
description: Document dev/technical knowledge to your Obsidian dev-hub vault following the standardized capture protocol (type/status/tags frontmatter, save to inbox). Triggers on "obsidian", "옵시디언", "정리해줘", "vault에 저장".
triggers:
  - obsidian
  - 옵시디언
  - obsidian에 정리
  - 옵시디언에 정리
  - vault에 저장
argument-hint: "<topic or content to document>"
---

# Obsidian Dev-Hub Documentation Skill

> ⚙️ **설치 시 1줄만 수정**: 아래 `VAULT_DEVHUB` 경로를 본인 dev-hub 폴더 절대경로로 바꾸세요.
> (예: `~/Obsidian/dev-hub`, `~/Dropbox/notes/dev-hub`, `~/dev-hub` 등 — 동기화 방식 무관)

## Purpose

대화에서 나온 **개발/기술 지식**을 사용자의 Obsidian **dev-hub** 표준에 맞춰 노트로 저장한다.
주 캡처 경로: 사용자가 질문→답을 받은 뒤 "정리해줘" → 이 스킬이 **분류·링크·요약을 완성해 `0-inbox/`에 저장**. 사용자는 나중에 읽고 검토해 `1-notes/`로 승격한다.

## Vault 위치

- **`VAULT_DEVHUB`** = `<설치 시 본인 dev-hub 절대경로로 교체>`  (이하 모든 경로의 기준)
- 표준 SSOT: `VAULT_DEVHUB/_meta/standard.md` — 규약이 애매하면 이 파일을 읽어 최신 기준 확인.

## 언제 활성화

- 사용자가 저장 의도("정리해줘"/"vault에 저장" 등)를 보일 때.
- **비기술(재테크/취미/건강 등) 내용이면 dev-hub가 아님** — 사용자에게 위치 확인. dev-hub는 개발/기술 전용.
- 데일리노트/저널 류 스킬과 혼동 금지(그쪽은 별도 흐름).

## 저장 프로토콜 (반드시 순서대로)

1. **type 판별**: 개념 Q&A→`concept`, 라이브러리/툴/논문 정리→`reference`, 절차/레시피→`howto`, 디버깅·작업 기록→`log`, "A vs B 결론"→`decision`, 주제 목차→`moc`.
2. **vault 검색** (Grep/Glob로 `VAULT_DEVHUB/1-notes/` 와 `2-moc/`):
   - 관련 기존 노트가 있으면 `related`에 실제 `[[링크]]` 추가.
   - **같은 주제 노트가 이미 있으면 새로 만들지 말고 그 노트에 append/갱신** (중복 방지). 갱신 시 `updated`를 오늘로.
3. **기존 태그 재사용**: 저장 전 `grep -rh "^tags:\|^  - " VAULT_DEVHUB` 류로 기존 태그를 확인해 재사용. 신규 태그는 소문자 kebab.
4. **frontmatter 완성**: `title, type, status: inbox, created, updated, tags, summary(필수 한 줄), related` (+ 출처 있으면 `source`). 본문은 type별 골격(`VAULT_DEVHUB/_templates/tpl-<type>.md` 참고).
5. **저장 위치**: `VAULT_DEVHUB/0-inbox/<kebab-name>.md`. `log`/`decision`은 `YYYY-MM-DD-` 프리픽스.
   - 타입/위치가 정말 애매하면 그대로 inbox에 두되 그 점을 보고에 명시.
6. **보고**: 저장 경로 + 연결(`[[...]]`)·갱신한 노트를 사용자에게 알림. (사용자가 읽고 검토→승격하는 흐름 전제)
7. **MOC 제안**: 한 주제/태그 노트가 ≈5–6개를 넘으면 "`2-moc/<topic>.md` MOC 만들까?" 제안.

## 파일 작성 규칙

- **항상 파일 쓰기 도구로 직접 작성** — vault 파일은 다른 에이전트에 위임하지 않는다.
- kebab-case 파일명. 본문은 사용자 언어(한국어/영어)에 맞춤.
- 대화 내용을 **합성/요약**해 저장(원본 덤프 금지).
- 영문 원문 소스를 정리할 때는 한글 정리 + 하단 `## 원문 (Original)` 보존(refiner와 동일 규약).

## Frontmatter 템플릿 (복붙용)

```yaml
---
title: 
type: reference   # reference|concept|howto|log|decision|moc
status: inbox
created: YYYY-MM-DD
updated: YYYY-MM-DD
tags: []
summary: 
related: []
---
```

- `status` 허용값: `inbox | living | stable | archived` (스킬이 저장하는 신규 노트는 항상 `inbox`).
- 필드는 위가 전부(+ 선택 `source`, `aliases`). 그 이상 추가 금지(YAGNI).

## 보조 흐름: "inbox 검토하자"

사용자가 요청하면 `0-inbox/` 노트들을 훑어 각각 요약 + 제안(승격/삭제/병합)을 제시하고, 승인받아 `1-notes/`로 이동(+`status` 변경)까지 대행한다.

## 예시

```
User: speaker embedding이랑 voice cloning 관계 설명해줘 → (답변) → 정리해줘
Assistant: (type=concept 판별 → 1-notes 검색 → [[voice-cloning]] 발견해 related 연결
            → 0-inbox/speaker-embedding.md 작성(status:inbox)
            → "저장했고 [[voice-cloning]]과 연결함. 읽고 1-notes로 옮기면 돼" 보고)
```

## 주의

- 분류(폴더 고민)는 하지 않는다 — 모든 신규 캡처는 `0-inbox/`로, 분류는 frontmatter가 담당.
- 이 스킬(인터랙티브 "정리해줘")과 `_meta/pipeline/refine-prompt.md`(헤드리스 클립 정제)는 **같은 표준**을 따른다. 규약 변경 시 `standard.md`를 기준으로 둘 다 맞춘다.
