import { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import Navbar from '../../components/Navbar';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

// ── Biomarker form sections ───────────────────────────────────────────────────

const SECTIONS = [
  {
    label: 'Metabolic / Energy',
    fields: ['Fasting Insulin', 'Fasting Glucose', 'HbA1c', 'HOMA-IR'],
  },
  {
    label: 'GH Axis',
    fields: ['IGF-1', 'Growth Hormone (GH)'],
  },
  {
    label: 'Hormonal',
    fields: ['Total Testosterone', 'Free Testosterone', 'SHBG', 'Cortisol (AM)', 'TSH', 'Free T3', 'Free T4', 'DHEA-S', 'Estradiol (E2)', 'LH', 'FSH'],
  },
  {
    label: 'Inflammation & Recovery',
    fields: ['hs-CRP', 'IL-6', 'ESR', 'Creatine Kinase (CK)'],
  },
  {
    label: 'Cardiovascular & Lipids',
    fields: ['ApoB', 'Lp(a)', 'LDL-C', 'HDL-C', 'Triglycerides', 'VEGF'],
  },
  {
    label: 'Organ Safety',
    fields: ['ALT', 'AST', 'eGFR', 'Creatinine', 'CBC (WBC)'],
  },
  {
    label: 'Nutrients & Recovery',
    fields: ['Ferritin', 'Vitamin D', 'Magnesium', 'Zinc', 'Vitamin B12', 'Homocysteine'],
  },
  {
    label: 'Longevity (Tier 2)',
    fields: ['NAD+', 'CoQ10', 'Leptin', 'Omega-3 Index'],
  },
];

const GOAL_OPTIONS = [
  'Longevity', 'Performance', 'Cardiovascular Health',
  'Hormone Optimization', 'Weight Loss', 'Cognitive Enhancement',
  'Muscle Building', 'Recovery',
];

// ── Sub-components ────────────────────────────────────────────────────────────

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

function ProtocolList({ title, items }) {
  if (!items?.length) return null;
  return (
    <div>
      <p className="text-[10px] tracking-[0.25em] uppercase text-white/25 mb-2">{title}</p>
      <div className="space-y-1">
        {items.map((item, i) => (
          <div key={i} className="flex gap-3 px-4 py-2.5 rounded" style={{ background: 'rgba(255,255,255,0.03)' }}>
            <span className="text-white/20 text-[11px] font-mono mt-0.5 flex-shrink-0">{String(i + 1).padStart(2, '0')}</span>
            <p className="text-[12px] text-white/55 leading-relaxed">{typeof item === 'string' ? item : item.recommendation || item.name || JSON.stringify(item)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── States ────────────────────────────────────────────────────────────────────

function LoadingState() {
  return (
    <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-2xl">
      <div className="border border-white/10 bg-white/[0.02] px-8 py-10">
        <div className="flex items-center gap-4 mb-6">
          <span className="w-4 h-4 border border-white/40 border-t-white/80 rounded-full animate-spin" />
          <p className="text-[11px] tracking-[0.25em] uppercase text-white/40">Running Analysis</p>
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-white mb-3">
          Biohacker engine is analyzing your markers
        </h2>
        <p className="text-[13px] text-white/35 leading-relaxed">
          Scoring biomarkers, identifying issues, and building your personalized protocol.
          This takes about 20–40 seconds.
        </p>
      </div>
    </main>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-2xl">
      <div className="border border-red-500/20 bg-red-500/[0.04] px-8 py-8">
        <p className="text-[10px] tracking-[0.3em] uppercase text-red-400/60 mb-3">Analysis Failed</p>
        <h2 className="text-2xl font-bold text-white mb-3">Something went wrong</h2>
        <p className="text-[13px] text-white/40 leading-relaxed mb-6">{message || 'An unexpected error occurred. Please try again.'}</p>
        <button
          onClick={onRetry}
          className="text-[12px] tracking-[0.22em] uppercase text-white/50 hover:text-white border border-white/20 hover:border-white/50 px-6 py-2.5 transition-all duration-200"
        >
          Try Again
        </button>
      </div>
    </main>
  );
}

function ResultsState({ result, onReset }) {
  const { healthReport, monitoredIssues = [], protocol = {} } = result;

  return (
    <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-4xl">
      <button
        onClick={onReset}
        className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors duration-200 mb-10 inline-block"
      >
        ← Run Another Test
      </button>

      {/* Header */}
      <div className="anim-fade-up-1 flex flex-wrap items-start justify-between gap-8 mb-14">
        <div>
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-3">Biohacker Analysis</p>
          <h1 className="text-4xl font-bold tracking-tight text-white leading-tight">
            Your Biomarker<br />Results
          </h1>
          {healthReport?.biologicalAge && (
            <p className="text-[13px] text-white/40 mt-3">
              Estimated biological age: <span className="text-white/70">{healthReport.biologicalAge}</span>
            </p>
          )}
        </div>
        <ScoreRing score={healthReport?.score} />
      </div>

      {/* Monitored Issues */}
      {monitoredIssues.length > 0 && (
        <div className="anim-fade-up-2 mb-14">
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-6">Monitored Issues</p>
          <div className="space-y-px">
            {monitoredIssues.map((issue, i) => (
              <div key={i} className="border border-white/10 bg-white/[0.02] px-6 py-5">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <h3 className="text-[14px] font-semibold text-white/80 tracking-wide">
                    {issue.issue || issue.name || issue.title}
                  </h3>
                  <span className="text-[9px] font-mono text-white/20 flex-shrink-0 mt-0.5">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                </div>
                {issue.rootCause && (
                  <p className="text-[12px] text-white/40 leading-relaxed mb-3">
                    <span className="text-white/20 uppercase tracking-widest text-[9px] mr-2">Root cause</span>
                    {issue.rootCause}
                  </p>
                )}
                {issue.recommendedActions?.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {issue.recommendedActions.map((action, j) => (
                      <div key={j} className="flex items-start gap-2">
                        <span className="text-white/25 mt-1 flex-shrink-0">→</span>
                        <p className="text-[12px] text-white/45 leading-relaxed">{action}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Protocol */}
      {(protocol.lifestyle?.length || protocol.nutrition?.length || protocol.supplements?.length || protocol.diagnosticTests?.length) && (
        <div className="anim-fade-up-3 mb-14">
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-6">Your Protocol</p>
          <div className="space-y-6">
            <ProtocolList title="Supplements" items={protocol.supplements} />
            <ProtocolList title="Nutrition" items={protocol.nutrition} />
            <ProtocolList title="Lifestyle" items={protocol.lifestyle} />
            <ProtocolList title="Diagnostic Tests" items={protocol.diagnosticTests} />
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <div className="border-l border-white/10 pl-5">
        <p className="text-[11px] text-white/20 leading-relaxed max-w-xl">
          This analysis is generated by AI for informational and research purposes only.
          It does not constitute medical advice. Consult a licensed physician before
          making any health or supplementation decisions.
        </p>
      </div>
    </main>
  );
}

// ── Form ──────────────────────────────────────────────────────────────────────

function FormState({ onSubmit }) {
  const { data: session } = useSession();

  const [mode, setMode]       = useState('file'); // 'file' | 'manual'
  const [values, setValues]   = useState({});
  const [age, setAge]         = useState('');
  const [sex, setSex]         = useState('');
  const [goals, setGoals]     = useState([]);
  const [fetching, setFetching] = useState(false);

  // File mode state
  const [history, setHistory]         = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedId, setSelectedId]   = useState('');

  // Fetch user's analysis history when switching to file mode
  useEffect(() => {
    if (mode !== 'file' || !session?.user) return;
    const userKey = session.user.discordId || session.user.email;
    if (!userKey) return;

    setHistoryLoading(true);
    fetch(`${API}/analysis/history/${encodeURIComponent(userKey)}`)
      .then(r => r.json())
      .then(rows => {
        const completed = (rows || []).filter(r => r.status === 'complete');
        setHistory(completed);
        if (completed.length > 0) setSelectedId(completed[0].submission_id);
      })
      .catch(() => {})
      .finally(() => setHistoryLoading(false));
  }, [mode, session]);

  function setValue(name, val) {
    setValues(prev => val === '' ? (({ [name]: _, ...rest }) => rest)(prev) : { ...prev, [name]: parseFloat(val) });
  }

  function toggleGoal(goal) {
    setGoals(prev => prev.includes(goal) ? prev.filter(g => g !== goal) : [...prev, goal]);
  }

  const patientContext = () => {
    const ctx = {};
    if (age)          ctx.age   = parseInt(age, 10);
    if (sex)          ctx.sex   = sex;
    if (goals.length) ctx.goals = goals.map(g => g.toLowerCase());
    return ctx;
  };

  async function handleFileSubmit(e) {
    e.preventDefault();
    if (!selectedId || goals.length === 0) return;

    setFetching(true);
    // Fetch full analysis to get biomarkers
    const res  = await fetch(`${API}/analysis/analysis/${selectedId}`);
    const data = await res.json();
    const biomarkers = data.biomarkers || [];
    if (biomarkers.length === 0) return;

    // Convert [{ name, value }] → { name: value }
    const labData = {};
    for (const b of biomarkers) {
      if (b.name && b.value != null) labData[b.name] = b.value;
    }

    onSubmit({ labData, patientContext: patientContext() });
  }

  function handleManualSubmit(e) {
    e.preventDefault();
    if (Object.keys(values).length === 0) return;
    onSubmit({ labData: values, patientContext: patientContext() });
  }

  const filledCount = Object.keys(values).length;

  // ── Shared: context + goals block ──────────────────────────────────────────
  const ContextBlock = () => (
    <div className="mb-8 pb-8" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
      <p className="text-[10px] tracking-[0.2em] uppercase text-white/20 mb-4">Patient Context</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <div>
          <label className="block text-[11px] text-white/30 mb-1.5 tracking-wide">Age</label>
          <input
            type="number" min="1" max="120" placeholder="e.g. 33"
            value={age} onChange={e => setAge(e.target.value)}
            className="w-full bg-white/[0.04] border border-white/10 px-3 py-2.5 text-[13px] text-white/70 placeholder-white/15 focus:outline-none focus:border-white/30 transition-colors"
          />
        </div>
        <div>
          <label className="block text-[11px] text-white/30 mb-1.5 tracking-wide">Sex</label>
          <select
            value={sex} onChange={e => setSex(e.target.value)}
            className="w-full bg-[#0a0a0a] border border-white/10 px-3 py-2.5 text-[13px] text-white/70 focus:outline-none focus:border-white/30 transition-colors"
          >
            <option value="">Select</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </div>
      </div>
      <div>
        <label className="block text-[11px] text-white/30 mb-2 tracking-wide">Goals <span className="text-white/20">(required)</span></label>
        <div className="flex flex-wrap gap-2">
          {GOAL_OPTIONS.map(goal => (
            <button
              key={goal} type="button"
              onClick={() => toggleGoal(goal)}
              className={`text-[11px] tracking-wide px-3 py-1.5 border transition-all duration-200 ${
                goals.includes(goal)
                  ? 'border-white/50 text-white bg-white/[0.06]'
                  : 'border-white/10 text-white/30 hover:border-white/25 hover:text-white/50'
              }`}
            >
              {goal}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-4xl">
      <Link
        href="/lab/order"
        className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors duration-200 mb-10 inline-block"
      >
        ← Back
      </Link>

      <div className="anim-fade-up-1 mb-10">
        <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-4">Biomarker Testing</p>
        <h1 className="text-4xl font-bold tracking-tight text-white leading-tight mb-3">
          Enter Your<br />Lab Values
        </h1>
      </div>

      {/* Mode toggle */}
      <div className="anim-fade-up-2 flex mb-10">
        {[
          { key: 'file',   label: 'Use uploaded file' },
          { key: 'manual', label: 'Enter manually' },
        ].map(({ key, label }) => (
          <button
            key={key} type="button"
            onClick={() => setMode(key)}
            className={`text-[12px] tracking-[0.15em] uppercase px-5 py-2.5 border-b-2 transition-all duration-200 ${
              mode === key
                ? 'border-white text-white'
                : 'border-white/10 text-white/30 hover:text-white/50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── File mode ───────────────────────────────────────────────────────── */}
      {mode === 'file' && (
        <form onSubmit={handleFileSubmit}>
          <ContextBlock />

          <div className="mb-10">
            <p className="text-[10px] tracking-[0.2em] uppercase text-white/20 mb-4">Select Bloodwork Upload</p>

            {historyLoading && (
              <div className="flex items-center gap-3 text-[12px] text-white/30">
                <span className="w-3 h-3 border border-white/20 border-t-white/50 rounded-full animate-spin" />
                Loading your analyses…
              </div>
            )}

            {!historyLoading && history.length === 0 && (
              <div className="border border-white/[0.07] bg-white/[0.02] px-6 py-5">
                <p className="text-[13px] text-white/40 mb-3">No completed bloodwork analyses found.</p>
                <Link
                  href="/lab/upload"
                  className="text-[11px] tracking-[0.2em] uppercase text-white/30 hover:text-white/60 transition-colors"
                >
                  Upload bloodwork first →
                </Link>
              </div>
            )}

            {!historyLoading && history.length > 0 && (
              <div className="space-y-2">
                {history.map(row => (
                  <label
                    key={row.submission_id}
                    className={`flex items-center gap-4 px-5 py-4 border cursor-pointer transition-all duration-200 ${
                      selectedId === row.submission_id
                        ? 'border-white/30 bg-white/[0.04]'
                        : 'border-white/[0.07] bg-white/[0.01] hover:border-white/15'
                    }`}
                  >
                    <input
                      type="radio" name="analysis"
                      value={row.submission_id}
                      checked={selectedId === row.submission_id}
                      onChange={() => setSelectedId(row.submission_id)}
                      className="accent-white"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] text-white/70 truncate">{row.file_name || 'Bloodwork file'}</p>
                      <p className="text-[11px] text-white/25 mt-0.5">
                        {new Date(row.completed_at || row.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </p>
                    </div>
                    {row.overall_score != null && (
                      <span className="text-[11px] font-mono text-white/30">
                        Score {row.overall_score}
                      </span>
                    )}
                  </label>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={fetching || !selectedId || goals.length === 0}
            className="inline-flex items-center gap-3 text-[13px] tracking-[0.22em] uppercase text-white
                       border border-white/35 px-8 py-4
                       transition-all duration-300
                       hover:border-white hover:bg-white/[0.06]
                       disabled:opacity-30 disabled:cursor-not-allowed"
          >
            {fetching ? (
              <>
                <span className="w-3.5 h-3.5 border border-white/30 border-t-white/70 rounded-full animate-spin" />
                Analyzing…
              </>
            ) : (
              <>
                Analyze
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </>
            )}
          </button>
          {goals.length === 0 && selectedId && (
            <p className="mt-3 text-[11px] text-white/20">Select at least one goal to continue</p>
          )}
        </form>
      )}

      {/* ── Manual mode ─────────────────────────────────────────────────────── */}
      {mode === 'manual' && (
        <form onSubmit={handleManualSubmit}>
          <ContextBlock />

          <div className="space-y-8 mb-12">
            {SECTIONS.map(({ label, fields }) => (
              <div key={label}>
                <p className="text-[10px] tracking-[0.2em] uppercase text-white/20 mb-3">{label}</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {fields.map(field => (
                    <div key={field}>
                      <label className="block text-[11px] text-white/35 mb-1 leading-tight">{field}</label>
                      <input
                        type="number" step="any" placeholder="—"
                        value={values[field] ?? ''}
                        onChange={e => setValue(field, e.target.value)}
                        className="w-full bg-white/[0.03] border border-white/[0.08] px-3 py-2 text-[13px] text-white/70 placeholder-white/10 focus:outline-none focus:border-white/25 transition-colors"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-6">
            <button
              type="submit"
              disabled={loading || filledCount === 0}
              className="inline-flex items-center gap-3 text-[13px] tracking-[0.22em] uppercase text-white
                         border border-white/35 px-8 py-4
                         transition-all duration-300
                         hover:border-white hover:bg-white/[0.06]
                         disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <span className="w-3.5 h-3.5 border border-white/30 border-t-white/70 rounded-full animate-spin" />
                  Analyzing…
                </>
              ) : (
                <>
                  Analyze {filledCount > 0 ? `(${filledCount} marker${filledCount !== 1 ? 's' : ''})` : ''}
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </>
              )}
            </button>
            {filledCount === 0 && (
              <p className="text-[11px] text-white/20">Enter at least one marker to run analysis</p>
            )}
          </div>
        </form>
      )}
    </main>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function TestPage() {
  const [state,   setState]  = useState('form'); // form | loading | results | error
  const [result,  setResult] = useState(null);
  const [error,   setError]  = useState(null);

  async function handleSubmit({ labData, patientContext }) {
    setState('loading');
    try {
      const res = await fetch(`${API}/analysis/engine`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ labData, patientContext }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Analysis failed');
      }
      setResult(json.data);
      setState('results');
    } catch (err) {
      setError(err.message);
      setState('error');
    }
  }

  return (
    <>
      <Head>
        <title>Biomarker Test — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        {state === 'form'    && <FormState    onSubmit={handleSubmit} />}
        {state === 'loading' && <LoadingState />}
        {state === 'results' && <ResultsState result={result} onReset={() => setState('form')} />}
        {state === 'error'   && <ErrorState   message={error} onRetry={() => setState('form')} />}
      </div>
    </>
  );
}
