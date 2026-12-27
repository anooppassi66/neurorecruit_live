"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, X } from "lucide-react";

// The site's main navbar, shared by the landing page and the legal pages
export function SiteNavbar() {
  const [open, setOpen] = useState(false);
  return (
    <nav className="sticky top-0 z-50 mx-auto max-w-6xl" style={{ animation: "fade-in 0.6s ease-out" }}>
      <div className="mx-4 flex flex-wrap items-center justify-between rounded-2xl px-6"
        style={{
          background: "#165dd3",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          border: "1px solid rgba(0,0,0,0.06)",
          boxShadow: "0 4px 24px rgba(0,0,0,0.06)",
        }}>
        <Link href="/" className="flex items-center gap-3 cursor-pointer">
          <Image src="/neurocruit_logo_rectangle.png" alt="Neurocruit" width={250} height={42} className="rounded w-[180px] md:w-[250px]" />
          {/* <span className="text-xl font-bold tracking-tight" style={{ color: "#0F172A" }}>
            Neuro<span style={{ color: "#165dd3" }}>cruit</span>
          </span> */}
        </Link>
        {/* On small screens the links collapse behind this toggle */}
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="site-menu"
          aria-label={open ? "Close menu" : "Open menu"} className="md:hidden -mr-2 p-2 text-white">
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
        <div id="site-menu" onClick={() => setOpen(false)}
          className={`${open ? "flex" : "hidden"} w-full flex-col gap-1 border-t border-white/20 py-2 md:flex md:w-auto md:flex-row md:items-center md:gap-3 md:border-0 md:py-0`}>
          <Link href="https://recruit.neurocruit.ai/signup"
            className="px-5 py-2 rounded-xl text-sm font-medium cursor-pointer transition-colors duration-200 hover:opacity-80"
            style={{ color: "#fff" }}>
            RECRUITER LOGIN
          </Link>
          {/* <Link href="https://recruit.neurocruit.ai/signup"
            className="px-5 py-2 rounded-xl text-sm font-medium cursor-pointer transition-colors duration-200 hover:opacity-80"
            style={{ color: "#059669" }}>
            New Hire
          </Link> */}
          <Link href="/login"
            className="px-5 py-2 rounded-xl text-sm font-medium cursor-pointer transition-colors duration-200 hover:opacity-80"
            style={{ color: "#fff" }}>
            JOBSEEKER LOGIN
          </Link>
          {/* <Link href="/join-now"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer transition-all duration-300 hover:shadow-[0_0_30px_rgba(124,58,237,0.4)]"
            style={{
              background: "#155dfc",
              boxShadow: "0 2px 12px rgba(124,58,237,0.25)",
            }}>
            Get Started
          </Link> */}
        </div>
      </div>
    </nav>
  );
}
