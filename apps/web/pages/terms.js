import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../components/Navbar';

const EFFECTIVE_DATE = 'April 15, 2026';
const CONTACT_EMAIL  = 'legal@vrillabs.com';

// ── Section helpers ───────────────────────────────────────────────────────────

function Section({ title, children }) {
  return (
    <section style={{ marginBottom: 48 }}>
      <h2 style={{
        fontSize: 10, fontWeight: 700, letterSpacing: '0.28em',
        textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)',
        marginBottom: 16, paddingBottom: 12,
        borderBottom: '1px solid rgba(255,255,255,0.07)',
      }}>
        {title}
      </h2>
      <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', lineHeight: 1.85 }}>
        {children}
      </div>
    </section>
  );
}

function P({ children, style }) {
  return <p style={{ marginBottom: 14, ...style }}>{children}</p>;
}

function Ul({ items }) {
  return (
    <ul style={{ paddingLeft: 0, listStyle: 'none', marginBottom: 14 }}>
      {items.map((item, i) => (
        <li key={i} style={{ display: 'flex', gap: 10, marginBottom: 8 }}>
          <span style={{ color: 'rgba(255,255,255,0.2)', flexShrink: 0, marginTop: 1 }}>—</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function TermsPage() {
  return (
    <>
      <Head>
        <title>Terms of Service — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        <main style={{
          paddingTop: 108, paddingBottom: 96,
          paddingLeft: 32, paddingRight: 32,
          maxWidth: 740, margin: '0 auto',
        }}>

          {/* Header */}
          <div style={{ marginBottom: 56 }}>
            <p style={{
              fontSize: 10, letterSpacing: '0.35em', textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.25)', marginBottom: 12,
            }}>
              Legal
            </p>
            <h1 style={{
              fontSize: 32, fontWeight: 700, color: '#fff',
              letterSpacing: '-0.02em', marginBottom: 16, lineHeight: 1.2,
            }}>
              Terms of Service
            </h1>
            <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.22)', fontFamily: 'monospace' }}>
              Effective date: {EFFECTIVE_DATE}
            </p>
          </div>

          {/* Intro */}
          <Section title="Agreement">
            <P>
              These Terms of Service ("Terms") govern your access to and use of the services,
              website, and products provided by VRIL Labs ("VRIL Labs", "we", "us", or "our"),
              accessible at vrillabs.com (the "Platform"). By accessing or using the Platform in
              any way, you agree to be bound by these Terms in full. If you do not agree, you must
              not use the Platform.
            </P>
            <P>
              We reserve the right to update these Terms at any time. Continued use of the Platform
              following notice of changes constitutes acceptance of the revised Terms. The effective
              date at the top of this page will reflect the most recent update.
            </P>
          </Section>

          <Section title="Services">
            <P>
              VRIL Labs provides an information and research platform that includes:
            </P>
            <Ul items={[
              'Biomarker analysis reports generated from user-submitted lab results',
              'Personalised health and supplementation protocol recommendations',
              'Educational content related to precision medicine, peptides, and biohacking',
              'A dashboard for tracking historical submissions and follow-up analyses',
            ]} />
            <P>
              All analysis and protocol recommendations provided by VRIL Labs are generated for
              informational and research purposes only. They do not constitute medical advice,
              diagnosis, or treatment. VRIL Labs is not a licensed medical provider, clinic,
              or pharmacy.
            </P>
          </Section>

          <Section title="Not Medical Advice">
            <P style={{ color: 'rgba(255,255,255,0.65)' }}>
              <strong style={{ color: '#fff' }}>VRIL Labs is not a medical service.</strong> Nothing
              on the Platform should be interpreted as medical advice, a clinical recommendation,
              or a substitute for consultation with a licensed healthcare professional.
            </P>
            <P>
              Biomarker results and protocol recommendations are informational outputs intended to
              supplement — not replace — professional medical evaluation. You are solely responsible
              for any decisions made based on information received through the Platform. Always
              consult a qualified physician or healthcare provider before starting, stopping, or
              modifying any health, supplement, or pharmaceutical regimen.
            </P>
            <P>
              VRIL Labs expressly disclaims any liability for health outcomes arising from use or
              misuse of information provided through the Platform.
            </P>
          </Section>

          <Section title="Eligibility">
            <P>
              You must be at least 18 years of age to use the Platform. By using the Platform, you
              represent and warrant that:
            </P>
            <Ul items={[
              'You are at least 18 years old',
              'You have the legal capacity to enter into a binding agreement',
              'You are not located in a jurisdiction where use of the Platform is prohibited by law',
              'All information you provide is accurate and complete',
            ]} />
          </Section>

          <Section title="Accounts & Access">
            <P>
              Access to certain features of the Platform requires authentication via a supported
              third-party provider (e.g. Discord, email). You are responsible for maintaining the
              security of your account and all activity that occurs under it.
            </P>
            <P>
              Paid access is granted on a per-account basis and is non-transferable. Sharing
              credentials or circumventing access controls is a material breach of these Terms and
              may result in immediate termination of your account without refund.
            </P>
          </Section>

          <Section title="Payments & Refunds">
            <P>
              VRIL Labs accepts payment exclusively in cryptocurrency (USDC, USDT, ETH, and SOL).
              All prices are denominated in USD and converted at the prevailing exchange rate at
              the time of transaction.
            </P>
            <P style={{ color: 'rgba(255,255,255,0.65)' }}>
              <strong style={{ color: '#fff' }}>All payments are final and non-refundable.</strong>{' '}
              Due to the irreversible nature of on-chain cryptocurrency transactions, VRIL Labs
              does not issue refunds once a payment has been confirmed on the blockchain.
            </P>
            <P>
              You are solely responsible for ensuring payment is sent to the correct wallet address
              in the correct amount. VRIL Labs is not liable for funds lost due to incorrect wallet
              addresses, network errors, or user error.
            </P>
          </Section>

          <Section title="User Submissions">
            <P>
              By submitting lab results or other materials to the Platform, you grant VRIL Labs a
              limited, non-exclusive licence to process, analyse, and store that data solely for
              the purpose of delivering the requested service. You represent that you own or have
              the right to submit all materials you provide.
            </P>
            <P>
              We do not sell, rent, or share your personal health data with third parties for
              advertising or marketing purposes. Data handling is described further in our Privacy
              Policy.
            </P>
          </Section>

          <Section title="Intellectual Property">
            <P>
              All content on the Platform — including but not limited to analysis methodologies,
              protocol templates, software, design, and branding — is the exclusive property of
              VRIL Labs and is protected by applicable intellectual property law.
            </P>
            <P>
              You may not reproduce, distribute, modify, reverse-engineer, or create derivative
              works from any Platform content without prior written consent from VRIL Labs.
              Personal, non-commercial use of your own analysis reports is permitted.
            </P>
          </Section>

          <Section title="Prohibited Conduct">
            <P>
              You agree not to:
            </P>
            <Ul items={[
              'Use the Platform for any unlawful purpose or in violation of any applicable law',
              'Attempt to gain unauthorised access to any part of the Platform or its infrastructure',
              'Scrape, crawl, or systematically extract data from the Platform',
              'Resell, sublicense, or commercially distribute analysis outputs without written consent',
              'Submit false, misleading, or fabricated lab results',
              'Interfere with or disrupt the integrity or performance of the Platform',
              'Use the Platform to promote or facilitate the illegal purchase or use of controlled substances',
            ]} />
          </Section>

          <Section title="Disclaimers & Limitation of Liability">
            <P>
              The Platform is provided on an "as is" and "as available" basis without warranties
              of any kind, express or implied, including but not limited to fitness for a particular
              purpose, accuracy, or availability.
            </P>
            <P>
              To the fullest extent permitted by applicable law, VRIL Labs, its officers, employees,
              and affiliates shall not be liable for any indirect, incidental, special, consequential,
              or punitive damages arising from your use of — or inability to use — the Platform,
              including damages for loss of health, data, revenue, or goodwill, even if advised of
              the possibility of such damages.
            </P>
            <P>
              Our aggregate liability to you for any claim arising under these Terms shall not
              exceed the amount paid by you to VRIL Labs in the twelve (12) months preceding the
              claim.
            </P>
          </Section>

          <Section title="Indemnification">
            <P>
              You agree to indemnify, defend, and hold harmless VRIL Labs and its affiliates from
              and against any claims, damages, losses, liabilities, costs, and expenses (including
              reasonable legal fees) arising out of or related to your use of the Platform, your
              violation of these Terms, or your infringement of any third-party right.
            </P>
          </Section>

          <Section title="Termination">
            <P>
              VRIL Labs reserves the right to suspend or terminate your access to the Platform at
              any time, with or without cause or notice, at our sole discretion. Upon termination,
              your right to use the Platform ceases immediately. Provisions that by their nature
              should survive termination (including payment obligations, disclaimers, and liability
              limitations) will do so.
            </P>
          </Section>

          <Section title="Governing Law">
            <P>
              These Terms are governed by and construed in accordance with applicable law. Any
              disputes arising under or in connection with these Terms shall be resolved through
              binding arbitration, except where prohibited by law. You waive any right to a jury
              trial or class action proceeding.
            </P>
          </Section>

          <Section title="Contact">
            <P>
              Questions or concerns about these Terms may be directed to:
            </P>
            <p style={{
              fontFamily: 'monospace', fontSize: 12,
              color: 'rgba(255,255,255,0.45)', marginTop: 8,
            }}>
              {CONTACT_EMAIL}
            </p>
          </Section>

          {/* Footer note */}
          <div style={{
            marginTop: 64, paddingTop: 24,
            borderTop: '1px solid rgba(255,255,255,0.07)',
          }}>
            <p style={{
              fontSize: 11, color: 'rgba(255,255,255,0.18)', lineHeight: 1.7,
            }}>
              By using VRIL Labs you acknowledge that you have read, understood, and agree to
              be bound by these Terms of Service.
            </p>
            <Link href="/" style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              marginTop: 20, fontSize: 11, letterSpacing: '0.2em',
              textTransform: 'uppercase', color: 'rgba(255,255,255,0.22)',
              textDecoration: 'none',
            }}>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M8 2L4 6l4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Back to site
            </Link>
          </div>

        </main>
      </div>
    </>
  );
}
