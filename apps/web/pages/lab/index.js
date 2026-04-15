import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Navbar from '../../components/Navbar';
import { apiFetch } from '../../lib/apiClient';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const card = 'border border-white/10 bg-white/[0.02] p-8 flex flex-col justify-between min-h-[320px] hover:border-white/25 hover:bg-white/[0.04] transition-all duration-300';
const tag  = 'text-[10px] tracking-[0.3em] uppercase text-white/25 mb-6';
const num  = 'text-[11px] tracking-[0.25em] text-white/20 mb-4 font-mono';

export default function LabPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const username = session?.user?.username || session?.user?.name || 'researcher';

  const [hasAccess, setHasAccess]           = useState(false);
  const [hasInitialTest, setHasInitialTest] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/lab/login');
      return;
    }
    if (!session) return;
    apiFetch('/payment/access/me')
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error('Access check failed'))))
      .then(data => {
        if (data.hasAccess)      setHasAccess(true);
        if (data.hasInitialTest) setHasInitialTest(true);
      })
      .catch(() => {});
  }, [session, status, router]);

  if (status === 'loading' || status === 'unauthenticated') {
    return null;
  }

  return (
    <>
      <Head>
        <title>The Lab — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-6xl">

          {/* ── Header ──────────────────────────────────────────────────── */}
          <div className="anim-fade-up-1 mb-16">
            <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-4">
              The Lab
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-white leading-tight">
              Welcome back,<br />
              <span className="text-white/50">{username}</span>
            </h1>
          </div>

          {/* ── Feature cards ───────────────────────────────────────────── */}
          <div className={`anim-fade-up-2 grid grid-cols-1 ${hasAccess ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-px bg-white/[0.06]`}>

            {/* 01 — Upload + Analysis */}
            <div className={card} style={{ background: '#050505' }}>
              <div>
                <p className={num}>01</p>
                <p className={tag}>Bloodwork Portal</p>
                <h2 className="text-2xl font-bold tracking-tight text-white mb-4 leading-snug">
                  Upload Bloodwork +<br />Get Free Analysis
                </h2>
                <p className="text-[13px] text-white/40 leading-relaxed">
                  Submit your existing lab results — PDF or image. Our proprietary
                  biomarker analysis system maps your full hormonal profile and
                  formulates a personalized peptide protocol.
                </p>

                <div className="mt-6 space-y-2">
                  {['Biomarker extraction', 'Health insights', 'Personalized peptide stack'].map((f) => (
                    <div key={f} className="flex items-center gap-2">
                      <span className="w-1 h-1 rounded-full bg-white/30 flex-shrink-0" />
                      <span className="text-[12px] text-white/35 tracking-wide">{f}</span>
                    </div>
                  ))}
                </div>
              </div>
              <Link
                href="/lab/upload"
                className="mt-8 inline-flex items-center gap-2 text-[12px] tracking-[0.22em] uppercase text-white/60 hover:text-white transition-colors duration-200"
              >
                Upload Results
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </Link>
            </div>

            {/* 02 — Biomarker Test */}
            {hasAccess && !hasInitialTest ? (
              <Link href="/lab/test" className={card} style={{ background: '#050505' }}>
                <div>
                  <p className={num}>02</p>
                  <p className={tag}>Biomarker Testing</p>
                  <h2 className="text-2xl font-bold tracking-tight text-white mb-4 leading-snug">
                    Biomarkers &<br />Precision Medicine
                  </h2>
                  <p className="text-[13px] text-white/40 leading-relaxed">
                    ~32 precision biomarkers across 8 panels. You'll receive a comprehensive health report with a personalised optimisation protocol, plus 4 complimentary follow-ups over 12 months.
                  </p>
                </div>
                <div className="mt-8 inline-flex items-center gap-2 text-[12px] tracking-[0.22em] uppercase text-white/60 hover:text-white transition-colors duration-200">
                  Begin Test
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </div>
              </Link>
            ) : hasAccess && hasInitialTest ? (
              <div className={card} style={{ background: '#050505' }}>
                <div>
                  <p className={num}>02</p>
                  <p className={tag}>Biomarker Testing</p>
                  <h2 className="text-2xl font-bold tracking-tight text-white mb-4 leading-snug">
                    Initial Test<br />Complete
                  </h2>
                  <p className="text-[13px] text-white/40 leading-relaxed">
                    Your one-time test has been used. Follow-up tests open from your
                    dashboard once your recommended interval is due.
                  </p>
                </div>
                <Link
                  href="/lab/dashboard"
                  className="mt-8 inline-flex items-center gap-2 text-[12px] tracking-[0.22em] uppercase text-white/60 hover:text-white transition-colors duration-200"
                >
                  Go to Dashboard
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </Link>
              </div>
            ) : (
              /* Not paid — show buy card */
              <div className="border border-white/[0.06] bg-white/[0.01] p-8 flex flex-col justify-between min-h-[320px]" style={{ background: '#050505' }}>
                <div>
                  <p className={num}>02</p>
                  <p className={tag}>Biomarker Testing</p>
                  <h2 className="text-2xl font-bold tracking-tight text-white/40 mb-4 leading-snug">
                    Biomarkers &<br />Precision Medicine
                  </h2>
                  <p className="text-[13px] text-white/25 leading-relaxed">
                    ~32 precision biomarkers across 8 panels. Comprehensive health report with a personalised optimisation protocol, plus 4 complimentary follow-ups over 12 months.
                  </p>
                </div>
                <Link
                  href="/lab/checkout"
                  className="mt-8 inline-flex items-center gap-2 text-[12px] tracking-[0.22em] uppercase text-white/40 hover:text-white transition-colors duration-200"
                >
                  Get Access
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </Link>
              </div>
            )}

            {/* 03 — Biohacker Dashboard (paid users only) */}
            {hasAccess && (
            <Link href="/lab/dashboard" className={card} style={{ background: '#050505' }}>
              <div>
                <p className={num}>03</p>
                <p className={tag}>Tracking</p>
                <h2 className="text-2xl font-bold tracking-tight text-white mb-4 leading-snug">
                  Biohacker<br />Dashboard
                </h2>
                <p className="text-[13px] text-white/40 leading-relaxed">
                  Track your biomarker health over time. Run follow-up tests,
                  compare scores, and see the impact of your interventions.
                </p>
              </div>
              <div className="mt-8 inline-flex items-center gap-2 text-[12px] tracking-[0.22em] uppercase text-white/60 hover:text-white transition-colors duration-200">
                View Dashboard
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </div>
            </Link>
            )}

          </div>

          {/* ── Disclaimer ──────────────────────────────────────────────── */}
          <div className="anim-fade-up-3 mt-16 border-l border-white/10 pl-5">
            <p className="text-[11px] text-white/20 leading-relaxed max-w-xl">
              VRIL Labs does not provide medical advice. All analyses are for
              informational and research purposes only. Consult a licensed physician
              before making any health decisions.
            </p>
          </div>

        </main>
      </div>
    </>
  );
}
