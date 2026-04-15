const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

export interface GenerateParams {
  contentType: string;
  targetAudience: string;
  emotion: string;
  hookingPoint: string;
  charCount: number;
  topic: string;
  profileContext?: string;
}

const CONTENT_TYPES: Record<string, string> = {
  insight: "인사이트/팁 공유 - 실용적인 지식이나 노하우를 전달",
  story: "스토리텔링 - 경험담이나 사례를 통한 공감형 콘텐츠",
  opinion: "의견/주장 - 특정 주제에 대한 강한 의견 제시",
  curation: "큐레이션 - 유용한 정보/도구/자료 모음 소개",
  question: "질문형 - 팔로워 참여를 유도하는 질문 중심 콘텐츠",
  review: "리뷰/후기 - 제품/서비스/경험에 대한 솔직한 리뷰",
};

const EMOTIONS: Record<string, string> = {
  professional: "전문적이고 신뢰감 있는 톤",
  friendly: "친근하고 편안한 톤",
  witty: "위트 있고 유머러스한 톤",
  passionate: "열정적이고 에너지 넘치는 톤",
  calm: "차분하고 사색적인 톤",
  provocative: "도발적이고 논쟁을 유발하는 톤",
};

const HOOKS: Record<string, string> = {
  counter: "반전/역발상 - 통념을 뒤집는 시작",
  number: "숫자 활용 - 구체적인 수치로 시작",
  question_hook: "질문형 - 궁금증을 유발하는 질문으로 시작",
  empathy: "공감형 - '혹시 이런 경험 있으신가요?' 식의 공감 유도",
  authority: "권위형 - 전문성/경험을 내세우는 시작",
  shock: "충격형 - 놀라운 사실이나 통계로 시작",
  confession: "고백형 - 솔직한 고백으로 시작",
  list: "리스트형 - '3가지', '5가지' 등 목록 예고",
  trend: "트렌드 활용 - 최신 이슈/트렌드 언급으로 시작",
};

export function buildPrompt(params: GenerateParams): string {
  const typeDesc = CONTENT_TYPES[params.contentType] || params.contentType;
  const emotionDesc = EMOTIONS[params.emotion] || params.emotion;
  const hookDesc = HOOKS[params.hookingPoint] || params.hookingPoint;

  let prompt = `당신은 Threads(스레드) 전문 콘텐츠 크리에이터입니다.
아래 조건에 맞는 Threads 게시글을 작성하세요.

## 조건
- 콘텐츠 유형: ${typeDesc}
- 타겟 독자: ${params.targetAudience}
- 감정/톤: ${emotionDesc}
- 후킹 방식: ${hookDesc}
- 주제: ${params.topic}
- 글자수: ${params.charCount}자 내외 (네이버 글자수세기 기준, 공백 포함)

## 작성 규칙
1. 첫 줄이 핵심! 스크롤을 멈추게 하는 후킹 문장으로 시작
2. 짧은 문장 위주, 줄바꿈을 적극 활용
3. 이모지는 최소한으로 (1~2개 이내)
4. 해시태그 없음
5. CTA(행동유도)는 자연스럽게
6. 글자수를 반드시 ${params.charCount}자 내외로 맞출 것`;

  if (params.profileContext) {
    prompt += `

## 고객사 정보
${params.profileContext}
- 고객사의 브랜드 톤앤매너에 맞게 작성할 것`;
  }

  prompt += `

## 출력
게시글 본문만 출력하세요. 제목, 설명, 부연 없이 바로 게시할 수 있는 텍스트만 작성하세요.`;

  return prompt;
}

export async function generateContent(
  apiKey: string,
  params: GenerateParams
): Promise<string> {
  const prompt = buildPrompt(params);

  const res = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: 8192,
        temperature: 0.9,
        thinkingConfig: { thinkingBudget: 2048 },
      },
    }),
  });

  const data = await res.json();
  if (data.error) throw new Error(data.error.message);

  const parts = data.candidates?.[0]?.content?.parts;
  if (!parts) throw new Error("응답 없음");

  // thinking model: 마지막 text part가 실제 응답
  for (let i = parts.length - 1; i >= 0; i--) {
    if (parts[i].text) return parts[i].text.trim();
  }
  throw new Error("텍스트 응답 없음");
}
