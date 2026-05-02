const THREADS_API_BASE = "https://graph.threads.net/v1.0";

interface PostResult {
  success: boolean;
  id?: string;
  error?: string;
}

// Step 1: 컨테이너 생성
async function createContainer(
  userId: string,
  accessToken: string,
  params: Record<string, string>
): Promise<string> {
  const url = `${THREADS_API_BASE}/${userId}/threads`;
  const body = new URLSearchParams({ access_token: accessToken, ...params });
  const res = await fetch(url, { method: "POST", body });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.id;
}

// Step 2: 컨테이너 게시
async function publishContainer(
  userId: string,
  accessToken: string,
  containerId: string
): Promise<string> {
  const url = `${THREADS_API_BASE}/${userId}/threads_publish`;
  const body = new URLSearchParams({
    access_token: accessToken,
    creation_id: containerId,
  });
  const res = await fetch(url, { method: "POST", body });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.id;
}

// 컨테이너 상태 확인 (미디어 업로드 대기)
async function waitForContainer(
  containerId: string,
  accessToken: string,
  maxRetries = 30
): Promise<void> {
  for (let i = 0; i < maxRetries; i++) {
    const res = await fetch(
      `${THREADS_API_BASE}/${containerId}?fields=status&access_token=${accessToken}`
    );
    const data = await res.json();
    if (data.status === "FINISHED") return;
    if (data.status === "ERROR") throw new Error("미디어 처리 실패");
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("미디어 처리 시간 초과");
}

// 텍스트 포스팅
export async function postText(
  userId: string,
  accessToken: string,
  text: string
): Promise<PostResult> {
  try {
    const containerId = await createContainer(userId, accessToken, {
      media_type: "TEXT",
      text,
    });
    const postId = await publishContainer(userId, accessToken, containerId);
    return { success: true, id: postId };
  } catch (e: unknown) {
    return { success: false, error: (e as Error).message };
  }
}

// 이미지 포스팅
export async function postImage(
  userId: string,
  accessToken: string,
  text: string,
  imageUrl: string
): Promise<PostResult> {
  try {
    const containerId = await createContainer(userId, accessToken, {
      media_type: "IMAGE",
      text,
      image_url: imageUrl,
    });
    await waitForContainer(containerId, accessToken);
    const postId = await publishContainer(userId, accessToken, containerId);
    return { success: true, id: postId };
  } catch (e: unknown) {
    return { success: false, error: (e as Error).message };
  }
}

// 동영상 포스팅
export async function postVideo(
  userId: string,
  accessToken: string,
  text: string,
  videoUrl: string
): Promise<PostResult> {
  try {
    const containerId = await createContainer(userId, accessToken, {
      media_type: "VIDEO",
      text,
      video_url: videoUrl,
    });
    await waitForContainer(containerId, accessToken, 60);
    const postId = await publishContainer(userId, accessToken, containerId);
    return { success: true, id: postId };
  } catch (e: unknown) {
    return { success: false, error: (e as Error).message };
  }
}
