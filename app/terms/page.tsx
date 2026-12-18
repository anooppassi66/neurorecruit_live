import type { Metadata } from "next"
import Link from "next/link"
import LegalPage, { ContactEmail, LEGAL, type LegalSection } from "@/components/legal-page"

export const metadata: Metadata = {
  title: "Terms & Conditions – Neurocruit",
  description: "The terms that apply when you use Neurocruit as a job seeker or a recruiter.",
}

const sections: LegalSection[] = [
  {
    id: "eligibility",
    title: "Who can use Neurocruit",
    content: (
      <p>
        You must be at least 16 years old, and old enough to work or hire where you live, to use the Service. If you
        use the Service on behalf of a company, you confirm that you are authorised to accept these Terms for it.
      </p>
    ),
  },
  {
    id: "accounts",
    title: "Your account",
    content: (
      <ul>
        <li>Give accurate information when you sign up, and keep it up to date.</li>
        <li>Keep your password secret. You are responsible for everything that happens under your account.</li>
        <li>Tell us straight away if you think someone else has used your account.</li>
        <li>You may not create an account for someone else or pretend to be someone else.</li>
      </ul>
    ),
  },
  {
    id: "job-seekers",
    title: "Job seekers",
    content: (
      <>
        <p>
          When you add a profile or upload a resume, you confirm that the information is about you, is accurate, and
          that you have the right to share it.
        </p>
        <p>
          By uploading a resume, you ask us to make it and your profile available to recruiters on Neurocruit. For that
          purpose you give us a non-exclusive, worldwide, royalty-free licence to store, copy, process and display your
          resume and profile to recruiters. This licence ends when you delete your resume or your account, except for
          copies we must keep for review or by law, as described in our <Link href="/privacy-policy">Privacy Policy</Link>.
        </p>
        <p>Neurocruit does not guarantee that you will be contacted, interviewed or hired.</p>
      </>
    ),
  },
  {
    id: "recruiters",
    title: "Recruiters",
    content: (
      <>
        <p>If you use Neurocruit to hire, you agree to:</p>
        <ul>
          <li>post only real jobs that you are authorised to fill, and describe them accurately;</li>
          <li>use candidate information only to recruit for those jobs, and not sell, share or publish it;</li>
          <li>contact candidates only about genuine job opportunities;</li>
          <li>follow the laws that apply to you, including employment, anti-discrimination and data protection laws;</li>
          <li>delete candidate information you have copied when you no longer need it for recruiting.</li>
        </ul>
        <p>You are responsible for your own hiring decisions.</p>
      </>
    ),
  },
  {
    id: "ai-matching",
    title: "Automated matching and resume reading",
    content: (
      <p>
        Neurocruit uses automated tools, including AI, to read resumes, fill in profiles and suggest matches. These
        results may be incomplete or wrong. They are suggestions only, and you should check them before relying on
        them. Job seekers should review their profile after each upload.
      </p>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    content: (
      <>
        <p>You must not:</p>
        <ul>
          <li>upload false, misleading, offensive or unlawful content, or content you have no right to share;</li>
          <li>harass, spam or discriminate against other users;</li>
          <li>scrape, copy or collect data from the Service by automated means without our written permission;</li>
          <li>try to access accounts or data that are not yours, or get around our security or usage limits;</li>
          <li>upload viruses or other harmful code, or disrupt the Service;</li>
          <li>copy, change, reverse engineer or resell any part of the Service.</li>
        </ul>
      </>
    ),
  },
  {
    id: "intellectual-property",
    title: "Intellectual property",
    content: (
      <p>
        The Service, including its software, design and the Neurocruit name and logo, belongs to {LEGAL.company} and
        its licensors. These Terms do not give you any rights to them, except to use the Service as these Terms allow.
        You keep ownership of the content you upload.
      </p>
    ),
  },
  {
    id: "fees",
    title: "Fees",
    content: (
      <p>
        Some features may be offered for a fee. If so, we will show you the price and any extra terms before you pay.
      </p>
    ),
  },
  {
    id: "third-parties",
    title: "Third-party links and services",
    content: (
      <p>
        The Service may link to websites or services run by others, such as an employer&apos;s site. We are not
        responsible for their content or practices.
      </p>
    ),
  },
  {
    id: "termination",
    title: "Suspension and termination",
    content: (
      <p>
        You can stop using the Service at any time, and ask us to delete your account by emailing <ContactEmail />. We
        may suspend or close your account, or remove content, if you break these Terms, if the law requires it, or to
        protect other users or the Service. Sections that by their nature should continue, such as those on
        intellectual property, disclaimers and limitation of liability, continue after your account is closed.
      </p>
    ),
  },
  {
    id: "disclaimers",
    title: "Disclaimers",
    content: (
      <p>
        The Service is provided &quot;as is&quot; and &quot;as available&quot;. To the extent the law allows, we make
        no promises about the Service, including that it will be uninterrupted or error-free, or that job postings,
        candidate profiles or matches are accurate. We do not check every job posting or profile, and we are not a party
        to any agreement between job seekers and recruiters.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Limitation of liability",
    content: (
      <p>
        To the extent the law allows, {LEGAL.company} is not liable for any indirect, incidental, special or
        consequential losses, or for loss of profits, data, opportunities or goodwill, arising from your use of the
        Service. Nothing in these Terms limits liability that cannot be limited by law.
      </p>
    ),
  },
  {
    id: "indemnity",
    title: "Indemnity",
    content: (
      <p>
        You agree to compensate {LEGAL.company} for claims, losses and costs (including reasonable legal fees) that
        result from your breach of these Terms or your misuse of the Service.
      </p>
    ),
  },
  {
    id: "governing-law",
    title: "Governing law",
    content: (
      <p>
        These Terms are governed by the laws of {LEGAL.governingLaw}. The courts of {LEGAL.governingLaw} have
        jurisdiction over any dispute, unless the law where you live gives you the right to bring a claim there.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these Terms",
    content: (
      <p>
        We may update these Terms from time to time. When we do, we will change the &quot;Last updated&quot; date above,
        and if the changes are significant we will let you know by email or on the site. If you keep using the Service
        after the changes take effect, you accept the new Terms.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact us",
    content: (
      <>
        <p>If you have questions about these Terms, contact us:</p>
        <p>
          {LEGAL.company}
          <br />
          {LEGAL.address}
          <br />
          Email: <ContactEmail />
        </p>
      </>
    ),
  },
]

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms & Conditions"
      lastUpdated="December 17, 2026"
      intro={
        <>
          <p>
            These Terms &amp; Conditions (&quot;Terms&quot;) apply to your use of the Neurocruit website, the job
            seeker app and the recruiter platform (together, the &quot;Service&quot;), provided by {LEGAL.company}{" "}
            (&quot;Neurocruit&quot;, &quot;we&quot;, &quot;us&quot;).
          </p>
          <p>
            By creating an account or using the Service, you agree to these Terms and to our{" "}
            <Link href="/privacy-policy">Privacy Policy</Link>. If you do not agree, please do not use the Service.
          </p>
        </>
      }
      sections={sections}
    />
  )
}
