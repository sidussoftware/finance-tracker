import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "./client";

const fetchMock = vi.fn();
const assignMock = vi.fn();

function respond(status: number, body?: unknown) {
  fetchMock.mockResolvedValueOnce(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("location", { pathname: "/patrimonio", assign: assignMock });
  document.cookie = "XSRF-TOKEN=abc%3D";
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  assignMock.mockReset();
  document.cookie = "XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
});

describe("api", () => {
  it("sends X-XSRF-TOKEN from the cookie on POST", async () => {
    respond(200, {});
    await api("/things", { method: "POST", body: "{}" });
    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get("X-XSRF-TOKEN")).toBe("abc=");
  });

  it("sends no X-XSRF-TOKEN on GET", async () => {
    respond(200, {});
    await api("/things");
    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.has("X-XSRF-TOKEN")).toBe(false);
  });

  it("uses credentials same-origin and prefixes /api/v1", async () => {
    respond(200, { ok: true });
    await expect(api("/things")).resolves.toEqual({ ok: true });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/v1/things");
    expect(fetchMock.mock.calls[0][1].credentials).toBe("same-origin");
  });

  it("throws ApiError with status, detail and field errors from Problem Details", async () => {
    respond(400, {
      status: 400,
      detail: "Validation failed",
      errors: [{ field: "username", message: "must not be blank" }],
    });
    const error = await api("/things", { method: "POST", body: "{}" }).catch(
      (e) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      detail: "Validation failed",
      errors: [{ field: "username", message: "must not be blank" }],
    });
  });

  it("redirects to /login on 401", async () => {
    respond(401);
    await expect(api("/auth/me")).rejects.toMatchObject({ status: 401 });
    expect(assignMock).toHaveBeenCalledExactlyOnceWith("/login");
  });

  it("does not redirect on 401 from /auth/login", async () => {
    respond(401, { status: 401, detail: "Bad credentials" });
    await expect(
      api("/auth/login", { method: "POST", body: "{}" }),
    ).rejects.toMatchObject({
      status: 401,
    });
    expect(assignMock).not.toHaveBeenCalled();
  });

  it("does not redirect on 401 when already on /login", async () => {
    vi.stubGlobal("location", { pathname: "/login", assign: assignMock });
    respond(401);
    await expect(api("/auth/me")).rejects.toBeInstanceOf(ApiError);
    expect(assignMock).not.toHaveBeenCalled();
  });

  it("returns undefined on 204", async () => {
    respond(204);
    await expect(
      api("/auth/logout", { method: "POST" }),
    ).resolves.toBeUndefined();
  });
});
