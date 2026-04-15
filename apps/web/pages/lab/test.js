import { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Navbar from '../../components/Navbar';
import { getProtocolSections, normalizeBiohackerResult } from '../../lib/biohackerResult';
import { apiFetch } from '../../lib/apiClient';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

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

function resolveText(item) {
  if (typeof item === 'string') return { primary: item, details: [] };
  if (typeof item !== 'object' || item === null) return { primary: String(item), details: [] };

  const primary = item.label || item.recommendation || item.name || item.title || item.text || JSON.stringify(item);
  const details = [
    ['What it looks like', item.whatItLooksLike],
    ['Why adopt this', item.whyAdoptThis],
    ['Examples', Array.isArray(item.examples) && item.examples.length ? item.examples.join(' | ') : null],
    ['What it is', item.whatItIs],
    ['Why it matters', item.whyItMatters],
    ['How to use it', item.howToUseIt],
    ['Monitoring', item.monitoring],
    ['How to take it', item.howToTakeIt],
    ['Why test it', item.whyTestIt],
    ['Detail', item.detail],
    ['Description', item.description],
    ['Rationale', item.rationale],
    ['Dosing', item.dosing],
  ].filter(([, value]) => typeof value === 'string' && value.trim().length > 0);

  return { primary, details };
}

function ProtocolList({ title, items }) {
  if (!items?.length) return null;
  return (
    <div>
      <p className="text-[10px] tracking-[0.25em] uppercase text-white/25 mb-2">{title}</p>
      <div className="space-y-1">
        {items.map((item, i) => {
          const { primary, details } = resolveText(item);
          return (
            <div key={i} className="flex gap-3 px-4 py-2.5 rounded" style={{ background: 'rgba(255,255,255,0.03)' }}>
              <span className="text-white/20 text-[11px] font-mono mt-0.5 flex-shrink-0">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <p className="text-[12px] text-white/55 leading-relaxed">{primary}</p>
                {details.map(([label, value]) => (
                  <p key={label} className="text-[11px] text-white/30 mt-1 leading-relaxed">
                    <span className="text-white/20 uppercase tracking-[0.16em] text-[9px] mr-2">{label}</span>
                    {value}
                  </p>
                ))}
              </div>
            </div>
          );
        })}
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
          This can take up to 5 minutes.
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

function ResultsState({ result, onReset, patientName }) {
  const normalizedResult = normalizeBiohackerResult(result);
  const { healthReport = {}, monitoredIssues = [], protocol = {}, disclaimer } = normalizedResult;
  const bioAge = healthReport.biologicalAge;
  const [pdfLoading, setPdfLoading] = useState(false);
  const protocolSections = getProtocolSections(protocol);

  async function handleDownloadPDF() {
    setPdfLoading(true);
    try {
      const res = await apiFetch('/analysis/action-plan-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: normalizedResult,
          patientName,
          date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        }),
      });
      if (!res.ok) throw new Error('PDF generation failed');
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = 'vril-action-plan.pdf';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('[pdf]', err);
    } finally {
      setPdfLoading(false);
    }
  }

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
          {healthReport.scoreLabel && (
            <p className="text-[13px] text-white/35 mt-3 max-w-sm leading-relaxed">{healthReport.scoreLabel}</p>
          )}
          {bioAge && (
            <p className="text-[13px] text-white/40 mt-2">
              Biological age: <span className="text-white/70">{bioAge.estimate ?? bioAge}</span>
              {bioAge.comparison && <span className="text-white/25 ml-2">— {bioAge.comparison}</span>}
            </p>
          )}
        </div>
        <div className="flex flex-col items-center gap-4">
          <ScoreRing score={healthReport.score} />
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
          {healthReport.biomarkerSummary && (
            <div className="flex gap-4 text-center">
              {[
                { label: 'Optimal',     val: healthReport.biomarkerSummary.optimal },
                { label: 'In Range',    val: healthReport.biomarkerSummary.inRange },
                { label: 'Out of Range',val: healthReport.biomarkerSummary.outOfRange },
              ].map(({ label, val }) => val != null && (
                <div key={label}>
                  <p className="text-[15px] font-bold text-white/80">{val}</p>
                  <p className="text-[9px] tracking-widest uppercase text-white/20">{label}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Category grades */}
      {healthReport.categoryGrades?.length > 0 && (
        <div className="anim-fade-up-1 mb-12">
          <p className="text-[10px] tracking-[0.3em] uppercase text-white/25 mb-3">Category Grades</p>
          <div className="flex flex-wrap gap-2">
            {healthReport.categoryGrades.map(({ name, grade }) => (
              <div key={name} className="flex items-center gap-2 px-4 py-2 border border-white/10 bg-white/[0.02]">
                <span className="text-[13px] font-bold text-white/70">{grade}</span>
                <span className="text-[11px] text-white/35">{name}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Monitored Issues */}
      {monitoredIssues.length > 0 && (
        <div className="anim-fade-up-2 mb-14">
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-6">Monitored Issues</p>
          <div className="space-y-px">
            {monitoredIssues.map((issue, i) => (
              <div key={i} className="border border-white/10 bg-white/[0.02] px-6 py-5">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <h3 className="text-[14px] font-semibold text-white/80 tracking-wide">
                    {issue.issue || issue.name || issue.title || issue.label || `Issue ${i + 1}`}
                  </h3>
                  <span className="text-[9px] font-mono text-white/20 flex-shrink-0 mt-0.5">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                </div>
                {(issue.rootCause || issue.cause || issue.description) && (
                  <p className="text-[12px] text-white/40 leading-relaxed mb-3">
                    <span className="text-white/20 uppercase tracking-widest text-[9px] mr-2">Root cause</span>
                    {issue.rootCause || issue.cause || issue.description}
                  </p>
                )}
                {(issue.recommendedActions || issue.actions || issue.recommendations)?.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {(issue.recommendedActions || issue.actions || issue.recommendations).map((action, j) => (
                      <div key={j} className="flex items-start gap-2">
                        <span className="text-white/25 mt-1 flex-shrink-0">→</span>
                        <p className="text-[12px] text-white/45 leading-relaxed">
                          {typeof action === 'string' ? action : action.label || action.text || JSON.stringify(action)}
                        </p>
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
      {protocolSections.length > 0 && (
        <div className="anim-fade-up-3 mb-14">
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-6">Your Protocol</p>
          <div className="space-y-6">
            {protocolSections.map(section => (
              <ProtocolList key={section.title} title={section.title} items={section.items} />
            ))}
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <div className="border-l border-white/10 pl-5">
        <p className="text-[11px] text-white/20 leading-relaxed max-w-xl">
          {disclaimer || (
            <>
              This analysis is generated by AI for informational and research purposes only.
              It does not constitute medical advice. Consult a licensed physician before
              making any health or supplementation decisions.
            </>
          )}
        </p>
      </div>
    </main>
  );
}

// ── Form ──────────────────────────────────────────────────────────────────────

function FormState({ onSubmit, priorAnalysis, waitlistSubmission }) {
  const { data: session } = useSession();
  const isFollowUp = !!priorAnalysis;

  const priorCtx = priorAnalysis?.patient_context || {};
  const [age, setAge]           = useState(priorCtx.age != null ? String(priorCtx.age) : '');
  const [sex, setSex]           = useState(priorCtx.sex || '');
  const [goals, setGoals]       = useState(
    priorCtx.goals?.map(g => GOAL_OPTIONS.find(o => o.toLowerCase() === g) || g) || []
  );
  const [file, setFile]         = useState(null);
  // When true, use the waitlist pre-loaded file instead of a new upload
  const [useWaitlistFile, setUseWaitlistFile] = useState(!!waitlistSubmission);

  // When waitlist data loads asynchronously, pre-fill empty fields
  useEffect(() => {
    if (waitlistSubmission && !isFollowUp) {
      if (!age  && waitlistSubmission.age  != null) setAge(String(waitlistSubmission.age));
      if (!sex  && waitlistSubmission.sex)           setSex(waitlistSubmission.sex);
      if (goals.length === 0 && waitlistSubmission.goals?.length) {
        setGoals(
          waitlistSubmission.goals.map(
            g => GOAL_OPTIONS.find(o => o.toLowerCase() === g.toLowerCase()) || g
          )
        );
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waitlistSubmission]);

  // Follow-up questionnaire state
  const [peptidesSince,    setPeptidesSince]    = useState('');
  const [lifestyleSince,   setLifestyleSince]   = useState('');
  const [otherSince,       setOtherSince]       = useState('');

  function toggleGoal(goal) {
    setGoals(prev => prev.includes(goal) ? prev.filter(g => g !== goal) : [...prev, goal]);
  }

  const buildPatientContext = () => {
    const ctx = {};
    if (age)          ctx.age   = parseInt(age, 10);
    if (sex)          ctx.sex   = sex;
    if (goals.length) ctx.goals = goals.map(g => g.toLowerCase());
    if (isFollowUp) {
      ctx.followUp = {
        interventionsSince: {
          ...(peptidesSince.trim()  && { peptides:  peptidesSince.trim()  }),
          ...(lifestyleSince.trim() && { lifestyle: lifestyleSince.trim() }),
          ...(otherSince.trim()     && { other:     otherSince.trim()     }),
        },
      };
    }
    return ctx;
  };

  async function handleFileSubmit(e) {
    e.preventDefault();
    const hasFile = useWaitlistFile ? !!waitlistSubmission : !!file;
    if (!hasFile || goals.length === 0) return;

    if (useWaitlistFile && waitlistSubmission) {
      onSubmit({
        mode:          'submission',
        submissionId:  waitlistSubmission.submissionId,
        patientContext: buildPatientContext(),
        priorAnalysisId: isFollowUp ? priorAnalysis?.id : undefined,
      });
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('patientContext', JSON.stringify(buildPatientContext()));
    if (isFollowUp) formData.append('priorAnalysisId', priorAnalysis.id);

    onSubmit({ formData, mode: 'file' });
  }

  // Prior analysis summary block (follow-up only)
  const priorSummaryBlock = isFollowUp && priorAnalysis && (
    <div className="mb-8 pb-8" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
      <p className="text-[10px] tracking-[0.2em] uppercase text-white/20 mb-4">Prior Test Summary</p>
      <div className="flex flex-wrap gap-6 mb-5">
        {priorAnalysis.health_score != null && (
          <div>
            <p className="text-[9px] tracking-widest uppercase text-white/20 mb-1">Score</p>
            <p className="text-2xl font-bold font-mono text-white/70">{priorAnalysis.health_score}</p>
          </div>
        )}
        {priorAnalysis.biological_age_estimate != null && (
          <div>
            <p className="text-[9px] tracking-widest uppercase text-white/20 mb-1">Bio Age</p>
            <p className="text-2xl font-bold font-mono text-white/70">{priorAnalysis.biological_age_estimate}</p>
          </div>
        )}
        <div>
          <p className="text-[9px] tracking-widest uppercase text-white/20 mb-1">Test Date</p>
          <p className="text-[13px] text-white/50">
            {new Date(priorAnalysis.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </p>
        </div>
      </div>

      <p className="text-[10px] tracking-[0.2em] uppercase text-white/20 mb-3">Since Your Last Test</p>
      <div className="space-y-3">
        <div>
          <label className="block text-[11px] text-white/30 mb-1.5">Peptides / compounds used</label>
          <textarea
            rows={2}
            placeholder="e.g. BPC-157 250mcg daily, TB-500 2mg/week for 8 weeks…"
            value={peptidesSince}
            onChange={e => setPeptidesSince(e.target.value)}
            className="w-full bg-white/[0.03] border border-white/[0.08] px-3 py-2.5 text-[13px] text-white/70 placeholder-white/15 focus:outline-none focus:border-white/25 transition-colors resize-none"
          />
        </div>
        <div>
          <label className="block text-[11px] text-white/30 mb-1.5">Lifestyle changes (sleep, diet, exercise, stress)</label>
          <textarea
            rows={2}
            placeholder="e.g. Added zone 2 cardio 3x/week, improved sleep to 8h, reduced alcohol…"
            value={lifestyleSince}
            onChange={e => setLifestyleSince(e.target.value)}
            className="w-full bg-white/[0.03] border border-white/[0.08] px-3 py-2.5 text-[13px] text-white/70 placeholder-white/15 focus:outline-none focus:border-white/25 transition-colors resize-none"
          />
        </div>
        <div>
          <label className="block text-[11px] text-white/30 mb-1.5">Other notes</label>
          <textarea
            rows={2}
            placeholder="Any other health events, medications, or context…"
            value={otherSince}
            onChange={e => setOtherSince(e.target.value)}
            className="w-full bg-white/[0.03] border border-white/[0.08] px-3 py-2.5 text-[13px] text-white/70 placeholder-white/15 focus:outline-none focus:border-white/25 transition-colors resize-none"
          />
        </div>
      </div>
    </div>
  );

  const contextBlock = (
    <div className="mb-8 pb-8" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
      <p className="text-[10px] tracking-[0.2em] uppercase text-white/20 mb-4">Patient Context</p>
      {!isFollowUp && (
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
      )}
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
        href={isFollowUp ? '/lab/dashboard' : '/lab/order'}
        className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors duration-200 mb-10 inline-block"
      >
        ← {isFollowUp ? 'Dashboard' : 'Back'}
      </Link>

      <div className="anim-fade-up-1 mb-10">
        <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-4">
          {isFollowUp ? 'Follow-Up Test' : 'Biomarker Testing'}
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-white leading-tight mb-3">
          {isFollowUp ? <>Follow-Up<br />Analysis</> : <>Enter Your<br />Lab Values</>}
        </h1>
        {isFollowUp && (
          <p className="text-[13px] text-white/30 max-w-sm leading-relaxed">
            Upload your new bloodwork and tell us what you&rsquo;ve changed since your last test.
            The engine will compare and track your progress.
          </p>
        )}
      </div>

      {/* ── File upload ─────────────────────────────────────────────────────── */}
      <form onSubmit={handleFileSubmit}>
        {priorSummaryBlock}
        {contextBlock}

        <div className="mb-10">
          <p className="text-[10px] tracking-[0.2em] uppercase text-white/20 mb-4">Bloodwork File</p>

          {/* Pre-loaded file from waitlist application */}
          {waitlistSubmission && useWaitlistFile ? (
            <div className="flex items-center gap-4 px-6 py-5 border border-white/20 bg-white/[0.03]">
              <svg className="w-4 h-4 text-white/40 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] text-white/70 truncate">{waitlistSubmission.fileName}</p>
                <p className="text-[11px] text-white/30 mt-0.5">Uploaded during application</p>
              </div>
              <button
                type="button"
                onClick={() => setUseWaitlistFile(false)}
                className="text-white/20 hover:text-white/50 transition-colors text-[11px] tracking-wide flex-shrink-0"
              >
                Upload different file
              </button>
            </div>
          ) : (
            <>
              <label
                className={`flex items-center gap-4 px-6 py-5 border cursor-pointer transition-all duration-200 ${
                  file
                    ? 'border-white/30 bg-white/[0.04]'
                    : 'border-white/[0.08] border-dashed hover:border-white/20'
                }`}
              >
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="hidden"
                  onChange={e => setFile(e.target.files?.[0] || null)}
                />
                <svg className="w-4 h-4 text-white/25 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
                </svg>
                <div className="flex-1 min-w-0">
                  {file ? (
                    <>
                      <p className="text-[13px] text-white/70 truncate">{file.name}</p>
                      <p className="text-[11px] text-white/25 mt-0.5">{(file.size / 1024).toFixed(0)} KB</p>
                    </>
                  ) : (
                    <p className="text-[13px] text-white/30">Click to upload — PDF, JPG, or PNG</p>
                  )}
                </div>
                {file && (
                  <button
                    type="button"
                    onClick={e => { e.preventDefault(); setFile(null); }}
                    className="text-white/20 hover:text-white/50 transition-colors text-[11px] tracking-wide"
                  >
                    Remove
                  </button>
                )}
              </label>
              {waitlistSubmission && (
                <button
                  type="button"
                  onClick={() => { setFile(null); setUseWaitlistFile(true); }}
                  className="mt-2 text-[11px] text-white/25 hover:text-white/45 transition-colors tracking-wide"
                >
                  ← Use my submitted file ({waitlistSubmission.fileName})
                </button>
              )}
            </>
          )}
        </div>

        <button
          type="submit"
          disabled={(useWaitlistFile ? !waitlistSubmission : !file) || goals.length === 0}
          className="inline-flex items-center gap-3 text-[13px] tracking-[0.22em] uppercase text-white
                     border border-white/35 px-8 py-4
                     transition-all duration-300
                     hover:border-white hover:bg-white/[0.06]
                     disabled:opacity-30 disabled:cursor-not-allowed"
        >
          Analyze
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
          </svg>
        </button>
        {(useWaitlistFile ? !waitlistSubmission : !file) && (
          <p className="mt-3 text-[11px] text-white/20">Upload a file to continue</p>
        )}
        {(useWaitlistFile ? !!waitlistSubmission : !!file) && goals.length === 0 && (
          <p className="mt-3 text-[11px] text-white/20">Select at least one goal to continue</p>
        )}
      </form>
    </main>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function TestPage() {
  const { data: session, status } = useSession();
  const router             = useRouter();
  const [state,   setState]  = useState('form');
  const [result,  setResult] = useState(null);
  const [error,   setError]  = useState(null);
  const [priorAnalysis,      setPriorAnalysis]      = useState(null);
  const [waitlistSubmission, setWaitlistSubmission] = useState(null); // { submissionId, fileName, age, sex, goals }
  const patientName = session?.user?.username || session?.user?.name || 'VRIL Member';
  const isFollowUp  = !!router.query.followUp;

  // Auth + payment gate
  useEffect(() => {
    if (status === 'unauthenticated') { router.replace('/lab/login'); return; }
    if (!session) return;
    apiFetch('/payment/access/me')
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error('Access check failed'))))
      .then(data => {
        if (!data.hasAccess) { router.replace('/lab/checkout'); return; }
        // Only redirect to dashboard if the user hasn't started/completed an analysis
        // on this page visit — prevents session refresh from redirecting away from results
        if (!isFollowUp && data.hasInitialTest && state === 'form') router.replace('/lab/dashboard');
      })
      .catch(() => {});
  }, [session, status, isFollowUp, state]);

  // Load waitlist submission (pre-filled bloodwork) for initial tests
  useEffect(() => {
    if (!session || isFollowUp) return;
    apiFetch('/payment/waitlist/me')
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => {
        if (data.submissionId && data.submissionFileName) {
          setWaitlistSubmission({
            submissionId: data.submissionId,
            fileName:     data.submissionFileName,
            age:          data.age   || null,
            sex:          data.sex   || null,
            goals:        data.goals || [],
          });
        }
      })
      .catch(() => {});
  }, [session, isFollowUp]);

  // Load prior analysis when ?followUp=id is in URL
  useEffect(() => {
    const id = router.query.followUp;
    if (!id) return;
    apiFetch(`/biohacker/${id}`)
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error('Could not load follow-up'))))
      .then(data => {
        if (data?.id) setPriorAnalysis(data);
      })
      .catch(() => {});
  }, [router.query.followUp]);

  async function handleSubmit({ labData, patientContext, formData, mode, submissionId, priorAnalysisId }) {
    setState('loading');
    try {
      let res;
      if (mode === 'file') {
        res = await apiFetch('/analysis/extract-and-run', {
          method: 'POST',
          body: formData,
        });
      } else if (mode === 'submission') {
        res = await apiFetch('/analysis/from-submission', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ submissionId, patientContext, priorAnalysisId }),
        });
      } else {
        res = await apiFetch('/analysis/engine', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ labData, patientContext, priorAnalysisId }),
        });
      }
      let json;
      try {
        json = await res.json();
      } catch {
        throw new Error(`Server returned non-JSON response (status ${res.status})`);
      }
      if (!res.ok || !json.success) {
        throw new Error(json.error || `Analysis failed (${res.status})`);
      }
      setResult(normalizeBiohackerResult(json.data));
      setState('results');
    } catch (err) {
      console.error('[biohacker] error:', err);
      setError(err.message);
      setState('error');
    }
  }

  return (
    <>
      <Head>
        <title>{priorAnalysis ? 'Follow-Up Test' : 'Biomarker Test'} — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

          <>
            {state === 'form'    && <FormState    onSubmit={handleSubmit} priorAnalysis={priorAnalysis} waitlistSubmission={waitlistSubmission} />}
            {state === 'loading' && <LoadingState />}
            {state === 'results' && <ResultsState result={result} onReset={() => setState('form')} patientName={patientName} />}
            {state === 'error'   && <ErrorState   message={error} onRetry={() => setState('form')} />}
          </>
      </div>
    </>
  );
}
