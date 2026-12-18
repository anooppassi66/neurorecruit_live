import type { Metadata } from "next"
import Link from "next/link"
import LegalPage, { ContactEmail, LEGAL, type LegalSection } from "@/components/legal-page"

export const metadata: Metadata = {
  title: "Privacy Policy – Neurocruit",
  description: "How Neurocruit collects, uses, shares and protects your personal information.",
}

const sections: LegalSection[] = [
  {
    id: "information-we-collect",
    title: "Information we collect",
    content: (
      <>
        <p><strong>Information you give us.</strong></p>
        <ul>
          <li><strong>Account details:</strong> your name, email address and password. We store your password only in hashed form, so we cannot read it.</li>
          <li><strong>Profile details:</strong> what you add to your profile, such as your headline, location, phone number, date of birth, nationality, LinkedIn and portfolio links, professional summary, languages, skills, work experience, education, projects and job preferences (desired role, expected salary, preferred locations and availability).</li>
          <li><strong>Your resume:</strong> the file you upload and the information in it.</li>
          <li><strong>Recruiter details:</strong> if you use Neurocruit as a recruiter, your name, email address, contact details and the jobs you post.</li>
          <li><strong>Messages to us:</strong> anything you send when you contact us.</li>
        </ul>
        <p><strong>Information collected automatically.</strong></p>
        <ul>
          <li><strong>Usage and device data:</strong> your IP address, browser and device type, and the pages you visit. Our servers log this, and we use Vercel Web Analytics, which counts page visits without using cookies.</li>
          <li><strong>Local storage:</strong> to keep you signed in, we save a sign-in token and basic account details in your browser&apos;s local storage. They are removed when you sign out. We do not use advertising or tracking cookies.</li>
        </ul>
      </>
    ),
  },
  {
    id: "how-we-use-information",
    title: "How we use your information",
    content: (
      <>
        <p>We use your information to:</p>
        <ul>
          <li>create and manage your account and keep you signed in;</li>
          <li>read your resume automatically and fill in your profile from it;</li>
          <li>match you with jobs and show you how well you fit them;</li>
          <li>make your profile and resume available to recruiters (see the next section);</li>
          <li>send you service emails, such as verification codes and password reset codes;</li>
          <li>keep Neurocruit secure and prevent fraud and misuse;</li>
          <li>understand how Neurocruit is used, fix problems and improve the service;</li>
          <li>meet our legal obligations.</li>
        </ul>
        <p>We do not sell your personal information.</p>
      </>
    ),
  },
  {
    id: "sharing-with-recruiters",
    title: "How your resume is shared with recruiters",
    content: (
      <>
        <p>
          Neurocruit connects job seekers with recruiters. When you upload a resume, we send it to the Neurocruit
          recruiter platform, where it is read automatically and added to our talent pool. Recruiters registered on
          Neurocruit can then search the talent pool and view your resume and profile details.
        </p>
        <p>
          When you upload a new resume, it replaces the previous one. When you delete your resume, we remove it from
          the talent pool so recruiters can no longer find it. In some cases we keep a copy, hidden from recruiters,
          for a limited time so our team can review it, for example to resolve a suspected duplicate or misuse.
        </p>
        <p>
          Recruiters decide for themselves whom to contact, interview or hire. A recruiter who downloads or copies your
          details is responsible for how they use them.
        </p>
      </>
    ),
  },
  {
    id: "automated-processing",
    title: "Automated processing and AI",
    content: (
      <>
        <p>
          We use automated tools, including AI, to read resumes, fill in profile fields and suggest matches between
          candidates and jobs. These results can contain mistakes, so please check your profile after uploading a
          resume and correct anything that is wrong.
        </p>
        <p>
          Matches are suggestions to help candidates and recruiters find each other. Neurocruit does not make hiring
          decisions.
        </p>
      </>
    ),
  },
  {
    id: "service-providers",
    title: "Service providers and other disclosures",
    content: (
      <>
        <p>We share personal information with companies that run parts of Neurocruit for us, only as they need it to do so:</p>
        <ul>
          <li><strong>Cloud hosting and storage:</strong> providers such as Amazon Web Services and Vercel host the Service and store its data, including resume files.</li>
          <li><strong>Email delivery:</strong> a provider that sends our verification and password reset emails.</li>
          <li><strong>AI services:</strong> providers that read resumes on our behalf.</li>
        </ul>
        <p>We may also disclose information:</p>
        <ul>
          <li>when the law requires it, or to protect the rights, property or safety of our users, the public or Neurocruit;</li>
          <li>as part of a merger, acquisition, financing or sale of all or part of our business;</li>
          <li>with your consent.</li>
        </ul>
      </>
    ),
  },
  {
    id: "retention",
    title: "How long we keep your information",
    content: (
      <p>
        We keep your account and profile while your account is open. You can delete your resume at any time from the
        Resume page. When you ask us to delete your account, we delete or anonymise your personal information unless
        the law requires us to keep it longer. Verification and password reset codes expire after a few minutes.
      </p>
    ),
  },
  {
    id: "security",
    title: "Security",
    content: (
      <p>
        We protect your information with technical and organisational measures, including encrypted connections,
        hashed passwords and access controls. No system is completely secure, so we cannot guarantee the security of
        your information. If you think your account has been compromised, change your password and contact us.
      </p>
    ),
  },
  {
    id: "your-rights",
    title: "Your rights and choices",
    content: (
      <>
        <p>Depending on where you live, you may have the right to:</p>
        <ul>
          <li>access the personal information we hold about you and get a copy of it;</li>
          <li>correct information that is wrong or incomplete;</li>
          <li>delete your information;</li>
          <li>object to or restrict how we use your information;</li>
          <li>withdraw your consent, where we rely on it;</li>
          <li>complain to your local data protection authority.</li>
        </ul>
        <p>
          You can edit your profile and upload or delete your resume yourself at any time. For anything else, including
          deleting your account, email us at <ContactEmail />. We may need to confirm your identity before acting on
          your request.
        </p>
      </>
    ),
  },
  {
    id: "international-transfers",
    title: "International transfers",
    content: (
      <p>
        Our service providers may store and process your information in countries other than the one you live in,
        including the United States. Where the law requires it, we use appropriate safeguards for these transfers.
      </p>
    ),
  },
  {
    id: "children",
    title: "Children",
    content: (
      <p>
        Neurocruit is not intended for anyone under 16, and we do not knowingly collect personal information from
        them. If you believe a child has given us personal information, contact us and we will delete it.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    content: (
      <p>
        We may update this policy from time to time. When we do, we will change the &quot;Last updated&quot; date
        above, and if the changes are significant we will let you know by email or on the site.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact us",
    content: (
      <>
        <p>If you have questions about this policy or how we handle your information, contact us:</p>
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

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      lastUpdated="December 17, 2026"
      intro={
        <>
          <p>
            This Privacy Policy explains how {LEGAL.company} (&quot;Neurocruit&quot;, &quot;we&quot;, &quot;us&quot;)
            collects, uses, shares and protects personal information when you use the Neurocruit website, the job
            seeker app and the recruiter platform (together, the &quot;Service&quot;).
          </p>
          <p>
            By using the Service, you agree to this policy and to our{" "}
            <Link href="/terms">Terms &amp; Conditions</Link>. If you do not agree, please do not use the Service.
          </p>
        </>
      }
      sections={sections}
    />
  )
}
