"use client";

import Link from "next/link";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { DashboardAIAssistant } from "@/components/ai/dashboard-ai-assistant";
import { PageHeader } from "@/components/dashboard/page-header";

export default function AIAssistantPage() {
  const { token, user, loading, error } = useDashboardAuth();

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 w-48 rounded-xl bg-deep-navy/10" />
        <div className="h-[560px] rounded-2xl bg-white shadow-sm" />
      </div>
    );
  }

  if (error || !user || !token) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm text-red-700">
          {error || "Sign in to use the AI Assistant."}
        </p>
        <Link
          href="/login?redirect=/messages/assistant"
          className="mt-4 inline-block text-sm font-semibold text-agro-green hover:underline"
        >
          Sign in
        </Link>
      </div>
    );
  }

  const primaryRole = user.roles.includes("admin")
    ? "admin"
    : user.roles.includes("cooperative")
      ? "cooperative"
      : user.roles.includes("cooperative_agent")
        ? "cooperative_agent"
        : user.roles.includes("transporter")
          ? "transporter"
          : user.roles.includes("buyer")
            ? "buyer"
            : "farmer";

  return (
    <div>
      <PageHeader
        title="AI Assistant"
        description="Ask questions about AgroConnect or get agricultural guidance"
      />
      <DashboardAIAssistant token={token} userRole={primaryRole} />
      <p className="mt-4 text-center text-xs text-deep-navy/45">
        AI responses are for guidance only. Always verify agricultural advice with
        qualified local experts and extension officers.
      </p>
    </div>
  );
}
