import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-amber-200/70 bg-white/70 py-6">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-stone-500">
        <p>
          <strong className="text-stone-800">childly</strong> (childly.in) —
          Parent-controlled YouTube Shorts for Kids.
        </p>
        <nav className="flex flex-wrap items-center gap-4 font-semibold">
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
            Pricing
          </Link>
          <Link href="/privacy" className="hover:text-amber-700">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-amber-700">
            Terms
          </Link>
          <Link href="/refund-policy" className="hover:text-amber-700">
            Refund Policy
          </Link>
          <Link href="/contact" className="hover:text-amber-700">
            Contact
          </Link>
        </nav>
      </div>
    </footer>
  );
}
