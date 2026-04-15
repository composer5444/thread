# HTML Export 기능 명세서

## 개요
수집된 Threads 게시글을 시각적으로 보기 좋은 HTML 파일로 다운로드하는 기능.
이미지/동영상이 포함된 카드형 레이아웃으로 출력.

## 파일 형식
- 단일 `.html` 파일 (외부 의존성 없음, CSS 인라인)
- UTF-8 인코딩, 한국어 기본
- 다크 테마 (Threads 브랜드 컬러)

## 카드 레이아웃

```
┌─────────────────────────────────────────┐
│ 📅 2026-04-07  |  👍 234  💬 12  👁 5,400  │
│                                         │
│ "오늘의 팁은 이렇습니다. 매일 아침..."      │
│                                         │
│  ┌──────────────┐                       │
│  │   📸 이미지    │                       │
│  │  (실제 사진)   │                       │
│  └──────────────┘                       │
├─────────────────────────────────────────┤
│ 📅 2026-04-06  |  👍 567  💬 23  👁 12,000 │
│                                         │
│ "제품 리뷰 해봤는데..."                    │
│                                         │
│  ▶️ 동영상 플레이어                        │
│  [━━━━━━━━━━━━━━━━━━━━]                 │
├─────────────────────────────────────────┤
│ 📅 2026-04-05  |  👍 890  💬 45  👁 28,000 │
│                                         │
│ "3장 모음 포스트입니다"                     │
│                                         │
│  ┌────┐ ┌────┐ ┌────┐                   │
│  │ 📸1 │ │ 📸2 │ │ 🎬3 │  ← 캐러셀 3장   │
│  └────┘ └────┘ └────┘                   │
└─────────────────────────────────────────┘
```

## 카드 구성요소

### 1. 헤더 영역
- **날짜** (📅): `p.date`
- **인게이지먼트 배지**:
  - 👍 좋아요 (`p.likes`)
  - 💬 댓글 (`p.replies`)
  - 🔄 리포스트 (`p.reposts`)
  - 🔗 공유 (`p.shares`)
  - 👁 조회수 (`p.views`) - 0이면 숨김

### 2. 본문 영역
- `p.text` 전체 표시
- `white-space: pre-wrap` (줄바꿈 유지)
- 긴 텍스트는 접기 없이 전문 표시 (HTML이므로)

### 3. 미디어 영역
- **이미지** (`p.images[]`): `<img>` 태그, 원본 URL 직접 참조
  - 단일 이미지: 가로 전체폭
  - 복수 이미지: 그리드(가로 나열, 최대 3열)
- **동영상** (`p.videos[]`): `<video>` 태그, controls 속성
  - 단일 동영상: 가로 전체폭
- **혼합 (캐러셀)**: 이미지+동영상 그리드로 함께 표시

### 4. 미디어 없는 게시글
- 텍스트만 표시, 미디어 영역 생략

## HTML 구조

```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <title>@{username} Threads 수집 결과</title>
  <style>/* 인라인 CSS */</style>
</head>
<body>
  <!-- 요약 헤더 -->
  <div class="summary">
    <h1>@{username}</h1>
    <p>총 {N}개 게시글 | 수집일: {date}</p>
    <p>총 좋아요: {sum} | 총 조회수: {sum} | 총 댓글: {sum}</p>
  </div>

  <!-- 게시글 카드 반복 -->
  <div class="card">
    <div class="card-header">
      <span class="date">📅 {date}</span>
      <div class="stats">
        <span class="likes">👍 {n}</span>
        <span class="comments">💬 {n}</span>
        <span class="reposts">🔄 {n}</span>
        <span class="shares">🔗 {n}</span>
        <span class="views">👁 {n}</span>
      </div>
    </div>
    <div class="card-body">
      <p class="text">{본문}</p>
    </div>
    <div class="card-media">
      <!-- 이미지/동영상 그리드 -->
    </div>
  </div>
</body>
</html>
```

## 스타일

- **배경**: `#0a0a0a` (다크)
- **카드 배경**: `#141414`, 테두리 `#1e1e1e`, 둥근 모서리 12px
- **텍스트**: `#e0e0e0`
- **날짜**: `#888`
- **좋아요 색상**: `#f43f5e` (빨강)
- **댓글 색상**: `#667eea` (보라)
- **조회수 색상**: `#22c55e` (초록)
- **폰트**: `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
- **최대 폭**: `680px`, 중앙 정렬 (모바일 반응형)
- **이미지**: `border-radius: 8px`, `object-fit: cover`
- **미디어 그리드**: `display: grid`, `grid-template-columns: repeat(auto-fill, minmax(200px, 1fr))`, `gap: 8px`

## 정렬
- 좋아요 기준 내림차순 (기존 수집 결과와 동일)

## 버튼 위치
- popup.html의 다운로드 버튼 영역에 `HTML` 버튼 추가
- CSV | JSON | HTML | ZIP 순서

## 구현 위치
- `popup.js`에 `generateHTML()` 함수 추가
- `popup.html`에 `dlHtml` 버튼 추가
