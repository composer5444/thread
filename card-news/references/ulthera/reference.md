# 울쎄라 카드 뉴스 (5장)

## Visual Spec
- **Canvas**: 600x600
- **Background**: `#f5d4d0` (RGB 245,212,208) — 소프트 코랄 핑크
- **Text color**: `#1a2840` (다크 네이비)
- **Layout**: 번호 배지(60px) + 제목(48px Bold) + 본문(28px)
- **Font**: Malgun Gothic (Windows 폴백 체인)

## Style Inspiration
사용자 업로드 `card-news/style-references/` 5장 (ARNA CLINIC 시리즈) 톤 참고.
- 따뜻한 브랜드 컬러 + 짧은 선언형 카피
- 의료 시술 정보형, 효과 보장 표현 회피 (의료법 56조)

## Content Style Guide
- **제목**: ≤10자 권장, 키워드형 (예: "작동 원리", "주요 적용 부위")
- **본문**: 3줄 구성, 줄당 ~14자, 총 ≤60자
- **톤**: 정보 전달형 — "~한다" / "~될 수 있다" / "~권장"
- **금지 표현**: "최고", "보장", "100%", "유일" 등 과장/단정

## Cards
1. **울쎄라란** — 시술 정의
2. **작동 원리** — HIFU 기술 설명
3. **주요 적용 부위** — 얼굴·턱선·목·브로우
4. **시술 후 변화** — 점진적 발현 시점 안내
5. **알아두어야 할 점** — 개인차·전문의 상담 권고

## 재현 명령어 템플릿
```bash
cd "C:/Users/SAMSUNG/.claude/skills/card-news-generator-v2"
PYTHONIOENCODING=utf-8 py auto_generator.py \
  --topic "울쎄라" \
  --bg-color "#f5d4d0" \
  --text-color "#1a2840" \
  --output-dir "C:/Users/SAMSUNG/Desktop/thread/card-news/references/ulthera" \
  --base-filename "ulthera" << 'EOF'
1. 울쎄라란
초음파 에너지로
SMAS 층까지 작용하는
리프팅 시술

2. 작동 원리
고강도 집속 초음파가
열에너지를 전달하여
콜라겐 재생을 유도

3. 주요 적용 부위
얼굴 처짐과 턱선
목주름 개선
브로우 리프팅 활용

4. 시술 후 변화
시술 직후보다
3~6개월에 걸쳐
점진적으로 나타남

5. 알아두어야 할 점
체질과 피부 상태에 따라
결과 차이가 있을 수 있어
전문의 상담 권장
EOF
```

## 색상 변형 옵션 (필요 시)
- 다크 핑크 / 부드러운 마젠타: `#a12846` 배경 + `#ffffff` 텍스트 (참조 #2)
- 로열 블루: `#1640a8` 배경 + `#ffffff` 텍스트 (참조 #5)
- 베이지: `#f5f3ee` 배경 + `#1a1a1a` 텍스트 (기본)
