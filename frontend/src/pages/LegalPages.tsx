
import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import Brand from '../components/Brand';

function LegalLayout({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="legal-page">
      <header className="legal-nav">
        <Link to="/"><Brand /></Link>
        <Link to="/" className="legal-back">
          <ArrowLeft size={16} /> Back to home
        </Link>
      </header>

      <main className="legal-content">
        <span className="eyebrow">SKILLSPAN · LEGAL</span>
        <h1>{title}</h1>
        <p className="legal-updated">Last updated: {updated}</p>

        {children}

        <div className="legal-bottom">
          <Link to="/terms">Terms &amp; Conditions</Link>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/cookies">Cookie Policy</Link>
        </div>
      </main>
    </div>
  );
}

export function TermsPage() {
  return (
    <LegalLayout title="Terms & Conditions" updated="30 December 2026">
      <p>These terms describe the conditions for accessing and using Skillspan. By using the website, you agree to these terms. If you do not agree, please do not use the service.</p>

      <h2>1. About Skillspan</h2>
      <p>Skillspan is a career-readiness platform designed to help users review their skills against career roles and organise learning activities. Features and availability may change as the platform develops.</p>

      <h2>2. Your account</h2>
      <p>You are responsible for providing accurate account information, keeping your sign-in credentials secure, and activity performed through your account. Notify the platform team if you believe your account has been accessed without permission.</p>

      <h2>3. Acceptable use</h2>
      <p>Do not misuse the service, attempt to access another person's account or data, interfere with platform security, upload unlawful or harmful material, or use the service in a way that disrupts other users.</p>

      <h2>4. Career information and recommendations</h2>
      <p>Skill matches, extracted skills, recommendations, and learning roadmaps are intended as informational support. They are not guarantees of employment, qualifications, or career outcomes. Review results carefully and use your own judgement.</p>

      <h2>5. Your content</h2>
      <p>You remain responsible for the resumes, job descriptions, and other content you submit. Only upload material you are authorised to share. Do not submit confidential information belonging to another person without permission.</p>

      <h2>6. Availability and changes</h2>
      <p>We may update, suspend, or discontinue parts of the service for maintenance, security, or product changes. We will take reasonable steps to keep the service available, but uninterrupted access is not guaranteed.</p>

      <h2>7. Limitation</h2>
      <p>To the extent permitted by applicable law, Skillspan is provided on an “as available” basis. These terms do not exclude rights or remedies that cannot legally be excluded.</p>

      <h2>8. Contact</h2>
      <p>For questions about these terms, contact the Skillspan team through the contact channel provided on the website.</p>
    </LegalLayout>
  );
}

export function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy" updated="30 December 2026">
      <p>This policy explains the types of information Skillspan may process when you use the platform and how that information is intended to be handled.</p>

      <h2>1. Information you provide</h2>
      <p>This may include your name, email address, account details, career preferences, resumes, job descriptions, skill assessments, learning activity, and messages or feedback you submit.</p>

      <h2>2. How information is used</h2>
      <p>Information may be used to create and secure your account, process resume and job-role information, generate skill comparisons and learning suggestions, maintain analysis history, provide support, and improve the platform.</p>

      <h2>3. Resume and career data</h2>
      <p>Resumes and career information can contain personal details. Only upload documents you intend to use with Skillspan. Avoid including information that is not needed for your career analysis.</p>

      <h2>4. Sharing</h2>
      <p>Information should only be shared with service providers or authorised administrators where needed to operate, secure, or support the platform, or where required by law. The production implementation should document its actual providers and sharing practices here.</p>

      <h2>5. Security and retention</h2>
      <p>Reasonable safeguards should be used to protect personal information. Data should be retained only for as long as needed for the stated purposes or applicable legal requirements. No online service can guarantee absolute security.</p>

      <h2>6. Your choices</h2>
      <p>Depending on applicable law and the platform's deployed capabilities, you may request access, correction, deletion, or a copy of your personal information. You may also manage optional cookies through cookie preferences.</p>

      <h2>7. Children</h2>
      <p>Skillspan is intended for people using career-development services. Do not create an account or submit personal information if you are not permitted to use the service under applicable law.</p>

      <h2>8. Updates and contact</h2>
      <p>This policy may be updated as the product and its data practices evolve. Contact the Skillspan team with privacy questions or requests.</p>
    </LegalLayout>
  );
}

export function CookiesPage() {
  return (
    <LegalLayout title="Cookie Policy" updated="30 December 2026">
      <p>This policy explains how Skillspan uses cookies and similar browser storage technologies.</p>

      <h2>1. What are cookies?</h2>
      <p>Cookies are small pieces of information stored by your browser. Similar technologies, such as local storage, can remember settings on your device.</p>

      <h2>2. Categories</h2>
      <p><b>Necessary:</b> Support core functions such as security, navigation, and remembering your cookie choices. These cannot be switched off in the preference panel.</p>

      <p><b>Analytics:</b> If enabled and implemented, help us understand visits and feature usage so we can improve the product.</p>

      <p><b>Marketing:</b> If enabled and implemented, may help measure promotional campaigns or tailor marketing content.</p>

      <h2>3. Manage your choices</h2>
      <p>When the cookie notice appears, you can accept all optional cookies, reject optional cookies, or open preferences to choose analytics and marketing separately. You can revisit your choice using the cookie preferences control when available.</p>

      <h2>4. Browser controls</h2>
      <p>You can also clear or block cookies through your browser settings. Blocking necessary storage may affect website functionality.</p>

      <h2>5. Changes</h2>
      <p>We may update this policy when our use of cookies or similar technologies changes. The current version will be published on this page.</p>
    </LegalLayout>
  );
}
