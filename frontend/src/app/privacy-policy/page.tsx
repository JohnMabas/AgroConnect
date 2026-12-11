import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPolicyPage() {
  return (
    <main id="main" className="min-h-screen bg-[#F5F7F2] text-[#18324B]">
      <div className="mx-auto max-w-4xl px-5 py-14 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-wider text-[#176B45]">Legal</p>
        <h1 className="mt-2 font-heading text-4xl font-extrabold">Privacy Policy</h1>
        <p className="mt-4 text-sm leading-7 text-[#18324B]/80">
          AgroConnect handles account and marketplace data to provide secure authentication, marketplace, messaging, delivery, and cooperative services.
          We do not sell personal passwords or payment secrets in cookies. Authentication uses secure HTTP-only cookies. For cookie details, see the Cookie Policy.
        </p>
        <p className="mt-4 text-sm leading-7 text-[#18324B]/80">
          For privacy questions, use AgroConnect’s official support/contact channel published on the platform.
        </p>
      </div>
      <SiteFooter />
    </main>
  );
}
