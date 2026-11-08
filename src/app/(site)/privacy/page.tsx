import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/site/legal";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Youth Council Pakistan collects, uses and protects personal information.",
};

const sections: LegalSection[] = [
  {
    id: "who-we-are",
    title: "Who we are",
    body: (
      <p>
        Youth Council Pakistan (“YCP”, “we”, “us”) is a youth-led organisation based in Islamabad, Pakistan. We are responsible for the personal
        information collected through this website. You can reach us at <a href="mailto:info@youthcouncil.pk">info@youthcouncil.pk</a>.
      </p>
    ),
  },
  {
    id: "what-we-collect",
    title: "Information we collect",
    body: (
      <>
        <p>We only collect information you choose to give us, or that is needed to run the website securely:</p>
        <ul>
          <li><strong>Accounts</strong> — your name, email address and password (stored only as a secure hash by our authentication provider), plus any optional profile details you add such as phone number, city, short bio or photo.</li>
          <li><strong>Membership and registration forms</strong> — the answers you submit, which may include contact details, date of birth, education or employment, interests, and motivation statements.</li>
          <li><strong>Newsletter</strong> — your email address and, optionally, your name.</li>
          <li><strong>Contact messages</strong> — your name, email, optional phone number, and your message.</li>
          <li><strong>Technical data</strong> — basic logs (such as IP address and browser type) kept by our hosting and database providers for security, and an anonymous view count on blog posts. We do not use advertising trackers.</li>
        </ul>
      </>
    ),
  },
  {
    id: "how-we-use",
    title: "How we use your information",
    body: (
      <ul>
        <li>To review and respond to membership applications, event registrations and volunteer sign-ups.</li>
        <li>To contact you about your application, an event you registered for, or a message you sent us.</li>
        <li>To send our newsletter, if you subscribed. Every newsletter explains how to unsubscribe.</li>
        <li>To manage your account and let you track the status of your applications.</li>
        <li>To keep the website secure, prevent abuse and keep an audit trail of staff actions.</li>
        <li>To produce anonymous, aggregated statistics (for example, the number of applications per event).</li>
      </ul>
    ),
  },
  {
    id: "legal-basis",
    title: "Why we are allowed to use it",
    body: (
      <p>
        We process your information because you asked us to (for example, by submitting an application or subscribing), because it is necessary to
        provide a service you requested, with your consent (which you can withdraw at any time), or because we have a legitimate interest in running
        a safe and effective organisation. If you are under 18, please make sure a parent or guardian is aware of your application.
      </p>
    ),
  },
  {
    id: "sharing",
    title: "Who can see it",
    body: (
      <>
        <p>
          Access inside YCP is limited by role. For example, only administrators and the registration team can see application answers, and only
          administrators and the marketing team can see newsletter subscribers and contact messages.
        </p>
        <p>
          We use trusted service providers to run the website: Supabase (database, authentication and file storage) and our website hosting provider.
          They process data on our behalf and may store it outside Pakistan with appropriate safeguards. We do not sell your personal information,
          and we only share it with event partners when you have been told so on the relevant form or have agreed to it.
        </p>
      </>
    ),
  },
  {
    id: "retention",
    title: "How long we keep it",
    body: (
      <ul>
        <li>Applications and registrations: up to 3 years after the related program or event, then deleted or anonymised.</li>
        <li>Membership records: for as long as you are a member, and up to 2 years afterwards.</li>
        <li>Newsletter: until you unsubscribe.</li>
        <li>Contact messages: up to 2 years after the conversation ends.</li>
        <li>Accounts: until you ask us to delete your account.</li>
      </ul>
    ),
  },
  {
    id: "your-rights",
    title: "Your rights",
    body: (
      <>
        <p>You can ask us to:</p>
        <ul>
          <li>give you a copy of the personal information we hold about you;</li>
          <li>correct information that is wrong or incomplete (you can also edit your profile from your account page);</li>
          <li>delete your information, or your account;</li>
          <li>stop sending you the newsletter or other messages.</li>
        </ul>
        <p>Email <a href="mailto:info@youthcouncil.pk">info@youthcouncil.pk</a> from the address linked to your data. We aim to respond within 30 days.</p>
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        Data is encrypted in transit (HTTPS). Database access is restricted with row-level security so each staff role can only read the records it
        needs, and staff actions are logged. No system is perfectly secure; please use a strong, unique password for your account and tell us
        straight away if you think it has been compromised.
      </p>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and local storage",
    body: (
      <p>
        We do not use advertising or analytics cookies. Your browser’s local storage is used to keep you signed in and to remember small preferences,
        such as dismissing an announcement. Clearing your browser data removes them.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: <p>We may update this policy from time to time. Significant changes will be highlighted on this page, with the date of the latest update.</p>,
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy policy"
      title="Your information, handled with care."
      intro="What we collect, why we collect it, who can see it, and the choices you have."
      updated="6 November 2026"
      sections={sections}
    />
  );
}
