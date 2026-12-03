"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { notificationsApi, type NotificationData } from "@/lib/api";
import type { NotificationNewPayload } from "@/lib/messaging-socket";
import { useMessaging } from "@/components/messaging/messaging-provider";

/** Matches the notifications page page-size so its default view can be
 * seeded straight from this provider without a second request. */
const RECENT_NOTIFICATION_LIMIT = 10;

interface NotificationContextValue {
  unreadCount: number;
  version: number;
  lastNotification: NotificationData | null;
  /** Latest notifications, shared with dashboards to avoid duplicate fetches. */
  recentNotifications: NotificationData[] | null;
  /** Totals of the shared recent fetch (default view: all, page 1). */
  recentTotal: number | null;
  recentTotalPages: number | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

interface NotificationProviderProps {
  token: string | null;
  userId: string | null;
  children: React.ReactNode;
}

export function NotificationProvider({
  token,
  userId,
  children,
}: NotificationProviderProps) {
  const { socket } = useMessaging();
  const [unreadCount, setUnreadCount] = useState(0);
  const [version, setVersion] = useState(0);
  const [lastNotification, setLastNotification] =
    useState<NotificationData | null>(null);
  const [recentNotifications, setRecentNotifications] = useState<
    NotificationData[] | null
  >(null);
  const [recentTotal, setRecentTotal] = useState<number | null>(null);
  const [recentTotalPages, setRecentTotalPages] = useState<number | null>(null);
  // Starts "loading" whenever a session exists so consumers (the
  // notifications page) wait for the shared snapshot instead of racing
  // their own duplicate request during the first tick.
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState("");
  const seenNotifications = useRef<Set<string>>(new Set());
  const inFlightRefresh = useRef<Promise<void> | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    if (!token) return;
    // Deduplicate simultaneous refreshes (mount + socket connect, bursts of
    // notification:new events) so they share one GET /notifications request.
    if (inFlightRefresh.current) return inFlightRefresh.current;

    const request = (async () => {
      setLoading(true);
      try {
        // A single request returns both the recent page and the total unread
        // count, so dashboards no longer need a separate unread-count call.
        const res = await notificationsApi.getNotifications(token, {
          limit: RECENT_NOTIFICATION_LIMIT,
        });
        setUnreadCount(res.data.unread_count);
        setRecentNotifications(res.data.notifications);
        setRecentTotal(res.data.total);
        setRecentTotalPages(res.data.total_pages);
        setError("");
      } catch (err) {
        // Keep any previously loaded data; surface the failure for retry UIs.
        setError(
          err instanceof Error ? err.message : "Failed to load notifications.",
        );
      } finally {
        setLoading(false);
      }
    })().finally(() => {
      if (inFlightRefresh.current === request) inFlightRefresh.current = null;
    });
    inFlightRefresh.current = request;
    return request;
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [token, refresh]);

  useEffect(() => {
    if (!socket) return;

    const onNotificationNew = (payload: NotificationNewPayload) => {
      const notification = payload?.notification;
      if (!notification) return;
      if (!seenNotifications.current.has(notification.id)) {
        if (seenNotifications.current.size > 500) {
          seenNotifications.current.clear();
        }
        seenNotifications.current.add(notification.id);
        if (!notification.is_read) {
          setLastNotification(notification);
        }
        setVersion((current) => current + 1);
      }
      void refresh();
    };
    const onConnect = () => void refresh();

    socket.on("notification:new", onNotificationNew);
    socket.on("connect", onConnect);

    return () => {
      socket.off("notification:new", onNotificationNew);
      socket.off("connect", onConnect);
    };
  }, [socket, refresh, userId]);

  /**
   * Mark one notification read and update the shared state locally. The
   * notifications page refreshes its own (paginated) view from the version
   * bump, so no extra GET is needed here.
   */
  const markRead = useCallback(
    async (id: string) => {
      if (!token) return;
      const res = await notificationsApi.markRead(token, id);
      const notification = res.data.notification;
      if (notification.is_read) {
        setUnreadCount((current) => Math.max(0, current - 1));
        setRecentNotifications((current) => {
          if (!current) return current;
          const index = current.findIndex((entry) => entry.id === id);
          if (index === -1 || current[index].is_read) return current;
          const next = current.slice();
          next[index] = notification;
          return next;
        });
      }
      setVersion((current) => current + 1);
    },
    [token],
  );

  const markAllRead = useCallback(async () => {
    if (!token) return;
    await notificationsApi.markAllRead(token);
    setUnreadCount(0);
    setRecentNotifications((current) => {
      if (!current) return current;
      return current.map((entry) =>
        entry.is_read ? entry : { ...entry, is_read: true },
      );
    });
    setVersion((current) => current + 1);
  }, [token]);

  const value = useMemo(
    () => ({
      unreadCount,
      version,
      lastNotification,
      recentNotifications,
      recentTotal,
      recentTotalPages,
      loading,
      error,
      refresh,
      markRead,
      markAllRead,
    }),
    [
      unreadCount,
      version,
      lastNotification,
      recentNotifications,
      recentTotal,
      recentTotalPages,
      loading,
      error,
      refresh,
      markRead,
      markAllRead,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotifications must be used inside NotificationProvider.");
  }
  return context;
}
