import { Link } from "react-router-dom";
import { ArrowLeft, Check } from "lucide-react";
import Logo from "./Logo";

const points = [
  "Book verified plumbers, doctors, tutors and more",
  "Pay safely from your Sahulat Wallet, never charged twice",
  "Track every booking live, from request to completion",
];

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative top-0 hidden h-screen flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-500/20 via-navy-800 to-black p-12 text-white border-r border-white/10 lg:sticky lg:flex">
        <Logo light className="relative z-10" />

        <div className="relative z-10">
          <h2 className="max-w-md text-4xl font-extrabold leading-tight tracking-tight">
            One app for everyday services.
          </h2>
          <ul className="mt-8 space-y-4">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3 text-navy-100">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-brand-500 text-black">
                  <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-sm text-navy-100/70">FemHack 2026 · Sahulat platform demo.</p>

        {/* Theme mein corners square hain, is liye yeh ghoomta nahi: ghoomta square text ke upar aa jata tha */}
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -right-24 z-0 size-56 border-[28px] border-brand-500/70 shadow-[0_0_80px_rgb(200_245_60/0.25)]" />
      </aside>

      <main className="flex flex-col bg-surface">
        <div className="flex items-center justify-between px-6 pt-6 sm:px-10">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-heading">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to website
          </Link>
          <Logo className="lg:hidden" />
        </div>

        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-6 py-10 sm:px-0">
          <h1 className="text-3xl font-extrabold tracking-tight text-heading">{title}</h1>
          <p className="mt-2 text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
