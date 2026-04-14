import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../components/Navbar';

const EFFECTIVE_DATE = 'April 14, 2025';
const CONTACT_EMAIL  = 'support@vrillabs.com';

const section = 'mb-10';
const h2      = 'text-[13px] tracking-[0.28em] uppercase text-white/40 mb-4';
const body    = 'text-[14px] text-white/55 leading-relaxed';
const li      = 'flex gap-2 items-start';
const dot     = 'mt-[7px] w-1 h-1 rounded-full bg-white/25 flex-shrink-0';

export default function PrivacyPolicy() {
  return (
    <>
      <Head>
        <title>Privacy Policy — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
        <meta name="robots" content="noindex" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        <main className="pt-36 pb-32 px-6 md:px-16 lg:px-24 max-w-3xl">

          {/* Header */}
          <div className="mb-16">
            <p className="text-[11px] tracking-[0.35em] uppercase text-white/25 mb-4">Legal</p>
            <h1 className="text-4xl font-bold tracking-tight text-white mb-4 leading-tight">
              Privacy Policy
            </h1>
            <p className="text-[12px] text-white/25 tracking-wide">
              Effective {EFFECTIVE_DATE}
            </p>
          </div>

          <div className="border-l border-white/[0.07] pl-8 space-y-10">

            {/* Intro */}
            <div className={section}>
              <p className={body}>
                VRIL Labs ("we", "us", or "our") operates vrillabs.com and the associated lab
                platform. This policy explains what data we collect, how we use it, and the choices
                you have. By using our services you agree to this policy.
              </p>
            </div>

            {/* 1 — Data we collect */}
            <div className={section}>
              <h2 className={h2}>1. Data we collect</h2>
              <ul className="space-y-3 mt-2">
                {[
                  ['Account identifiers', 'Email address or Discord ID used to sign in.'],
                  ['Lab results', 'Bloodwork files (PDF or image) you upload voluntarily for analysis.'],
                  ['Questionnaire answers', 'Age, sex, health goals, and intervention history provided during the test flow.'],
                  ['Payment records', 'Order ID and transaction reference from MoonPay. We never see or store card details, wallet seeds, or full payment credentials.'],
                  ['Usage data', 'Standard server logs (IP address, request path, timestamp) retained for security and debugging.'],
                ].map(([label, desc]) => (
                  <li key={label} className={li}>
                    <span className={dot} />
                    <span className={body}>
                      <span className="text-white/80">{label} — </span>{desc}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 2 — How we use your data */}
            <div className={section}>
              <h2 className={h2}>2. How we use your data</h2>
              <ul className="space-y-3 mt-2">
                {[
                  'Deliver biomarker analysis and personalised protocol reports.',
                  'Authenticate you and maintain your session.',
                  'Process and verify your payment and unlock lab access.',
                  'Send transactional emails (OTP codes, payment confirmation, analysis-ready notifications).',
                  'Detect and prevent fraud or abuse.',
                ].map(item => (
                  <li key={item} className={li}>
                    <span className={dot} />
                    <span className={body}>{item}</span>
                  </li>
                ))}
              </ul>
              <p className={`${body} mt-4`}>
                We do not sell your data. We do not use your bloodwork or health data for
                advertising or profiling.
              </p>
            </div>

            {/* 3 — Third-party services */}
            <div className={section}>
              <h2 className={h2}>3. Third-party services</h2>
              <ul className="space-y-3 mt-2">
                {[
                  ['Anthropic (Claude)', 'Processes uploaded bloodwork files to extract biomarker values. Files are sent over a secure API and not retained by Anthropic beyond the request.'],
                  ['MoonPay', 'Handles payment processing. Subject to MoonPay\'s own privacy policy.'],
                  ['Supabase', 'Stores uploaded files and generated PDF reports in encrypted object storage.'],
                  ['Resend', 'Delivers transactional emails on our behalf.'],
                  ['Discord', 'Optional OAuth login. We receive only your Discord user ID, username, and avatar.'],
                  ['Vercel', 'Hosts the web application. Vercel may log request metadata per their privacy policy.'],
                ].map(([name, desc]) => (
                  <li key={name} className={li}>
                    <span className={dot} />
                    <span className={body}>
                      <span className="text-white/80">{name} — </span>{desc}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 4 — Data retention */}
            <div className={section}>
              <h2 className={h2}>4. Data retention</h2>
              <p className={body}>
                Analysis results and uploaded files are retained indefinitely to support your
                follow-up test history and year-long protocol tracking. You may request deletion
                at any time (see Section 6). Server logs are purged after 90 days.
              </p>
            </div>

            {/* 5 — Security */}
            <div className={section}>
              <h2 className={h2}>5. Security</h2>
              <p className={body}>
                All data is transmitted over HTTPS. Uploaded files are stored in encrypted
                Supabase buckets with private access policies. Passwords are never stored —
                authentication uses one-time codes or OAuth only. Despite our efforts, no system
                is perfectly secure; we encourage you not to upload files containing unnecessary
                personal identifiers.
              </p>
            </div>

            {/* 6 — Your rights */}
            <div className={section}>
              <h2 className={h2}>6. Your rights</h2>
              <p className={body}>
                You may request access to, correction of, or deletion of your personal data at
                any time by emailing{' '}
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="text-white/80 underline underline-offset-2 hover:text-white transition-colors"
                >
                  {CONTACT_EMAIL}
                </a>
                . We will respond within 30 days. Deletion requests will result in the permanent
                removal of your account, analyses, and uploaded files.
              </p>
            </div>

            {/* 7 — Medical disclaimer */}
            <div className={section}>
              <h2 className={h2}>7. Medical disclaimer</h2>
              <p className={body}>
                VRIL Labs does not provide medical advice. All analyses are for informational and
                research purposes only. We are not a healthcare provider. Nothing on this platform
                constitutes a diagnosis or treatment recommendation. Consult a licensed physician
                before making any health decisions.
              </p>
            </div>

            {/* 8 — Changes */}
            <div className={section}>
              <h2 className={h2}>8. Changes to this policy</h2>
              <p className={body}>
                We may update this policy from time to time. Material changes will be noted by
                updating the effective date above. Continued use of the platform after changes
                constitutes acceptance of the revised policy.
              </p>
            </div>

            {/* 9 — Contact */}
            <div className={section}>
              <h2 className={h2}>9. Contact</h2>
              <p className={body}>
                Questions or concerns about this policy? Email us at{' '}
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="text-white/80 underline underline-offset-2 hover:text-white transition-colors"
                >
                  {CONTACT_EMAIL}
                </a>
                .
              </p>
            </div>

          </div>

          {/* Back link */}
          <div className="mt-16">
            <Link
              href="/"
              className="text-[12px] tracking-[0.22em] uppercase text-white/30 hover:text-white/70 transition-colors duration-200"
            >
              ← Back to VRIL Labs
            </Link>
          </div>

        </main>
      </div>
    </>
  );
}
