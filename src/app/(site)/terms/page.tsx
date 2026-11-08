import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/site/legal";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The terms that apply when you use the Youth Council Pakistan website, create an account or submit a form.",
};

const sections: LegalSection[] = [
  {
    id: "acceptance",
    title: "Using this website",
    body: (
      <p>
        By using youthcouncil.pk you agree to these terms and to our <Link href="/privacy">privacy policy</Link>. If you do not agree, please do not use
        the website. If you are under 18, you should have permission from a parent or guardian before creating an account or submitting a form.
      </p>
    ),
  },
  {
    id: "accounts",
    title: "Your account",
    body: (
      <ul>
        <li>Give accurate information and keep it up to date.</li>
        <li>Keep your password private. You are responsible for activity under your account.</li>
        <li>One person, one account. Do not impersonate anyone else.</li>
        <li>We may suspend or close accounts that break these terms or put other users at risk.</li>
      </ul>
    ),
  },
  {
    id: "applications",
    title: "Applications and registrations",
    body: (
      <>
        <p>
          Submitting a membership application, event registration or volunteer form does not guarantee acceptance or a place. Each form explains its
          own requirements, deadlines and capacity. We may close a form early if it reaches capacity.
        </p>
        <p>
          Your application reference confirms that we received your submission. You can follow its status from your account page if you were signed in
          when you applied. We may withdraw an acceptance if information provided is found to be false.
        </p>
      </>
    ),
  },
  {
    id: "conduct",
    title: "Code of conduct",
    body: (
      <>
        <p>YCP members and participants are expected to act with respect, integrity and inclusion — online and at our events. You must not:</p>
        <ul>
          <li>harass, threaten or discriminate against anyone;</li>
          <li>submit false, misleading or offensive content;</li>
          <li>attempt to access accounts, data or parts of the site you are not authorised to use;</li>
          <li>send spam or automated submissions, or interfere with the website’s operation.</li>
        </ul>
      </>
    ),
  },
  {
    id: "content",
    title: "Content and intellectual property",
    body: (
      <p>
        The YCP name, logo, photographs and articles on this website belong to Youth Council Pakistan or their respective authors. You may share links
        and short quotations with credit. Please contact us before reusing images or full articles. Articles by contributors reflect the views of their
        authors, not necessarily those of YCP.
      </p>
    ),
  },
  {
    id: "links",
    title: "External links",
    body: <p>We link to partner and social media websites for convenience. We are not responsible for their content or privacy practices.</p>,
  },
  {
    id: "liability",
    title: "Availability and liability",
    body: (
      <p>
        We work to keep the website accurate and available, but we provide it “as is” and cannot guarantee it will always be error-free or
        uninterrupted. To the extent permitted by law, YCP is not liable for indirect losses arising from use of the website.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes and governing law",
    body: (
      <p>
        We may update these terms; the latest version will always be on this page. These terms are governed by the laws of Pakistan, and disputes are
        subject to the courts of Islamabad.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Terms of use"
      title="The ground rules, in plain language."
      intro="The terms that apply when you browse this website, create an account or submit a form."
      updated="6 November 2026"
      sections={sections}
    />
  );
}
