import { describe, it, expect, beforeEach } from "vitest";
import { http, HttpResponse } from "msw";
import { bkend, BkendError } from "@/lib/bkend";
import { db } from "../msw/handlers";
import { server } from "../msw/server";
import { withFakeCookie } from "../helpers/cookie";

// D5 — BkendError distinguishes bkend failure modes:
//   - status: number (from res.status on non-ok responses)
//   - status: "timeout" (AbortController fired)
//   - status: "unknown" (network error — DNS, refused connection, etc.)
// Route handlers use `status` to decide 502 vs 500.

beforeEach(() => {
  db.reset();
});

describe("BkendError", () => {
  it("is an Error subclass with correct name", () => {
    const e = new BkendError("hi", 503);
    expect(e).toBeInstanceOf(Error);
    expect(e).toBeInstanceOf(BkendError);
    expect(e.name).toBe("BkendError");
    expect(e.message).toBe("hi");
    expect(e.status).toBe(503);
  });

  it("bkend 5xx → BkendError with numeric status ≥ 500", async () => {
    server.use(
      http.get("https://api.bkend.test/v1/data/todos", () =>
        HttpResponse.json({ error: "boom" }, { status: 503 }),
      ),
    );
    await withFakeCookie("TEST_SESSION", async () => {
      try {
        await bkend.listTodos();
        expect.fail("expected BkendError to be thrown");
      } catch (e) {
        expect(e).toBeInstanceOf(BkendError);
        expect((e as BkendError).status).toBe(503);
      }
    });
  });

  it("bkend 4xx → BkendError with numeric status < 500", async () => {
    server.use(
      http.get("https://api.bkend.test/v1/data/todos", () =>
        HttpResponse.json({ error: "bad" }, { status: 400 }),
      ),
    );
    await withFakeCookie("TEST_SESSION", async () => {
      try {
        await bkend.listTodos();
        expect.fail("expected BkendError to be thrown");
      } catch (e) {
        expect(e).toBeInstanceOf(BkendError);
        expect((e as BkendError).status).toBe(400);
      }
    });
  });

  it("bkend PATCH 5xx → BkendError (not the 404-→null path)", async () => {
    server.use(
      http.patch("https://api.bkend.test/v1/data/todos/:id", () =>
        HttpResponse.json({ error: "boom" }, { status: 502 }),
      ),
    );
    await withFakeCookie("TEST_SESSION", async () => {
      try {
        await bkend.patchTodo("some-id", { title: "x" });
        expect.fail("expected BkendError to be thrown");
      } catch (e) {
        expect(e).toBeInstanceOf(BkendError);
        expect((e as BkendError).status).toBe(502);
      }
    });
  });
});
