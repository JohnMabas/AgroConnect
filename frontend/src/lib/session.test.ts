import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  me: vi.fn(),
  refresh: vi.fn(),
  logout: vi.fn(),
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    authApi: {
      ...actual.authApi,
      me: mocks.me,
      refresh: mocks.refresh,
      logout: mocks.logout,
    },
  };
});

import {
  clearAccessToken,
  loadSession,
  refreshSession,
  signOut,
  storeAccessToken,
} from "@/lib/session";

const user = {
  id: "user-1",
  email: "farmer@example.com",
  roles: ["farmer"],
};

describe("loadSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAccessToken();
  });

  it("deduplicates concurrent calls into a single /auth/me request", async () => {
    storeAccessToken("token-1");
    let resolveMe: (value: unknown) => void = () => {};
    mocks.me.mockReturnValue(
      new Promise((resolve) => {
        resolveMe = resolve;
      }),
    );

    const first = loadSession();
    const second = loadSession();

    expect(mocks.me).toHaveBeenCalledTimes(1);

    resolveMe({ data: { user } });
    const [firstResult, secondResult] = await Promise.all([first, second]);

    expect(firstResult).toEqual({ token: "token-1", user });
    expect(secondResult).toEqual(firstResult);
    expect(mocks.me).toHaveBeenCalledTimes(1);
  });

  it("starts a fresh request after the previous load settles", async () => {
    storeAccessToken("token-1");
    mocks.me.mockResolvedValue({ data: { user } });

    await loadSession();
    await loadSession();

    expect(mocks.me).toHaveBeenCalledTimes(2);
  });

  it("refreshes once on a 401 and stores the new access token", async () => {
    storeAccessToken("expired-token");
    const unauthorized = Object.assign(new Error("Unauthorized"), { status: 401 });
    mocks.me.mockRejectedValue(unauthorized);
    mocks.refresh.mockResolvedValue({
      data: { access_token: "fresh-token", user },
    });

    const first = loadSession();
    const second = loadSession();
    const [firstResult, secondResult] = await Promise.all([first, second]);

    expect(mocks.me).toHaveBeenCalledTimes(1);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(firstResult).toEqual({ token: "fresh-token", user });
    expect(secondResult).toEqual(firstResult);
    expect(sessionStorage.getItem("access_token")).toBe("fresh-token");
  });

  it("clears the stored token when refresh fails", async () => {
    storeAccessToken("expired-token");
    const unauthorized = Object.assign(new Error("Unauthorized"), { status: 401 });
    mocks.me.mockRejectedValue(unauthorized);
    mocks.refresh.mockRejectedValue(new Error("Refresh failed"));

    const result = await loadSession();

    expect(result).toBeNull();
    expect(sessionStorage.getItem("access_token")).toBeNull();
  });
});

describe("refreshSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAccessToken();
  });

  it("deduplicates concurrent refreshes", async () => {
    let resolveRefresh: (value: unknown) => void = () => {};
    mocks.refresh.mockReturnValue(
      new Promise((resolve) => {
        resolveRefresh = resolve;
      }),
    );

    const first = refreshSession();
    const second = refreshSession();

    expect(mocks.refresh).toHaveBeenCalledTimes(1);

    resolveRefresh({ data: { access_token: "fresh-token", user } });
    const [firstResult, secondResult] = await Promise.all([first, second]);

    expect(firstResult).toEqual({ token: "fresh-token", user });
    expect(secondResult).toEqual(firstResult);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("invalidates in-flight work on sign out", async () => {
    let resolveRefresh: (value: unknown) => void = () => {};
    mocks.refresh.mockReturnValue(
      new Promise((resolve) => {
        resolveRefresh = resolve;
      }),
    );
    mocks.logout.mockResolvedValue({});

    const pending = refreshSession();
    await signOut();
    resolveRefresh({ data: { access_token: "late-token", user } });

    await expect(pending).resolves.toBeNull();
    expect(sessionStorage.getItem("access_token")).toBeNull();
  });
});
