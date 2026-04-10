import Head from 'next/head';
import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';
import Navbar from '../../components/Navbar';

const card = 'border border-white/10 bg-white/[0.02] p-8 flex flex-col justify-between min-h-[320px] hover:border-white/25 hover:bg-white/[0.04] transition-all duration-300';
const tag  = 'text-[10px] tracking-[0.3em] uppercase text-white/25 mb-6';
const num  = 'text-[11px] tracking-[0.25em] text-white/20 mb-4 font-mono';

export default function LabPage() {
  const { data: session } = useSession();

  const username = session?.user?.username || session?.user?.name || 'researcher';
  const avatar   = session?.user?.avatar;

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
          <div className="anim-fade-up-1 flex items-start justify-between mb-16 flex-wrap gap-6">
            <div>
              <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-4">
                The Lab
              </p>
              <h1 className="text-4xl font-bold tracking-tight text-white leading-tight">
                Welcome back,<br />
                <span className="text-white/50">{username}</span>
              </h1>
            </div>

            <div className="flex items-center gap-4">
              {avatar && (
                <img
                  src={avatar}
                  alt={username}
                  className="w-10 h-10 rounded-full border border-white/15"
                />
              )}
              <button
                onClick={() => signOut({ callbackUrl: '/' })}
                className="text-[11px] tracking-[0.2em] uppercase text-white/25 hover:text-white/50 transition-colors duration-200"
              >
                Sign out
              </button>
            </div>
          </div>

          {/* ── Three feature cards ──────────────────────────────────────── */}
          <div className="anim-fade-up-2 grid grid-cols-1 md:grid-cols-3 gap-px bg-white/[0.06]">

            {/* 01 — Upload Bloodwork */}
            <div className={card} style={{ background: '#050505' }}>
              <div>
                <p className={num}>01</p>
                <p className={tag}>Bloodwork Portal</p>
                <h2 className="text-2xl font-bold tracking-tight text-white mb-4 leading-snug">
                  Upload<br />Bloodwork
                </h2>
                <p className="text-[13px] text-white/40 leading-relaxed">
                  Submit your existing lab results — PDF or image. Our AI extracts
                  and interprets every biomarker automatically.
                </p>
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

            {/* 02 — Analysis + Peptide Stack */}
            <div className={card} style={{ background: '#050505' }}>
              <div>
                <p className={num}>02</p>
                <p className={tag}>Free Analysis</p>
                <h2 className="text-2xl font-bold tracking-tight text-white mb-4 leading-snug">
                  AI Analysis +<br />Peptide Stack
                </h2>
                <p className="text-[13px] text-white/40 leading-relaxed">
                  Receive a free AI-generated biomarker breakdown and a
                  personalized peptide protocol tailored to your results.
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
                Get Your Analysis
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </Link>
            </div>

            {/* 03 — Buy Biomarker Test */}
            <div className={card} style={{ background: '#050505' }}>
              <div>
                <p className={num}>03</p>
                <p className={tag}>Biomarker Testing</p>
                <h2 className="text-2xl font-bold tracking-tight text-white mb-4 leading-snug">
                  Buy a<br />Biomarker Test
                </h2>
                <p className="text-[13px] text-white/40 leading-relaxed">
                  Order a comprehensive at-home bloodwork panel — 80+ biomarkers,
                  shipped to your door. Pay with crypto via MoonPay.
                </p>

                <div className="mt-6 flex items-center gap-2">
                  <span className="text-[10px] tracking-[0.2em] uppercase text-white/20">Powered by</span>
                  <span className="text-[11px] tracking-[0.1em] text-white/40 font-mono">MoonPay</span>
                </div>
              </div>
              <Link
                href="/lab/order"
                className="mt-8 inline-flex items-center gap-2 text-[12px] tracking-[0.22em] uppercase text-white/60 hover:text-white transition-colors duration-200"
              >
                Order Now
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </Link>
            </div>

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
