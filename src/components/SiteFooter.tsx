import Link from "next/link";
import { ChildlyLogo } from "./ChildlyLogo";

export function SiteFooter() {
  return (
    <footer className="border-t border-amber-200/80 bg-white">
      <div className="mx-auto max-w-5xl px-4 py-10">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2">
            <ChildlyLogo size="sm" />
            <p className="mt-2.5 max-w-sm text-xs leading-relaxed text-stone-600">
              Intentional, parent-scheduled YouTube Shorts for kids. Zero open
              search, strict channel &amp; blocklist controls, and PIN-locked
              Parent Hub.
            </p>
            <p className="mt-2.5 inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900">
              Support: support@childly.in
            </p>
          </div>

          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400">
              Product
            </p>
            <nav className="mt-3 flex flex-col gap-2 text-xs font-semibold text-stone-600">
              <Link href="/" className="hover:text-amber-700">
                Home
              </Link>
              <Link href="/watch" className="hover:text-amber-700">
                Kids Mode
              </Link>
              <Link href="/parent" className="hover:text-amber-700">
                Parent Hub
              </Link>
              <Link href="/pricing" className="hover:text-amber-700">
                Pricing Plans
              </Link>
            </nav>
          </div>

          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-stone-400">
              Trust &amp; Legal
            </p>
            <nav className="mt-3 flex flex-col gap-2 text-xs font-semibold text-stone-600">
              <Link href="/contact" className="hover:text-amber-700">
                Contact Us
              </Link>
              <Link href="/privacy" className="hover:text-amber-700">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:text-amber-700">
                Terms of Use
              </Link>
              <Link href="/refund-policy" className="hover:text-amber-700">
                Refund Policy
              </Link>
            </nav>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-5 text-[11px] text-stone-500">
          <p>© {new Date().getFullYear()} childly.in • Built for intentional parenting.</p>
          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 font-semibold text-stone-600">
            YouTube Shorts Only
          </span>
        </div>
      </div>
    </footer>
  );
}
