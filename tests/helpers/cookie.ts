export async function withFakeCookie<T>(token: string, fn: () => Promise<T>): Promise<T> {
  process.env.__TEST_COOKIE = token;
  try {
    return await fn();
  } finally {
    delete process.env.__TEST_COOKIE;
  }
}
