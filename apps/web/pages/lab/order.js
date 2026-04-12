import Head from 'next/head';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import Navbar from '../../components/Navbar';

// ── Tag helpers ───────────────────────────────────────────────────────────────

const TAG_STYLES = {
  core:      { bg: '#C0DD97', color: '#27500A' },
  biohacker: { bg: '#B5D4F4', color: '#0C447C' },
  advanced:  { bg: '#F5C4B3', color: '#712B13' },
  watch:     { bg: '#FAC775', color: '#633806' },
};

function Tag({ type }) {
  const s = TAG_STYLES[type];
  return (
    <span style={{
      background: s.bg, color: s.color,
      fontSize: '9px', fontWeight: 700, letterSpacing: '0.06em',
      padding: '2px 7px', borderRadius: 20, textTransform: 'uppercase',
      display: 'inline-block',
    }}>
      {type}
    </span>
  );
}

// ── Biomarker data ────────────────────────────────────────────────────────────

const TIER1 = [
  {
    icon: '⚡', title: 'Metabolic / energy', desc: 'glucose, insulin, insulin resistance',
    dot: '#1D9E75',
    markers: [
      { name: 'Fasting insulin',  tags: ['core'],          note: 'Priority #1 — rises years before glucose. MK-677 users must baseline this; it raises glucose directly' },
      { name: 'Fasting glucose',  tags: ['core', 'watch'], note: 'Serial testing for GH peptide users — MK-677, Ipamorelin, CJC-1295 all elevate glucose. Test at 0, 4, 8 weeks' },
      { name: 'HbA1c',            tags: ['core'],          note: '90-day average — tracks cumulative glucose impact of GH secretagogues' },
      { name: 'HOMA-IR',          tags: ['core'],          note: 'Calculated from glucose + insulin — the clearest insulin resistance score' },
    ],
  },
  {
    icon: '🧬', title: 'GH axis — biohacker\'s primary signal', desc: 'GH peptide proof-of-concept',
    dot: '#378ADD',
    markers: [
      { name: 'IGF-1',                  tags: ['core', 'biohacker'], note: 'The #1 GH peptide marker. Non-negotiable on Sermorelin, Ipamorelin, CJC-1295, MK-677. Track at baseline, 4 weeks, 8 weeks' },
      { name: 'Growth hormone (GH) serum', tags: ['biohacker'],      note: 'Pulsatile so a single reading is noisy — pair with IGF-1. Useful as baseline before GH-axis peptides' },
    ],
  },
  {
    icon: '⚖️', title: 'Hormonal optimization', desc: 'anabolic drive, stress, thyroid',
    dot: '#1D9E75',
    markers: [
      { name: 'Total testosterone / Free testosterone', tags: ['core'],          note: 'Primary anabolic driver. SHBG determines how much free T you actually have' },
      { name: 'SHBG',                                   tags: ['core'],          note: 'Binds testosterone — elevated SHBG masks low free T even when total looks fine' },
      { name: 'Cortisol (AM)',                          tags: ['core'],          note: 'Catabolic stress marker. High cortisol = muscle loss, fat gain, blunted GH pulse' },
      { name: 'TSH / Free T3 / Free T4',                tags: ['core'],          note: 'Metabolic speed. GLP-1 and Tesamorelin users must baseline thyroid' },
      { name: 'DHEA-S',                                 tags: ['biohacker'],     note: 'Adrenal reserve + androgenic precursor. Declines with age — tracked as a longevity signal' },
      { name: 'Estradiol (E2)',                         tags: ['biohacker'],     note: 'Skin quality, water retention, mood. GH peptides can shift E2. Essential for aesthetic optimization goals' },
      { name: 'LH / FSH',                               tags: ['biohacker'],     note: 'Pituitary output signals. Near-zero on exogenous androgens — confirms suppression or post-cycle recovery' },
    ],
  },
  {
    icon: '🔥', title: 'Inflammation & recovery', desc: 'silent performance killer + peptide signal',
    dot: '#1D9E75',
    markers: [
      { name: 'hs-CRP',                  tags: ['core'],      note: 'Primary inflammation marker. BPC-157 users track this to confirm anti-inflammatory effect' },
      { name: 'IL-6 (Interleukin-6)',    tags: ['biohacker'], note: 'Upstream cytokine — CRP is its downstream output. Key signal for Thymosin Alpha-1 and immune-modulating peptide users' },
      { name: 'ESR',                     tags: ['core'],      note: 'Broader inflammation sweep alongside CRP' },
      { name: 'Creatine kinase (CK)',    tags: ['core'],      note: 'Muscle damage marker. TB-500 and BPC-157 users track CK to measure tissue repair progress' },
    ],
  },
  {
    icon: '❤️', title: 'Cardiovascular & lipids', desc: 'longevity + safety monitoring',
    dot: '#1D9E75',
    markers: [
      { name: 'ApoB',                          tags: ['core'],      note: 'Most important lipid marker. GLP-1 peptides improve ApoB significantly — this is where you measure that win' },
      { name: 'Lp(a)',                         tags: ['core'],      note: 'One-time baseline. Genetic — won\'t change with lifestyle. If high, drives more aggressive ApoB targets' },
      { name: 'LDL-C / HDL-C / Triglycerides',tags: ['core'],      note: 'Standard lipid panel. GH secretagogues and GLP-1s shift these meaningfully' },
      { name: 'VEGF',                          tags: ['biohacker'], note: 'BPC-157 and TB-500 promote angiogenesis — VEGF tracks this. Advanced users only. Contraindicated if any cancer history' },
    ],
  },
  {
    icon: '🛡️', title: 'Organ safety — non-negotiable baselines', desc: 'before any peptide protocol',
    dot: '#D85A30',
    markers: [
      { name: 'ALT / AST (liver enzymes)', tags: ['watch'], note: 'Must baseline before any oral compound or high-dose stack. Elevated = pause and investigate' },
      { name: 'eGFR / Creatinine (kidney)',tags: ['watch'], note: 'High-protein athletes run elevated creatinine — eGFR corrects for this. Required before nephrotoxic compounds' },
      { name: 'CBC (Complete Blood Count)', tags: ['watch'], note: 'Flags erythrocytosis from TRT/androgens, immune shifts from immune peptides' },
    ],
  },
  {
    icon: '💊', title: 'Recovery, muscle & nutrients', desc: 'direct output markers',
    dot: '#1D9E75',
    markers: [
      { name: 'Ferritin',      tags: ['core'],      note: 'Athlete floor is 35+ µg/L, not the clinical 12. TB-500 affects blood vessel formation — iron status is relevant baseline' },
      { name: 'Vitamin D',     tags: ['core'],      note: 'Target 40–60 ng/mL. Deficiency blunts testosterone, immune function, and GH response' },
      { name: 'Magnesium',     tags: ['core'],      note: 'Depleted through sweat. Affects sleep quality which directly drives GH pulse amplitude' },
      { name: 'Zinc',          tags: ['biohacker'], note: 'Testosterone cofactor + skin/acne signal. Relevant for looksmaxxing and anyone tracking DHT-related markers' },
      { name: 'Vitamin B12',   tags: ['biohacker'], note: 'Cognition + nerve health. Homocysteine elevates when B12 is low' },
      { name: 'Homocysteine',  tags: ['core'],      note: 'Vascular + brain risk. Downstream of B12/folate — key marker for cognitive and cardiovascular protection' },
    ],
  },
];

const TIER2 = [
  {
    icon: '🔬', title: 'Cellular aging & longevity', desc: 'anti-aging peptide territory',
    dot: '#D85A30',
    markers: [
      { name: 'NAD+ (intracellular)',              tags: ['advanced'], note: 'Tested via Jinfiniti — not a standard lab. Declines ~50% by age 50. NMN/NR supplementation is only confirmed working if this rises' },
      { name: 'Biological age score (epigenetic)', tags: ['advanced'], note: 'Function Health, Superpower, TruAge — DNA methylation → age estimate. The biohacker\'s core KPI. Goal: biological age < chronological age. Retest every 6–12 months' },
      { name: 'Telomere length',                   tags: ['advanced'], note: 'Epitalon users track this specifically — it activates telomerase. Measured via LifeLength or Repeat Diagnostics. Trend over years matters more than a single reading' },
      { name: 'CoQ10',                             tags: ['advanced'], note: 'Mitochondrial function marker. SS-31 peptide users track this. Also critical if on statins which deplete CoQ10' },
    ],
  },
  {
    icon: '🧠', title: 'Cognitive / neuro', desc: 'cognitive elevation goal',
    dot: '#D85A30',
    markers: [
      { name: 'Leptin',           tags: ['advanced'], note: 'Hunger signaling hormone. GLP-1 users track this — leptin resistance drives rebound weight gain post-GLP-1' },
      { name: 'Omega-3 index',    tags: ['advanced'], note: 'Brain and cardiovascular health. Biohackers target 8%+. Low omega-3 = elevated inflammation, poor cognition, slower recovery' },
    ],
  },
];

const PEPTIDE_MAP = [
  { peptide: 'Sermorelin / Ipamorelin / CJC-1295', markers: 'IGF-1 · GH serum · fasting glucose · HbA1c' },
  { peptide: 'MK-677 (Ibutamoren)',                markers: 'IGF-1 · fasting glucose (serial) · HbA1c · insulin' },
  { peptide: 'BPC-157',                            markers: 'hs-CRP · CK · ALT/AST · VEGF' },
  { peptide: 'TB-500 (Thymosin Beta-4)',            markers: 'CK · VEGF · ferritin · CBC' },
  { peptide: 'Epitalon',                           markers: 'Telomere length · IGF-1 · biological age' },
  { peptide: 'Thymosin Alpha-1',                   markers: 'IL-6 · hs-CRP · CBC (WBC differential)' },
  { peptide: 'GLP-1s (Semaglutide / Tirzepatide)', markers: 'Fasting insulin · HOMA-IR · ApoB · thyroid · leptin' },
  { peptide: 'NAD+ / NMN / NR',                    markers: 'NAD+ intracellular · biological age · CoQ10' },
];

// ── Section component ─────────────────────────────────────────────────────────

function Section({ icon, title, desc, dot, markers }) {
  return (
    <div className="mb-5">
      <div className="flex items-center gap-2 mb-2 pb-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <span className="text-sm">{icon}</span>
        <span className="text-[12px] font-semibold text-white/70">{title}</span>
        <span className="ml-auto text-[10px] text-white/20 hidden sm:block">{desc}</span>
      </div>
      <div className="space-y-1.5">
        {markers.map((m) => (
          <div key={m.name} className="flex items-start gap-2.5 px-3 py-2 rounded" style={{ background: 'rgba(255,255,255,0.03)' }}>
            <span className="mt-1.5 flex-shrink-0 w-1.5 h-1.5 rounded-full" style={{ background: dot }} />
            <div>
              <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                <span className="text-[12px] font-semibold text-white/75">{m.name}</span>
                {m.tags.map(t => <Tag key={t} type={t} />)}
              </div>
              <p className="text-[11px] text-white/30 leading-relaxed">{m.note}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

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

        <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-5xl">

          <Link
            href="/lab"
            className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors duration-200 mb-10 inline-block"
          >
            ← Lab
          </Link>

          <div className="anim-fade-up-1 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-16">

            {/* ── Left: biomarker stack ───────────────────────────────── */}
            <div>
              <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-4">
                Biomarker Testing
              </p>
              <h1 className="text-4xl font-bold tracking-tight text-white mb-3 leading-tight">
                Biohacker<br />Biomarker Stack
              </h1>
              <p className="text-[13px] text-white/40 mb-7">
                ~32 markers across 3 tiers — performance + peptide monitoring + longevity
              </p>

              {/* Legend */}
              <div className="flex flex-wrap gap-3 mb-8 pb-6" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                {[
                  { type: 'core',      label: 'standard stack' },
                  { type: 'biohacker', label: 'added for this crowd' },
                  { type: 'advanced',  label: 'longevity / anti-aging tier' },
                  { type: 'watch',     label: 'peptide safety signal' },
                ].map(({ type, label }) => (
                  <div key={type} className="flex items-center gap-1.5">
                    <Tag type={type} />
                    <span className="text-[11px] text-white/30">{label}</span>
                  </div>
                ))}
              </div>

              {/* Tier 1 */}
              <p className="text-[10px] font-bold tracking-[0.12em] uppercase text-white/20 mb-4">
                Tier 1 — Foundation (everyone)
              </p>
              {TIER1.map(s => <Section key={s.title} {...s} />)}

              {/* Tier 2 */}
              <div className="my-6" style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }} />
              <p className="text-[10px] font-bold tracking-[0.12em] uppercase text-white/20 mb-4">
                Tier 2 — Biohacker / Longevity Layer
              </p>
              {TIER2.map(s => <Section key={s.title} {...s} />)}

              {/* Peptide map */}
              <div className="my-6" style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }} />
              <p className="text-[10px] font-bold tracking-[0.12em] uppercase text-white/20 mb-4">
                Peptide → Marker Map
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PEPTIDE_MAP.map(({ peptide, markers }) => (
                  <div key={peptide} className="rounded px-3 py-2.5" style={{ background: 'rgba(255,255,255,0.03)' }}>
                    <p className="text-[11.5px] font-semibold text-white/60 mb-1">{peptide}</p>
                    <p className="text-[11px] text-white/25 leading-relaxed">{markers}</p>
                  </div>
                ))}
              </div>

              {/* Footer note */}
              <div className="mt-6 px-4 py-3 rounded-r" style={{ borderLeft: '3px solid #378ADD', background: 'rgba(55,138,221,0.06)' }}>
                <p className="text-[11.5px] font-semibold text-white/50 mb-1">Total: ~32 markers across 3 tiers</p>
                <p className="text-[11px] text-white/25 leading-relaxed">
                  Tier 1 = run every 3–6 months as baseline. Tier 2 longevity markers = run annually or before/after major protocol changes.
                  Peptide-specific markers = test at 0, 4, and 8 weeks into any new compound. Always establish baselines before starting — without them you're flying blind.
                </p>
              </div>
            </div>

            {/* ── Right: checkout card ─────────────────────────────────── */}
            <div className="lg:pt-16">
              <div className="border border-white/15 bg-white/[0.02] p-8 sticky top-32">
                <p className="text-[11px] tracking-[0.25em] uppercase text-white/30 mb-2">
                  At-Home Test Kit
                </p>
                <div className="flex items-baseline gap-3 mb-6">
                  <span className="text-5xl font-bold tracking-tight text-white">$199</span>
                  <span className="text-[13px] text-white/30">one-time</span>
                </div>

                <div className="space-y-3 mb-8">
                  {[
                    '~32 biomarkers across 3 tiers',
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
