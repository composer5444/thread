export async function parseScript(apiKey: string, script: string) {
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

  const textModels = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.0-flash-001"];
  let lastError = "";

  for (const model of textModels) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (response.ok) {
      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      return parseJsonResponse(text);
    }

    const status = response.status;
    if (status === 503 || status === 429) {
      lastError = `${model}: ${status} (과부하/한도초과, 다음 모델 시도)`;
      continue;
    }

    const error = await response.text();
    throw new Error(`Script parsing failed: ${error}`);
  }

  throw new Error(`모든 모델이 사용 불가합니다. 잠시 후 다시 시도해주세요. (${lastError})`);
}

function parseJsonResponse(text: string) {

  try {
    return JSON.parse(text);
  } catch {
    const cleaned = text.replace(/```json?\s*/g, "").replace(/```\s*/g, "").trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("Failed to parse script response");
    return JSON.parse(jsonMatch[0]);
  }
}

export async function generateImagePrompt(
  apiKey: string,
  characterDescriptions: Record<string, string>,
  scene: {
    description: string;
    characters: string[];
    emotion: string;
    cameraAngle: string;
  },
  style: "animation" | "realistic",
  globalStyleGuide: string
) {
  const characterContext = scene.characters
    .map((charId) => characterDescriptions[charId] || "")
    .filter(Boolean)
    .join(". ");

  const stylePrefix =
    style === "animation"
      ? "High-quality anime/animation style, vibrant colors, clean line art, consistent character design, studio quality animation cel, "
      : "Photorealistic, cinematic lighting, high resolution, detailed textures, professional photography, ";

  const prompt = `${stylePrefix}${globalStyleGuide}. ${scene.cameraAngle} shot. ${scene.description}. Characters present: ${characterContext}. Mood: ${scene.emotion}. Vertical 9:16 aspect ratio, short-form video frame.`;

  return prompt;
}

export async function generateCharacterPrompt(
  character: { name: string; description: string },
  style: "animation" | "realistic"
) {
  const stylePrefix =
    style === "animation"
      ? "High-quality anime/animation style character portrait, clean line art, vibrant colors, "
      : "Photorealistic character portrait, cinematic lighting, detailed skin texture, ";

  return `${stylePrefix}${character.description}. Character reference sheet style, front-facing portrait, neutral background, vertical 9:16 aspect ratio.`;
}

const IMAGE_FALLBACK_MODELS = [
  "gemini-2.5-flash-image",
  "gemini-3.1-flash-image-preview",
  "nano-banana-pro-preview",
  "gemini-3-pro-image-preview",
];

export async function generateImage(apiKey: string, prompt: string, modelId = "gemini-2.5-flash-image"): Promise<string> {
  // Build attempt order: selected model first, then fallbacks
  const models = [modelId, ...IMAGE_FALLBACK_MODELS.filter((m) => m !== modelId)];
  let lastError = "";

  for (const model of models) {
    try {
      const result = await tryGenerateImage(apiKey, prompt, model);
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // Only fallback on quota/overload errors
      if (msg.includes("429") || msg.includes("503") || msg.includes("RESOURCE_EXHAUSTED") || msg.includes("UNAVAILABLE")) {
        lastError = `${model}: 할당량 초과, 다음 모델 시도`;
        // Wait briefly before trying next model
        await new Promise((r) => setTimeout(r, 2000));
        continue;
      }
      throw err;
    }
  }

  throw new Error(`모든 이미지 모델이 할당량 초과입니다. 1분 후 다시 시도해주세요. (${lastError})`);
}

async function tryGenerateImage(apiKey: string, prompt: string, modelId: string): Promise<string> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Generate an image: ${prompt}` }] }],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
        },
      }),
    }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`${response.status}: ${error}`);
  }

  const data = await response.json();

  for (const candidate of data.candidates || []) {
    for (const part of candidate.content?.parts || []) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
  }

  throw new Error("No image generated in response");
}
