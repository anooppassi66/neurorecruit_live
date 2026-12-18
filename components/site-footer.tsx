import Link from "next/link";
import Image from "next/image";

// The site's main footer, shared by the landing page and the legal pages
export function SiteFooter() {
  return (
    <footer className="relative z-10 py-10 px-6" style={{ borderTop: "1px solid rgba(0,0,0,0.06)" }}>
      <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Image src="/neurocruit_logo_rectangle.png" alt="Neurocruit" width={250} height={42} className="rounded-sm" />
          {/* <span className="text-sm font-semibold" style={{ color: "#0F172A" }}>
            Neuro<span style={{ color: "#165dd3" }}>cruit</span>
          </span> */}
        </div>
        <div className="flex items-center gap-6 text-xs">
          <Link href="/privacy-policy" className="hover:underline" style={{ color: "#64748B" }}>
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:underline" style={{ color: "#64748B" }}>
            Terms &amp; Conditions
          </Link>
        </div>
        <p className="text-xs" style={{ color: "#94A3B8" }}>
          &copy; {new Date().getFullYear()} Neurocruit. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
