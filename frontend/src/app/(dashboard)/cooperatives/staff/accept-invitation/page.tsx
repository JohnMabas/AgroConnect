"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeStaffApi, type CooperativeStaffMember } from "@/lib/api";
import { Button } from "@/components/ui";

export default function AcceptInvitationPage() {
  const { token, loading: authLoading } = useDashboardAuth();
  const searchParams = useSearchParams();
  const router = useRouter();

  const urlToken = searchParams.get("token") ?? "";

  const [manualToken, setManualToken] = useState(urlToken);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [acceptedStaff, setAcceptedStaff] = useState<CooperativeStaffMember | null>(null);
  const [error, setError] = useState("");

  async function handleAccept() {
    const tokenToUse = manualToken.trim();
    if (!tokenToUse) { setError("Paste or enter your invitation token."); return; }
    if (!token) { setError("You must be logged in to accept an invitation."); return; }

    setSubmitting(true);
    setError("");
    try {
      const res = await cooperativeStaffApi.acceptInvitation(tokenToUse, token);
      setAcceptedStaff(res.data.staff);
      setSuccess(true);
      // Redirect to cooperative dashboard after a short delay
      setTimeout(() => router.push("/cooperatives/dashboard"), 3000);
    } catch (err: unknown) {
      const e = err as { message?: string; status?: number };
      if (e.status === 410) setError("This invitation has expired. Please ask your cooperative administrator to send a new one.");
      else if (e.status === 404) setError("Invitation not found or already used.");
      else if (e.status === 409) setError("You already have a staff account in this cooperative.");
      else setError(e.message ?? "Failed to accept invitation.");
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading) {
    return <div className="flex min-h-screen items-center justify-center"><p className="text-sm text-deep-navy/50">Loading…</p></div>;
  }

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-xl border border-deep-navy/10 bg-white p-8 text-center shadow-sm">
          <h1 className="mb-3 font-heading text-xl font-bold text-deep-navy">Sign in to accept invitation</h1>
          <p className="mb-6 text-sm text-deep-navy/60">You need to be logged in to accept a staff invitation.</p>
          <Link href={`/login?redirect=/cooperatives/staff/accept-invitation${urlToken ? `?token=${urlToken}` : ""}`}>
            <Button variant="primary" fullWidth>Sign In</Button>
          </Link>
          <p className="mt-4 text-sm text-deep-navy/60">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-agro-green hover:underline">Register</Link>
          </p>
        </div>
      </div>
    );
  }

  if (success && acceptedStaff) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-xl border border-green-200 bg-green-50 p-8 text-center shadow-sm">
          <div className="mb-4 text-5xl">✅</div>
          <h1 className="mb-2 font-heading text-xl font-bold text-green-800">Invitation Accepted!</h1>
          <p className="mb-2 text-sm text-green-700">
            You are now a <strong>{acceptedStaff.staff_role.replace(/_/g, " ")}</strong> at this cooperative.
          </p>
          <p className="text-sm text-green-600">Redirecting to your dashboard…</p>
          <div className="mt-6">
            <Link href="/cooperatives/dashboard">
              <Button variant="primary" fullWidth>Go to Dashboard</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-xl border border-deep-navy/10 bg-white p-8 shadow-sm">
        <h1 className="mb-2 font-heading text-xl font-bold text-deep-navy">Accept Staff Invitation</h1>
        <p className="mb-6 text-sm text-deep-navy/60">
          Your cooperative administrator has invited you to join as a staff member. Paste your invitation token below to activate your account.
        </p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        <div className="mb-5">
          <label className="mb-1 block text-sm font-medium text-deep-navy/80">Invitation Token</label>
          <textarea
            className="w-full rounded-lg border border-deep-navy/20 px-3 py-2 font-mono text-sm text-deep-navy placeholder-deep-navy/30 focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
            rows={3}
            value={manualToken}
            onChange={(e) => setManualToken(e.target.value)}
            placeholder="Paste your invitation token here…"
          />
        </div>

        <Button variant="primary" fullWidth loading={submitting} onClick={handleAccept}>
          Accept Invitation
        </Button>

        <p className="mt-4 text-center text-xs text-deep-navy/50">
          Tokens expire 72 hours after they are issued and can only be used once.
        </p>
      </div>
    </div>
  );
}
