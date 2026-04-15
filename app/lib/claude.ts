import Anthropic from "@anthropic-ai/sdk";

export async function parseScript(claudeApiKey: string, script: string) {
  const client = new Anthropic({ apiKey: claudeApiKey });

  const prompt = `당신은 숏폼 영상 제작 전문가입니다. 아래 대본을 분석하여 JSON 형식으로 응답하세요.

대본:
${script}

다음 JSON 형식으로만 응답하세요 (JSON만 출력, 마크다운 코드블록 없이, 설명 없이):
{
  "title": "영상 제목",
  "characters": [
    {
      "id": "char_1",
      "name": "캐릭터 이름",
      "description": "외모, 성격, 특징에 대한 상세한 설명 (영어로, 이미지 생성 프롬프트에 적합하게)",
      "role": "역할 설명 (한국어)"
    }
  ],
  "scenes": [
    {
      "id": "scene_1",
      "sceneNumber": 1,
      "dialogue": "해당 씬의 대사/나레이션 (한국어)",
      "description": "씬의 시각적 설명 (영어로, 이미지 생성 프롬프트에 적합하게)",
      "characters": ["char_1"],
      "emotion": "씬의 분위기/감정",
      "cameraAngle": "카메라 앵글 (close-up, medium shot, wide shot 등)"
    }
  ]
}

중요 규칙:
1. **캐릭터(characters)는 반드시 정확히 3명을 생성하세요.** 대본에 등장인물이 적더라도 나레이터, 조연 등을 추가하여 3명을 맞추세요.
2. 캐릭터 description은 영어로, 구체적인 외모 묘사 포함 (머리색, 눈색, 체형, 의상 등)
3. 씬 description은 영어로, 배경과 행동을 상세히 묘사
4. 각 캐릭터에 고유한 시각적 특징을 부여하여 일관성 유지 가능하게
5. **반드시 대본의 한 문장당 하나의 씬을 생성하세요.** 문장을 합치거나 요약하지 마세요. 대본에 문장이 10개면 씬도 정확히 10개여야 합니다.
6. 대사/나레이션(dialogue)에는 해당 문장 원문을 그대로 넣으세요.`;

  const message = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 8192,
    messages: [{ role: "user", content: prompt }],
  });

  const text = message.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("");

  try {
    return JSON.parse(text);
  } catch {
    const cleaned = text.replace(/```json?\s*/g, "").replace(/```\s*/g, "").trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("Failed to parse script response");
    return JSON.parse(jsonMatch[0]);
  }
}
