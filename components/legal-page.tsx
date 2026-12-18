import type React from "react"
import { SiteFooter } from "@/components/site-footer"
import { SiteNavbar } from "@/components/site-navbar"

// Company details shown in the Privacy Policy and the Terms & Conditions.
// Replace the bracketed values before going live.
export const LEGAL = {
  company: "[Company legal name]",
  address: "[Registered business address]",
  email: "[contact email]",
  governingLaw: "[country or state]",
}

export type LegalSection = {
  id: string
  title: string
  content: React.ReactNode
}

type LegalPageProps = {
  title: string
  lastUpdated: string
  intro: React.ReactNode
  sections: LegalSection[]
}

// Styles the lists, links and bold text inside intro and section content
const TEXT_CLASS =
  "space-y-4 text-[15px] leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_li+li]:mt-2 [&_a]:underline [&_a]:text-[#165dd3] [&_strong]:font-semibold [&_strong]:text-[#0F172A]"

export function ContactEmail() {
  return <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
}

export default function LegalPage({ title, lastUpdated, intro, sections }: LegalPageProps) {
  return (
    <div className="min-h-screen bg-white">
      <SiteNavbar />

      <main className="mx-auto max-w-3xl px-6 py-12 md:py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.2em]" style={{ color: "#165dd3" }}>Legal</p>
        <h1 className="mt-3 text-3xl font-bold md:text-4xl" style={{ color: "#0F172A" }}>{title}</h1>
        <p className="mt-3 text-sm" style={{ color: "#64748B" }}>Last updated: {lastUpdated}</p>

        <div className={`mt-8 ${TEXT_CLASS}`} style={{ color: "#475569" }}>
          {intro}
        </div>

        <nav aria-label="On this page" className="mt-10 rounded-xl p-5" style={{ background: "#F8FAFC", border: "1px solid #E2E8F0" }}>
          <p className="text-sm font-semibold" style={{ color: "#0F172A" }}>On this page</p>
          <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
            {sections.map((section, i) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="hover:underline" style={{ color: "#165dd3" }}>
                  {i + 1}. {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {sections.map((section, i) => (
          <section key={section.id} id={section.id} className="mt-12 scroll-mt-20">
            <h2 className="text-xl font-semibold" style={{ color: "#0F172A" }}>
              {i + 1}. {section.title}
            </h2>
            <div className={`mt-4 ${TEXT_CLASS}`} style={{ color: "#475569" }}>
              {section.content}
            </div>
          </section>
        ))}
      </main>

      <SiteFooter />
    </div>
  )
}
