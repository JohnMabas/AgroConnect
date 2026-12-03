import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NotificationData } from "@/lib/api";

const mocks = vi.hoisted(() => {
  const on = vi.fn();
  const off = vi.fn();
  return {
    on,
    off,
    socket: { on, off },
    getNotifications: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  };
});

vi.mock("@/components/messaging/messaging-provider", () => ({
  useMessaging: () => ({ socket: mocks.socket }),
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    notificationsApi: {
      ...actual.notificationsApi,
      getNotifications: mocks.getNotifications,
      markRead: mocks.markRead,
      markAllRead: mocks.markAllRead,
    },
  };
});

import {
  NotificationProvider,
  useNotifications,
} from "@/components/notifications/notification-provider";

const PAGE_LIMIT = 10;

function makeNotification(overrides: Partial<NotificationData> = {}): NotificationData {
  return {
    id: "notification-1",
    user_id: "user-1",
    title: "Delivery assigned",
    message: "A transporter was assigned.",
    notification_type: "delivery_assigned",
    channel: "in_app",
    related_entity_type: "delivery",
    related_entity_id: "delivery-1",
    action_url: "/deliveries/delivery-1",
    is_read: false,
    read_at: null,
    created_at: "2026-11-25T10:00:00.000Z",
    updated_at: "2026-11-25T10:00:00.000Z",
    ...overrides,
  };
}

function emit(event: string, payload: unknown) {
  const call = mocks.on.mock.calls.find(([name]) => name === event);
  expect(call).toBeDefined();
  const handler = call?.[1] as (value: unknown) => void;
  handler(payload);
}

function wrapper({ children }: { children: ReactNode }) {
  return (
    <NotificationProvider token="token-1" userId="user-1">
      {children}
    </NotificationProvider>
  );
}

function listResponse(
  notifications: NotificationData[] = [],
  unreadCount = 0,
) {
  return {
    data: {
      notifications,
      unread_count: unreadCount,
      total: notifications.length,
      page: 1,
      limit: PAGE_LIMIT,
      total_pages: notifications.length > 0 ? 1 : 0,
    },
  };
}

describe("NotificationProvider", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getNotifications.mockResolvedValue(listResponse());
    mocks.markRead.mockResolvedValue({
      data: { notification: makeNotification({ is_read: true }) },
    });
    mocks.markAllRead.mockResolvedValue({ data: { updated: 1 } });
  });

  it("loads unread count and recent notifications in a single request", async () => {
    const notification = makeNotification();
    mocks.getNotifications.mockResolvedValue(listResponse([notification], 1));

    const { result } = renderHook(() => useNotifications(), { wrapper });

    await waitFor(() => expect(result.current.recentNotifications).toHaveLength(1));
    expect(mocks.getNotifications).toHaveBeenCalledTimes(1);
    expect(mocks.getNotifications).toHaveBeenCalledWith("token-1", {
      limit: PAGE_LIMIT,
    });
    expect(result.current.unreadCount).toBe(1);
    expect(result.current.recentTotal).toBe(1);
    expect(result.current.recentTotalPages).toBe(1);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe("");
  });

  it("deduplicates repeated notification:new socket events", async () => {
    const { result } = renderHook(() => useNotifications(), { wrapper });
    await waitFor(() => expect(mocks.getNotifications).toHaveBeenCalled());

    mocks.getNotifications.mockResolvedValue(
      listResponse([makeNotification()], 1),
    );
    const notification = makeNotification();

    await act(async () => {
      emit("notification:new", { notification });
    });
    expect(result.current.version).toBe(1);
    expect(result.current.lastNotification?.id).toBe("notification-1");

    await act(async () => {
      emit("notification:new", { notification });
    });
    expect(result.current.version).toBe(1);
  });

  it("shares one in-flight refresh between simultaneous triggers", async () => {
    let resolveFirst: ((value: ReturnType<typeof listResponse>) => void) | null =
      null;
    mocks.getNotifications.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        }),
    );

    renderHook(() => useNotifications(), { wrapper });
    // Wait for the mount refresh to start.
    await waitFor(() => expect(mocks.getNotifications).toHaveBeenCalled());

    await act(async () => {
      emit("connect", undefined);
      emit("connect", undefined);
      resolveFirst?.(listResponse([makeNotification()], 1));
    });

    await act(async () => {});
    expect(mocks.getNotifications).toHaveBeenCalledTimes(1);
  });

  it("updates read state locally without a network refresh", async () => {
    const notification = makeNotification();
    mocks.getNotifications.mockResolvedValue(listResponse([notification], 1));

    const { result } = renderHook(() => useNotifications(), { wrapper });
    await waitFor(() =>
      expect(result.current.recentNotifications).toHaveLength(1),
    );
    expect(mocks.getNotifications).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.markRead("notification-1");
    });
    expect(mocks.markRead).toHaveBeenCalledWith("token-1", "notification-1");
    // No second GET /notifications for the mark-read mutation.
    expect(mocks.getNotifications).toHaveBeenCalledTimes(1);
    expect(result.current.unreadCount).toBe(0);
    expect(result.current.recentNotifications?.[0]?.is_read).toBe(true);

    await act(async () => {
      await result.current.markAllRead();
    });
    expect(mocks.markAllRead).toHaveBeenCalledWith("token-1");
    expect(mocks.getNotifications).toHaveBeenCalledTimes(1);
    expect(result.current.unreadCount).toBe(0);
    expect(result.current.recentNotifications?.every((n) => n.is_read)).toBe(true);
  });
});
