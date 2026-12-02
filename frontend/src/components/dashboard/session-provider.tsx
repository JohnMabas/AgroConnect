"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SafeUser } from "@/lib/api";

/**
 * Session state loaded once by the dashboard layout and shared with every
 * dashboard page. Pages read this instead of re-validating via `/auth/me`.
 */
export interface DashboardSessionValue {
  token: string | null;
  user: SafeUser | null;
  loading: boolean;
  error: string;
}

const DashboardSessionContext = createContext<DashboardSessionValue | null>(
  null,
);

export function DashboardSessionProvider({
  value,
  children,
}: {
  value: DashboardSessionValue;
  children: ReactNode;
}) {
  return (
    <DashboardSessionContext.Provider value={value}>
      {children}
    </DashboardSessionContext.Provider>
  );
}

/**
 * Returns the shared dashboard session, or `null` when rendered outside the
 * authenticated dashboard layout (for standalone pages such as checkout
 * callbacks).
 */
export function useDashboardSession(): DashboardSessionValue | null {
  return useContext(DashboardSessionContext);
}
