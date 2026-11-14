import { Link } from "wouter";
import { PRELAUNCH_NOTICE } from "@shared/service-status";

export default function ServicesUnavailable() {
  return (
    <section className="max-w-3xl mx-auto p-6 sm:p-10">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 space-y-4">
        <h1 className="text-2xl font-semibold text-[#002366]">Customer services are not active</h1>
        <p className="text-slate-700">{PRELAUNCH_NOTICE}</p>
        <p className="text-slate-700">Transfers, exchanges, funding, live wallet creation and customer identity checks are unavailable. Existing records are retained. Any service will require the relevant registration and operating arrangements before it begins.</p>
        <p className="text-slate-700">For an enquiry, contact <a className="underline" href="mailto:info@amaxglobal.com.au">info@amaxglobal.com.au</a>. Please do not send identity documents, bank details or funds.</p>
        <Link href="/" className="inline-block font-medium underline text-[#002366]">View planned services</Link>
      </div>
    </section>
  );
}
