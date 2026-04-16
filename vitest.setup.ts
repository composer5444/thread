import "@testing-library/jest-dom/vitest";
import { afterEach, beforeAll, afterAll } from "vitest";
import { cleanup } from "@testing-library/react";
import { server, resetMsw } from "./tests/msw/server";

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
