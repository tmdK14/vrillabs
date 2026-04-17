import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Navbar from '../../../components/Navbar';
import { apiFetch } from '../../../lib/apiClient';

const STATUS_COLORS = {
  low:      { bar: 'bg-blue-400/70',   text: 'text-blue-400',   label: 'LOW' },
  normal:   { bar: 'bg-green-400/70',  text: 'text-green-400',  label: 'NORMAL' },
  high:     { bar: 'bg-yellow-400/70', text: 'text-yellow-400', label: 'HIGH' },
  critical: { bar: 'bg-red-400/70',    text: 'text-red-400',    label: 'CRITICAL' },
};

const CATEGORY_ORDER = ['hormones', 'lipids', 'metabolic', 'cbc', 'inflammation', 'liver', 'kidney', 'other'];

const PRIORITY_COLORS = {
  high:   'border-white/30 bg-white/[0.04]',
  medium: 'border-white/15 bg-white/[0.02]',
  low:    'border-white/10 bg-white/[0.01]',
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function ScoreRing({ score }) {
  if (score == null) return null;
  const color = score >= 75 ? '#4ade80' : score >= 50 ? '#facc15' : '#f87171';
  const circumference = 2 * Math.PI * 40;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <svg width="100" height="100" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
        <circle
          cx="50" cy="50" r="40" fill="none"
          stroke={color} strokeWidth="8"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 50 50)"
          style={{ transition: 'stroke-dashoffset 1s ease' }}
        />
        <text x="50" y="54" textAnchor="middle" fill="white" fontSize="18" fontWeight="bold">{score}</text>
      </svg>
      <p className="text-[10px] tracking-[0.25em] uppercase text-white/30 mt-1">Health Score</p>
    </div>
  );
}

function BiomarkerCard({ marker }) {
  const colors = STATUS_COLORS[marker.status] || STATUS_COLORS.normal;
  const hasRange = marker.reference_min != null && marker.reference_max != null;

  // Calculate position percentage within range for the bar
  let pct = 50;
  if (hasRange && marker.value != null) {
    const range = marker.reference_max - marker.reference_min;
    pct = Math.min(100, Math.max(0, ((marker.value - marker.reference_min) / range) * 100));
  }

  return (
    <div className="border border-white/10 bg-white/[0.02] px-5 py-4 hover:border-white/20 transition-colors duration-200">
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="text-[13px] font-medium text-white/80 tracking-wide">{marker.name}</p>
          <p className="text-[11px] text-white/30 mt-0.5">
            {marker.value != null ? `${marker.value} ${marker.unit || ''}` : '—'}
          </p>
        </div>
        <span className={`text-[10px] tracking-[0.2em] font-mono ${colors.text}`}>
          {colors.label}
        </span>
      </div>

      {/* Range bar */}
      {hasRange && (
        <div className="relative h-1 bg-white/10 rounded-full overflow-hidden">
          <div
            className={`absolute top-0 h-full w-1.5 rounded-full ${colors.bar}`}
            style={{ left: `calc(${pct}% - 3px)` }}
          />
        </div>
      )}

      {hasRange && (
        <div className="flex justify-between mt-1.5">
          <span className="text-[9px] text-white/20 font-mono">{marker.reference_min}</span>
          <span className="text-[9px] text-white/20 font-mono">{marker.reference_max}</span>
        </div>
      )}
    </div>
  );
}

function BiomarkerSection({ category, markers }) {
  return (
    <div>
      <p className="text-[10px] tracking-[0.3em] uppercase text-white/25 mb-3">
        {category}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-px bg-white/[0.04]">
        {markers.map((m, i) => (
          <BiomarkerCard key={`${m.name}-${i}`} marker={m} />
        ))}
      </div>
    </div>
  );
}

function PeptideCard({ compound, rationale, dosing, priority, goal_alignment, available, product_url }) {
  const unavailable = available === false;
  return (
    <div className={`border px-6 py-5 ${PRIORITY_COLORS[priority] || PRIORITY_COLORS.medium} ${unavailable ? 'opacity-75 border-dashed' : ''}`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <h4 className="text-[15px] font-bold tracking-wide text-white">{compound}</h4>
          {unavailable && (
            <span className="text-[9px] tracking-[0.18em] uppercase text-white/50 border border-dashed border-white/25 px-2 py-0.5">
              Not carried
            </span>
          )}
        </div>
        <span className="text-[9px] tracking-[0.2em] uppercase text-white/25 mt-0.5">{priority}</span>
      </div>
      {Array.isArray(goal_alignment) && goal_alignment.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {goal_alignment.map((g, i) => (
            <span key={i} className="text-[9px] tracking-[0.18em] uppercase text-white/60 border border-white/15 px-1.5 py-0.5 font-mono">
              {g}
            </span>
          ))}
        </div>
      )}
      <p className="text-[12px] text-white/50 leading-relaxed mb-3">{rationale}</p>
      <p className="text-[11px] text-white/30 font-mono tracking-wide">{dosing}</p>
      {available && product_url && (
        <a
          href={product_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block mt-3 text-[10px] tracking-[0.20em] uppercase text-white/55 hover:text-white/85 border-b border-white/20 pb-0.5 font-mono"
        >
          View on shop →
        </a>
      )}
    </div>
  );
}

// ─── Processing state ─────────────────────────────────────────────────────────

function ProcessingState({ id }) {
  return (
    <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-3xl">
      <Link href="/lab" className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors mb-10 inline-block">
        ← Lab
      </Link>

      <div className="anim-fade-up-1 border border-white/10 bg-white/[0.02] px-8 py-10 mb-8">
        <div className="flex items-center gap-4 mb-6">
          <span className="w-4 h-4 border border-white/40 border-t-white/80 rounded-full animate-spin" />
          <p className="text-[11px] tracking-[0.25em] uppercase text-white/40">Analyzing Bloodwork</p>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white mb-3">
          VRIL Health Intelligence is reading your results
        </h1>
        <p className="text-[14px] text-white/40 leading-relaxed max-w-lg">
          Extracting biomarkers, generating health insights, and building your peptide stack.
          This takes about 30–60 seconds.
        </p>
        <div className="mt-8 bg-white/[0.03] border border-white/10 px-4 py-3 font-mono text-xs text-white/30 break-all">
          <span className="text-white/15">SUBMISSION  </span>{id}
        </div>
      </div>

      <div className="anim-fade-up-2 space-y-px">
        {[
          { label: 'Biomarker Extraction',      desc: 'All values parsed from your file' },
          { label: 'Health Insights',            desc: 'Advanced observations derived from your biomarker panel' },
          { label: 'Personalized Peptide Stack', desc: 'Protocol tailored to your results' },
        ].map(({ label, desc }) => (
          <div key={label} className="flex items-center gap-4 border border-white/[0.06] bg-white/[0.015] px-6 py-4">
            <span className="w-1.5 h-1.5 rounded-full bg-white/15 flex-shrink-0 animate-pulse" />
            <div>
              <p className="text-[13px] text-white/50 tracking-wide">{label}</p>
              <p className="text-[11px] text-white/25">{desc}</p>
            </div>
          </div>
        ))}
      </div>

      <p className="mt-8 text-[11px] text-white/20 tracking-wide">
        This page auto-refreshes. You can also bookmark it and come back.
      </p>
    </main>
  );
}

// ─── Failed state ─────────────────────────────────────────────────────────────

function FailedState({ error }) {
  return (
    <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-2xl">
      <Link href="/lab" className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors mb-10 inline-block">
        ← Lab
      </Link>
      <div className="border border-red-500/20 bg-red-500/[0.04] px-8 py-8">
        <p className="text-[10px] tracking-[0.3em] uppercase text-red-400/60 mb-3">Analysis Failed</p>
        <h1 className="text-2xl font-bold text-white mb-3">Something went wrong</h1>
        <p className="text-[13px] text-white/40 leading-relaxed mb-6">
          We couldn't extract biomarkers from your file. This can happen if the document
          is low quality, scanned at a very low resolution, or doesn't contain standard
          lab result formatting.
        </p>
        <Link
          href="/lab/upload"
          className="inline-flex items-center gap-2 text-[12px] tracking-[0.22em] uppercase text-white/50 hover:text-white transition-colors"
        >
          Try uploading again
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
          </svg>
        </Link>
      </div>
    </main>
  );
}

// ─── Results state ────────────────────────────────────────────────────────────

function ResultsState({ data, username }) {
  const [pdfLoading, setPdfLoading] = useState(false);
  const { biomarkers = [], insights = [], peptide_stack, overall_score, biological_age } = data;

  async function handleDownloadPDF() {
    setPdfLoading(true);
    try {
      const { generateBloodworkPDF } = await import('../../../components/BloodworkPDFV2');
      await generateBloodworkPDF({ data, username });
    } catch (err) {
      console.error('PDF generation failed:', err);
    } finally {
      setPdfLoading(false);
    }
  }

  // Group biomarkers by category in defined order
  const grouped = CATEGORY_ORDER.reduce((acc, cat) => {
    const items = biomarkers.filter(b => b.category === cat);
    if (items.length > 0) acc[cat] = items;
    return acc;
  }, {});

  const flagged = biomarkers.filter(b => b.status === 'critical' || b.status === 'high' || b.status === 'low');

  return (
    <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-5xl">
      <Link href="/lab" className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors mb-10 inline-block">
        ← Lab
      </Link>

      {/* ── Header row ────────────────────────────────────────────── */}
      <div className="anim-fade-up-1 flex flex-wrap items-start justify-between gap-8 mb-14">
        <div>
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-3">Analysis Complete</p>
          <h1 className="text-4xl font-bold tracking-tight text-white leading-tight">
            Your Bloodwork<br />Results
          </h1>
          {biological_age && (
            <p className="text-[13px] text-white/40 mt-3">
              Estimated biological age: <span className="text-white/70">{biological_age}</span>
            </p>
          )}
        </div>
        <div className="flex flex-col items-end gap-4">
          <ScoreRing score={overall_score} />
          <button
            onClick={handleDownloadPDF}
            disabled={pdfLoading}
            className="inline-flex items-center gap-2 text-[11px] tracking-[0.22em] uppercase
                       text-white/50 border border-white/20 px-5 py-2.5
                       hover:border-white/50 hover:text-white
                       transition-all duration-200 disabled:opacity-30"
          >
            {pdfLoading ? (
              <>
                <span className="w-3 h-3 border border-white/30 border-t-white/70 rounded-full animate-spin" />
                Generating…
              </>
            ) : (
              <>
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Download PDF
              </>
            )}
          </button>
        </div>
      </div>

      {/* ── Flagged values ─────────────────────────────────────────── */}
      {flagged.length > 0 && (
        <div className="anim-fade-up-2 mb-12">
          <p className="text-[10px] tracking-[0.3em] uppercase text-white/25 mb-3">Needs Attention</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-px bg-white/[0.06]">
            {flagged.map((m, i) => <BiomarkerCard key={i} marker={m} />)}
          </div>
        </div>
      )}

      {/* ── All biomarkers by category ─────────────────────────────── */}
      {Object.keys(grouped).length > 0 && (
        <div className="anim-fade-up-2 space-y-10 mb-14">
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30">All Biomarkers</p>
          {Object.entries(grouped).map(([cat, markers]) => (
            <BiomarkerSection key={cat} category={cat} markers={markers} />
          ))}
        </div>
      )}

      {/* ── Insights ──────────────────────────────────────────────── */}
      {insights.length > 0 && (
        <div className="anim-fade-up-3 mb-14">
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-6">Health Insights</p>
          <div className="space-y-px">
            {insights.map((insight, i) => (
              <div key={i} className="flex gap-5 border border-white/[0.07] bg-white/[0.02] px-6 py-5">
                <span className="text-[11px] font-mono text-white/20 mt-0.5 flex-shrink-0">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <p className="text-[13px] text-white/60 leading-relaxed">{insight}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Peptide Stack ─────────────────────────────────────────── */}
      {peptide_stack && (
        <div className="anim-fade-up-3 mb-14">
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-2">
            Personalized Peptide Stack
          </p>
          {peptide_stack.summary && (
            <p className="text-[13px] text-white/35 leading-relaxed mb-6 max-w-2xl">
              {peptide_stack.summary}
            </p>
          )}
          {peptide_stack.cart_url && (
            <a
              href={peptide_stack.cart_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 text-[11px] tracking-[0.22em] uppercase text-white border border-white/40 hover:border-white/70 bg-white/[0.04] px-6 py-3 mb-5 transition-colors font-mono"
            >
              Buy this stack on vrilpeptides.shop →
            </a>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-white/[0.04]">
            {(peptide_stack.stack || []).map((item, i) => (
              <PeptideCard key={i} {...item} />
            ))}
          </div>
        </div>
      )}

      {/* ── Disclaimer ────────────────────────────────────────────── */}
      <div className="border-l border-white/10 pl-5">
        <p className="text-[11px] text-white/20 leading-relaxed max-w-xl">
          This analysis is for educational and informational purposes only.
          It does not constitute medical advice. Consult a qualified healthcare provider
          before making any changes to your health regimen.
        </p>
      </div>
    </main>
  );
}

// ─── Not found state ─────────────────────────────────────────────────────────

function NotFoundState() {
  return (
    <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-2xl">
      <Link href="/lab" className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors mb-10 inline-block">
        ← Lab
      </Link>
      <div className="border border-white/10 bg-white/[0.02] px-8 py-8">
        <p className="text-[10px] tracking-[0.3em] uppercase text-white/30 mb-3">Not Found</p>
        <h1 className="text-2xl font-bold text-white mb-3">Analysis not found</h1>
        <p className="text-[13px] text-white/40 leading-relaxed mb-6">
          This analysis ID doesn't exist or may have been removed. If you just submitted,
          try refreshing in a few seconds.
        </p>
        <Link
          href="/lab"
          className="inline-flex items-center gap-2 text-[12px] tracking-[0.22em] uppercase text-white/50 hover:text-white transition-colors"
        >
          Back to Lab
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
          </svg>
        </Link>
      </div>
    </main>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AnalysisPage() {
  const router = useRouter();
  const { query }    = router;
  const { id }       = query;
  const { data: session } = useSession();

  const [data,     setData]     = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [notFound, setNotFound] = useState(false);

  const username  = session?.user?.username || session?.user?.name || '';
  const startTime = useState(() => Date.now())[0];

  useEffect(() => {
    if (!id) return;

    let interval;

    async function fetchAnalysis() {
      try {
        const res = await apiFetch(`/analysis/${id}`);

        if (res.status === 404) {
          // Give it up to 90s before declaring not found
          if (Date.now() - startTime > 90_000) {
            setNotFound(true);
            setLoading(false);
            clearInterval(interval);
          }
          return;
        }

        const json = await res.json();
        setData(json);
        setLoading(false);

        if (json.status === 'complete' || json.status === 'failed') {
          clearInterval(interval);
        }
      } catch {
        // Network error — keep polling
      }
    }

    fetchAnalysis();
    interval = setInterval(fetchAnalysis, 5000);
    return () => clearInterval(interval);
  }, [id, startTime]);

  const status = data?.status;

  return (
    <>
      <Head>
        <title>Analysis — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        {notFound ? (
          <NotFoundState />
        ) : loading || status === 'processing' ? (
          <ProcessingState id={id} />
        ) : status === 'failed' ? (
          <FailedState error={data?.error_message} />
        ) : (
          <ResultsState data={data} username={username} />
        )}
      </div>
    </>
  );
}
