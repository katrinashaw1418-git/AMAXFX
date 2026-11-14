import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Coins, ArrowLeft } from "lucide-react";

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen text-white" style={{ background: "#07111f" }}>
      <header className="backdrop-blur sticky top-0 z-50" style={{ background: "rgba(7,17,31,0.97)", borderBottom: "1px solid #152e4a" }}>
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/">
            <div className="flex items-center gap-3 cursor-pointer">
              <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center">
                <Coins className="w-4 h-4 text-slate-900" />
              </div>
              <span className="text-lg font-bold text-white">AMAX</span>
            </div>
          </Link>
          <Link href="/">
            <Button variant="outline" size="sm" className="text-white hover:text-white hover:bg-[#152e4a]" style={{ borderColor: "#1d3a55", background: "transparent" }}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-16">
        <h1 className="text-4xl font-bold mb-2">Privacy Policy</h1>
        <p className="text-sm mb-10 text-white/60">Last updated: 14 November 2026</p>

        <div className="space-y-8 leading-relaxed text-white/80">
          <div className="rounded-lg p-5 text-sm" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", color: "#ffffff" }}>
            AMAX is in pre-launch and does not provide customer financial services. Registering interest does not create a service account. Please provide only your name, email and service of interest; do not send a password, identity documents, bank details or funds. The information provided here describes pre-launch enquiries and existing records. Before customer onboarding begins, AMAX will provide the applicable privacy information for that service.
          </div>

          {[
            { title: "1. Introduction", body: <>AMAX ("we", "our", "us") is committed to protecting the privacy and personal information of our customers and users. This Privacy Policy describes how we collect, use, store, and disclose personal information in connection with the AMAX platform, in accordance with the <em>Privacy Act 1988</em> (Cth) and the Australian Privacy Principles (APPs).</> },
            { title: "2. Information Handled Before Launch", body: <>We receive the contact details and service interests you choose to provide in an enquiry or launch-update request. Website technical and security records may include IP address, browser information and session logs. Existing account and security records are retained; registering interest does not initiate new customer identity verification or financial processing. Future customer onboarding may require identity, contact and financial information, but the relevant collection and privacy information will be provided before that begins.</> },
            { title: "3. How We Use Your Information", body: <>We use enquiry information to respond to you or provide the launch updates you request. Existing records and technical information support account access, security, recordkeeping and legal obligations. A pre-launch enquiry does not authorise a financial transaction or complete KYC.</> },
            { title: "4. Disclosure of Information", body: <>Information may be handled by the services supporting our website, communications and security, or disclosed where required by law. The proposed future identity-verification, payment and exchange arrangements do not by themselves mean that those providers receive pre-launch enquiry data. Service-specific privacy information will be supplied before future customer onboarding.</> },
            { title: "5. Data Security", body: <>We use security measures including encrypted connections, access controls and audit logging to protect personal information from unauthorised access, disclosure or misuse.</> },
            { title: "6. Contact", body: <>For privacy-related enquiries, please contact us at <a href="mailto:info@amaxglobal.com.au" className="text-white underline hover:text-white/70">info@amaxglobal.com.au</a>.</> },
          ].map(({ title, body }) => (
            <section key={title}>
              <h2 className="text-xl font-semibold text-white mb-3">{title}</h2>
              <div>{body}</div>
            </section>
          ))}
        </div>
      </main>

      <footer className="py-6 mt-16" style={{ borderTop: "1px solid #152e4a" }}>
        <div className="max-w-4xl mx-auto px-6 text-center text-xs text-white/70">
          © {new Date().getFullYear()} AMAX GLOBAL Pty Ltd. ABN 54 690 827 608. AUSTRAC registration applications under assessment; not yet providing services.
        </div>
      </footer>
    </div>
  );
}
