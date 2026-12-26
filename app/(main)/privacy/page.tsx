import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Privacy policy for OpenCode Guide. We respect your privacy and only use standard analytics.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
  return (
    <div className="container mx-auto max-w-3xl py-12 px-4">
      <h1 className="text-3xl font-bold mb-8 text-gray-900 dark:text-gray-50">Privacy Policy</h1>
      
      <div className="prose prose-gray dark:prose-invert max-w-none">
        <p className="lead">
          Last updated: December 26, 2026
        </p>

        <p>
          This Privacy Policy describes how OpenCode Guide ("we", "us", or "our") collects, uses, and shares information when you use our website (opencodeguide.com).
        </p>

        <h2>1. Information We Collect</h2>
        <p>
            We do not collect any personal data such as your name, email address, or phone number unless you voluntarily provide it to us (e.g., by contacting us via email).
        </p>

        <h3>Usage Data & Analytics</h3>
        <p>
          We use <strong>Google Analytics</strong> and <strong>Vercel Analytics</strong> to understand how visitors interact with our website. These services may collect:
        </p>
        <ul>
          <li>Your IP address (anonymized where possible)</li>
          <li>Browser type and version</li>
          <li>Pages you visit and time spent on them</li>
          <li>Referring websites</li>
        </ul>
        <p>
            This data is used solely to improve the content and performance of the OpenCode Guide. We do not use this data for advertising profiling or sell it to third parties.
        </p>

        <h2>2. Course purchases</h2>
        <p>
          When you buy a course, payment is processed by <strong>Stripe</strong>. We receive your email
          address, the course and plan you purchased, and the amount paid. We use this information to
          deliver access, send course updates, and process refunds. We never receive or store your full
          card number.
        </p>
        <p>
          If you join a course waitlist, we store the email address you submit together with the course
          you are interested in, and use it only to notify you about that course. You can ask us to
          delete it at any time.
        </p>
        <h2 id="team-kit-interest">3. Team Kit interest list (中文说明见下)</h2>
        <p>
          If you submit the interest form for the independent OpenCode Team Safety Kit, we collect the
          information you choose to provide: your work email address, team size, role, intended
          interest (waitlist or non-binding pre-order interest), optional team or company name,
          optional description of the problem you want to solve, and the consent version you agreed
          to. We use this information only for demand validation, pre-order confirmation, and launch
          updates for that kit. We do not use it for broad marketing campaigns, and we do not sell
          or share it with third parties.
        </p>
        <p>
          The form is processed by our Cloudflare Worker and stored in a Cloudflare D1 table. For this
          list we do not persist raw IP addresses, browser user-agent strings, or payment data. One
          record is kept per email address; repeated submissions from the same address do not create
          additional records. You can ask us to access, correct, or delete your record at any time by
          emailing <a href="mailto:hackerai465@gmail.com">hackerai465@gmail.com</a> from the address
          you submitted. There is no payment at this validation stage.
        </p>

        <h2>4. Cookies</h2>
        <p>
          Our website may use cookies to function correctly (e.g., remembering your theme preference) and for the analytics services mentioned above. You can instruct your browser to refuse all cookies or to indicate when a cookie is being sent.
        </p>

        <h2>5. Third-Party Links</h2>
        <p>
          Our Service contains links to other websites (e.g., GitHub, Anthropic, Ollama) that are not operated by us. If you click on a third-party link, you will be directed to that third party's site. We strongly advise you to review the Privacy Policy of every site you visit.
        </p>

        <h2>6. Changes to This Privacy Policy</h2>
        <p>
          We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last updated" date using the current date.
        </p>

        <h2>7. Contact Us</h2>
        <p>
          If you have any questions about this Privacy Policy, please contact us at: <br />
          Email: hackerai465@gmail.com
        </p>
      </div>
    </div>
  );
}
