import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SafeUser } from "@/lib/api";
import { DashboardSessionProvider } from "@/components/dashboard/session-provider";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";

const mocks = vi.hoisted(() => {
  const replace = vi.fn();
  return {
    loadSession: vi.fn(),
    refreshSession: vi.fn(),
    replace,
    router: { replace },
  };
});

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return {
    ...actual,
    loadSession: mocks.loadSession,
    refreshSession: mocks.refreshSession,
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => mocks.router,
}));

function makeUser(roles: string[]): SafeUser {
  return {
    id: "user-1",
    email: "user@example.com",
    phone_number: null,
    display_name: "Test User",
    roles,
    email_verified: true,
    phone_verified: true,
    is_active: true,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  } as unknown as SafeUser;
}

function sharedWrapper(user: SafeUser) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <DashboardSessionProvider
        value={{ token: "shared-token", user, loading: false, error: "" }}
      >
        {children}
      </DashboardSessionProvider>
    );
  };
}

describe("useDashboardAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses the shared dashboard session without loading /auth/me again", () => {
    const user = makeUser(["farmer"]);

    const { result } = renderHook(() => useDashboardAuth("farmer"), {
      wrapper: sharedWrapper(user),
    });

    expect(mocks.loadSession).not.toHaveBeenCalled();
    expect(result.current.token).toBe("shared-token");
    expect(result.current.user).toBe(user);
    expect(result.current.loading).toBe(false);
  });

  it("preserves role protection by redirecting unauthorised roles", async () => {
    const user = makeUser(["buyer"]);

    const { result } = renderHook(() => useDashboardAuth("farmer"), {
      wrapper: sharedWrapper(user),
    });

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/buyer/dashboard"),
    );
    expect(result.current.token).toBeNull();
    expect(result.current.user).toBeNull();
  });

  it("falls back to a standalone load outside the dashboard provider", async () => {
    const user = makeUser(["buyer"]);
    mocks.loadSession.mockResolvedValue({ token: "standalone-token", user });

    const { result } = renderHook(() => useDashboardAuth("buyer"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mocks.loadSession).toHaveBeenCalledTimes(1);
    expect(result.current.token).toBe("standalone-token");
    expect(result.current.user).toBe(user);
  });
});
