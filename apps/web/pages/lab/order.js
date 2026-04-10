import Head from 'next/head';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import Navbar from '../../components/Navbar';

const BIOMARKER_PANELS = [
  { category: 'Hormones',      markers: ['Testosterone', 'Estradiol', 'DHEA-S', 'Cortisol', 'Free T3/T4', 'TSH'] },
  { category: 'Lipids',        markers: ['Total Cholesterol', 'LDL', 'HDL', 'Triglycerides', 'ApoB'] },
  { category: 'Metabolic',     markers: ['Fasting Glucose', 'HbA1c', 'Insulin', 'IGF-1'] },
  { category: 'Inflammation',  markers: ['hsCRP', 'IL-6', 'Homocysteine', 'Ferritin'] },
  { category: 'CBC',           markers: ['RBC', 'WBC', 'Hemoglobin', 'Platelets', 'MCV'] },
  { category: 'Liver / Kidney',markers: ['ALT', 'AST', 'GGT', 'Creatinine', 'eGFR', 'Uric Acid'] },
];

export default function OrderPage() {
  const { data: session } = useSession();

  async function handleOrder() {
    const res = await fetch('/api/moonpay/checkout-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ discordId: session?.user?.discordId }),
    });
    const { url } = await res.json();
    if (url) window.location.href = url;
  }

  return (
    <>
      <Head>
        <title>Order Biomarker Test — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-4xl">

          <Link
            href="/lab"
            className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors duration-200 mb-10 inline-block"
          >
            ← Lab
          </Link>

          <div className="anim-fade-up-1 grid grid-cols-1 lg:grid-cols-2 gap-16">

            {/* ── Left: product info ──────────────────────────────────── */}
            <div>
              <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-4">
                Biomarker Testing
              </p>
              <h1 className="text-4xl font-bold tracking-tight text-white mb-6 leading-tight">
                Full-Panel<br />Biomarker Test
              </h1>
              <p className="text-[14px] text-white/45 leading-relaxed mb-10">
                A comprehensive at-home blood test covering 80+ biomarkers across
                all major health categories. Kit shipped to your door — results
                within 5–7 days, automatically analyzed on VRIL.
              </p>

              {/* Panel list */}
              <div className="space-y-4">
                {BIOMARKER_PANELS.map(({ category, markers }) => (
                  <div key={category}>
                    <p className="text-[10px] tracking-[0.25em] uppercase text-white/25 mb-2">
                      {category}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {markers.map((m) => (
                        <span
                          key={m}
                          className="text-[11px] text-white/35 border border-white/10 px-2 py-0.5 tracking-wide"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Right: checkout card ─────────────────────────────────── */}
            <div className="lg:pt-16">
              <div className="border border-white/15 bg-white/[0.02] p-8">
                <p className="text-[11px] tracking-[0.25em] uppercase text-white/30 mb-2">
                  At-Home Test Kit
                </p>
                <div className="flex items-baseline gap-3 mb-6">
                  <span className="text-5xl font-bold tracking-tight text-white">$199</span>
                  <span className="text-[13px] text-white/30">one-time</span>
                </div>

                <div className="space-y-3 mb-8">
                  {[
                    '80+ biomarkers covered',
                    'Kit shipped within 2 business days',
                    'Results in 5–7 days',
                    'Auto-imported into VRIL analysis',
                    'Free AI report + peptide stack',
                  ].map((item) => (
                    <div key={item} className="flex items-center gap-3">
                      <span className="text-white/40 text-sm">✓</span>
                      <span className="text-[13px] text-white/50 tracking-wide">{item}</span>
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleOrder}
                  className="w-full inline-flex items-center justify-center gap-3
                             text-[13px] tracking-[0.22em] uppercase text-white
                             border border-white/35 px-8 py-4
                             transition-all duration-300
                             hover:border-white hover:bg-white/[0.06]"
                >
                  Order with MoonPay
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </button>

                <p className="mt-4 text-[11px] text-white/20 text-center tracking-wide">
                  Pay with ETH, BTC, SOL, USDC, or card via MoonPay
                </p>
              </div>

              {/* MoonPay badge */}
              <div className="mt-4 flex items-center justify-center gap-2">
                <span className="text-[10px] tracking-[0.2em] uppercase text-white/15">Payments by</span>
                <span className="text-[12px] text-white/30 font-mono tracking-wide">MoonPay</span>
              </div>
            </div>
          </div>

          {/* Disclaimer */}
          <div className="anim-fade-up-2 mt-16 border-l border-white/10 pl-5">
            <p className="text-[11px] text-white/20 leading-relaxed max-w-xl">
              Biomarker testing is for informational and research purposes only.
              VRIL Labs is not a medical provider. Results should be reviewed
              with a licensed healthcare professional.
            </p>
          </div>

        </main>
      </div>
    </>
  );
}
