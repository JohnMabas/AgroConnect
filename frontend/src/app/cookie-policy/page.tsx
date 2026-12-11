import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { CookieSettingsButton } from "@/components/cookie-settings-button";

export const metadata: Metadata = { title: "Cookie Policy" };

const rows = [
  ["access_token", "Keeps you signed in (HTTP-only auth session cookie).", "Strictly necessary", "AgroConnect", "Short-lived (matches access token expiry)"],
  ["refresh_token", "Renews your session securely (HTTP-only, auth path).", "Strictly necessary", "AgroConnect", "Up to refresh token expiry (e.g. 7 days)"],
  ["agroconnect_cookie_consent_v1", "Stores your cookie consent choices.", "Strictly necessary", "AgroConnect (browser storage)", "Until you change it or policy version changes"],
  ["(optional analytics/marketing cookies)", "Loaded only after you consent to the relevant category.", "Analytics/Marketing", "Not enabled by default", "Depends on provider (none configured)"],
];

export default function CookiePolicyPage() {
  return (
    <main id="main" className="min-h-screen bg-[#F5F7F2] text-[#18324B]">
      <div className="mx-auto max-w-4xl px-5 py-14 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-wider text-[#176B45]">Legal</p>
        <h1 className="mt-2 font-heading text-4xl font-extrabold">Cookie Policy</h1>
        <p className="mt-4 text-[#18324B]/75">This policy explains how AgroConnect uses cookies and similar technologies.</p>

        <div className="mt-8 space-y-6 text-sm leading-7 text-[#18324B]/80">
          <section><h2 className="font-heading text-lg font-bold text-[#18324B]">1. What cookies are</h2><p>Cookies are small text values stored by your browser or sent by our server to help a website function and remember information about your visit.</p></section>
          <section><h2 className="font-heading text-lg font-bold text-[#18324B]">2. Why AgroConnect uses cookies</h2><p>We use strictly necessary cookies to keep accounts secure, maintain sessions, and protect the platform. With your permission, we may use optional cookies to improve experience and understand usage.</p></section>
          <section><h2 className="font-heading text-lg font-bold text-[#18324B]">3. Strictly necessary cookies</h2><p>Required for authentication, secure sessions, security protections, consent preference storage, and essential application functionality. These cannot be disabled through the consent interface.</p></section>
          <section><h2 className="font-heading text-lg font-bold text-[#18324B]">4. Functional cookies</h2><p>Optional cookies that remember non-sensitive preferences (such as interface settings). Enabled only if you allow them.</p></section>
          <section><h2 className="font-heading text-lg font-bold text-[#18324B]">5. Analytics cookies</h2><p>Optional cookies that help us understand website usage and improve AgroConnect. Analytics scripts do not load before consent. No third-party analytics provider is currently configured by default.</p></section>
          <section><h2 className="font-heading text-lg font-bold text-[#18324B]">6. Marketing cookies</h2><p>Optional cookies for advertising/campaign measurement. Marketing scripts do not load before consent. No marketing/advertising provider is currently configured by default.</p></section>
          <section><h2 className="font-heading text-lg font-bold text-[#18324B]">7. Authentication and session cookies</h2><p>AgroConnect uses secure HTTP-only cookies for authentication sessions. These cookies are not readable by JavaScript and are used to verify your signed-in session and refresh it securely.</p></section>
          <section><h2 className="font-heading text-lg font-bold text-[#18324B]">8. Duration</h2><p>Session cookies may expire when your session ends; authentication cookies last for their configured security lifetime; consent preferences remain until changed or the policy version changes.</p></section>
          <section><h2 className="font-heading text-lg font-bold text-[#18324B]">9. First-party and third-party cookies</h2><p>AgroConnect currently uses first-party cookies/storage for core functionality and consent. Third-party analytics/marketing cookies will only be used if such providers are integrated and you consent.</p></section>
          <section><h2 className="font-heading text-lg font-bold text-[#18324B]">10. Manage preferences</h2><p>You can accept all, reject optional, or customize categories now: <CookieSettingsButton className="font-semibold text-[#176B45] underline" />. You can also reopen Cookie Settings from the website footer.</p></section>
          <section><h2 className="font-heading text-lg font-bold text-[#18324B]">11. Withdraw consent</h2><p>You can withdraw optional consent at any time via Cookie Settings. Strictly necessary authentication/security cookies remain active while you use signed-in features.</p></section>
          <section><h2 className="font-heading text-lg font-bold text-[#18324B]">12. Contact</h2><p>For privacy questions, use AgroConnect’s official support/contact channel published on the platform. (No contact details are invented here.)</p></section>
        </div>

        <div className="mt-10 overflow-x-auto rounded-2xl border border-[#18324B]/10 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-[#F5F7F2] text-[#18324B]"><tr><th className="px-4 py-3">Cookie name</th><th className="px-4 py-3">Purpose</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3">Duration</th></tr></thead>
            <tbody>
              {rows.map((r) => (<tr key={r[0]} className="border-t border-[#18324B]/10 align-top"><td className="px-4 py-3 font-medium">{r[0]}</td><td className="px-4 py-3">{r[1]}</td><td className="px-4 py-3">{r[2]}</td><td className="px-4 py-3">{r[3]}</td><td className="px-4 py-3">{r[4]}</td></tr>))}
            </tbody>
          </table>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
