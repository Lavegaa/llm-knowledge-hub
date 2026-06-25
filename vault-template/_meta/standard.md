---
title: Dev Hub 표준
type: reference
status: stable
created: 2026-06-24
updated: 2026-06-24
tags: [meta, dev-hub]
summary: dev-hub 지식 허브의 폴더/frontmatter/타입/캡처 규약과 플러그인 설치 가이드
related: []
---

# Dev Hub 표준

이 폴더(`dev-hub/`)는 개발/기술 지식 허브다. 사람 우선·LLM 친화 단일 표준.

## 폴더
- `0-inbox/` — 캡처 착륙 지점. "분류완료·미검토" 대기열.
- `1-notes/` — 검토·승격된 영구 노트. 주제별 1단계 하위 폴더만 허용(사후 생성, 이름은 대응 MOC와 일치).
- `2-moc/` — 주제 목차(Map of Content).
- `9-archive/` — 더 안 보는 것.
- `_templates/` `_attachments/` `_meta/` — 도구/메타.

## Frontmatter (전 노트 공통)
`title, type, status, created, updated, tags, summary, related` (+ 선택 `source`, `aliases`).
- `type`: reference | concept | howto | log | decision | moc
- `status`: inbox | living | stable | archived
- `tags`: 소문자 kebab, 기존 재사용 우선
- `summary`: **필수** 한 줄 (사람 스캔 + LLM 컨텍스트)
- 필드는 위가 전부. 그 이상 추가 금지(YAGNI).

## 노트 타입
| type | 용도 | 원자성 | 파일명 |
|---|---|---|---|
| reference | 외부 지식 정리(라이브러리/논문/툴) | 느슨 | 주제명 |
| concept | 내 말로 이해한 개념 | 1노트 1개념 | 주제명 |
| howto | 절차/레시피 | 느슨 | 주제명 |
| log | 작업·디버깅 기록 | 느슨 | `YYYY-MM-DD-` |
| decision | 기술 결정(ADR-lite) | 1결정 | `YYYY-MM-DD-` |
| moc | 주제 목차 | - | 주제명 |

## 생애주기
캡처(`0-inbox`, `status: inbox`) → 사람 검토(읽기) → 승격(`1-notes`, `status: living|stable`) → 낡으면 `9-archive`.

## "옵시디언에 정리해줘" 규약 (LLM)
1. type 자동 판별
2. `1-notes/`·`2-moc/` 검색 → 기존 노트 `related` 링크 / 같은 주제면 append·갱신
3. frontmatter 완성(`status: inbox`)
4. 기존 태그 재사용
5. `0-inbox/`에 저장
6. 저장 경로 + 연결/갱신 노트 보고
7. 주제 노트 ≈5–6개 넘으면 MOC 제안

## 태그/링크
- **태그** = 넓은 주제 도메인(`tts`, `web3`, `react`, `llm`). 필터링·RAG용.
- **링크/`related`** = 직접 연결되는 특정 노트. 탐색·그래프용.
- **MOC** = 태그가 커지면 `2-moc/<topic>.md`로 승격. 구조는 bottom-up.

## 플러그인 설치 가이드 (Obsidian GUI에서 수동)
- **Bases** (코어): 설정 → Core plugins → Bases 활성화. 쿼리/대시보드(`_meta/*.base`).
- **Templater** (커뮤니티): Template folder = `dev-hub/_templates`. 날짜·제목 자동.
- **QuickAdd** (커뮤니티): "Capture to inbox" 매크로 → `dev-hub/0-inbox`로 템플릿 적용.
- **Tag Wrangler** (커뮤니티): 태그 rename/merge (`web3` vs `web-3` 정리).
- (선택) **Linter**: `updated` 갱신/필드 강제 — 단 Templater와 `updated` 주인 충돌 주의(한쪽만).
- **LLM/재발견 — Smart Connections 우선**: 로컬·무료·API키 불필요. 노트 옆 "관련 노트" 자동 패널 + 시맨틱 검색으로 `related`/MOC를 보완. 재발견·연결 목표에 직격, OAuth 밴 이슈도 회피.
  - vault 안에서 직접 **대화형 RAG**가 필요해지면 그때 Smart Connections를 끄고 **Copilot**로 교체. Copilot 사용 시 Claude는 **API 키** 사용(구독 OAuth 금지 — 2026-01 서드파티 OAuth 제한, 밴 위험).
  - "vault와 대화"는 평소 Claude Code/채팅으로 하므로 in-vault 챗(Copilot)이 필수는 아님.

### 충돌 회피 규칙
1. 쿼리 엔진 2개 금지(Bases만; Dataview는 TASK/인라인 필드 벽에 부딪힐 때만).
2. `updated` 주인 하나(Templater 또는 Linter).
3. 필드 프롬프트 주인 하나(QuickAdd 또는 Templater).
4. RAG 인덱스 주인 하나(Copilot 또는 Smart Connections).
5. Kanban은 `status`+Bases 워크플로와 중복 → status 트래커로 쓰지 말 것.

## QoL 추천 (high-value)
Omnisearch(전문검색) · Commander · Advanced Tables · Style Settings · Recent Files.

## 대시보드
- `_meta/inbox-queue.base` — `status: inbox` 검토 큐.
- `_meta/needs-attention.base` — `summary`/`type`/`tags` 누락 노트.
