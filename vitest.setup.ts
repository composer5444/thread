import "@testing-library/jest-dom/vitest";
import { afterEach, beforeAll, afterAll, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { server, resetMsw } from "./tests/msw/server";

// next/headers cookies() mock — tests set process.env.__TEST_COOKIE before calls.
vi.mock("next/headers", () => ({
  cookies: async () => {
    const cookieStore = new Map<string, string>();
    if (process.env.__TEST_COOKIE) cookieStore.set("bkend_session", process.env.__TEST_COOKIE);
    return {
      get: (name: string) => {
        const v = cookieStore.get(name);
        return v === undefined ? undefined : { name, value: v };
      },
      set: (opts: { name: string; value: string } | string, value?: string) => {
        if (typeof opts === "string") cookieStore.set(opts, value ?? "");
        else cookieStore.set(opts.name, opts.value);
      },
      delete: (name: string) => { cookieStore.delete(name); },
    };
  },
}));

// Set env for bkend so lib/bkend.ts passes its env check during tests.
// setupFiles run before each test file imports the module under test,
// so these are in place by the time anything reads process.env.
process.env.BKEND_BASE_URL = "https://api.bkend.test";
process.env.BKEND_PUBLISHABLE_KEY = "pk_test";
process.env.APP_BASE_URL = "http://localhost:3000";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  resetMsw();
});
afterAll(() => server.close());
