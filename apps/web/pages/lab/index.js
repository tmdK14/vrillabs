import Head from 'next/head';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Navbar from '../../components/Navbar';
import { getProtocolSections, normalizeBiohackerResult } from '../../lib/biohackerResult';
import { apiFetch } from '../../lib/apiClient';

const GOAL_OPTIONS = [
  'Longevity', 'Performance', 'Cardiovascular Health',
  'Hormone Optimization', 'Weight Loss', 'Cognitive Enhancement',
  'Muscle Building', 'Recovery',
];

// ── ScoreRing ─────────────────────────────────────────────────────────────────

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
            <div key={i} className="flex gap-3 px-4 py-2.5" style={{ background: 'rgba(255,255,255,0.03)' }}>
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

// ── Sub-states ────────────────────────────────────────────────────────────────

function LoadingState() {
  return (
    <div className="border border-white/10 bg-white/[0.02] px-8 py-10">
      <div className="flex items-center gap-4 mb-6">
        <span className="w-4 h-4 border border-white/40 border-t-white/80 rounded-full animate-spin" />
        <p className="text-[11px] tracking-[0.25em] uppercase text-white/40">Analyzing</p>
      </div>
      <h2 className="text-2xl font-bold tracking-tight text-white mb-3">
        Engine is analyzing your markers
      </h2>
      <p className="text-[13px] text-white/35 leading-relaxed">
        Scoring biomarkers, identifying issues, and building your personalized protocol.
        This can take up to 5 minutes.
      </p>
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="border border-red-500/20 bg-red-500/[0.04] px-8 py-8">
      <p className="text-[10px] tracking-[0.3em] uppercase text-red-400/60 mb-3">Failed</p>
      <h2 className="text-2xl font-bold text-white mb-3">Something went wrong</h2>
      <p className="text-[13px] text-white/40 leading-relaxed mb-6">{message || 'An unexpected error occurred. Please try again.'}</p>
      <button
        onClick={onRetry}
        className="text-[12px] tracking-[0.22em] uppercase text-white/50 hover:text-white border border-white/20 hover:border-white/50 px-6 py-2.5 transition-all duration-200"
      >
        Try Again
      </button>
    </div>
  );
}

// ── Baseline results (old Claude extraction format) ───────────────────────────

const STATUS_COLOR = {
  low:      { bg: 'rgba(251,191,36,0.08)',  border: 'rgba(251,191,36,0.25)',  text: '#fbbf24' },
  high:     { bg: 'rgba(248,113,113,0.08)', border: 'rgba(248,113,113,0.25)', text: '#f87171' },
  critical: { bg: 'rgba(239,68,68,0.12)',   border: 'rgba(239,68,68,0.35)',   text: '#ef4444' },
  normal:   { bg: 'rgba(74,222,128,0.06)',  border: 'rgba(74,222,128,0.15)',  text: '#4ade80' },
};

const CATEGORY_ORDER = ['hormones', 'lipids', 'cbc', 'metabolic', 'inflammation', 'liver', 'kidney', 'other'];

function BaselineResultsState({ result, onReset, patientName }) {
  const { biomarkers = [], overall_score, biological_age, insights = [], peptide_stack } = result;
  const [pdfLoading, setPdfLoading] = useState(false);

  async function handleDownloadPDF() {
    setPdfLoading(true);
    try {
      // Map baseline format → the exact shape the PDF engine expects.
      // Key differences from the display format:
      //   • biologicalAge must be { estimate, comparison } (never a plain value/null)
      //   • monitoredIssues items need { title, priority, summary, markers[], whatThisMeans,
      //     potentialCauses, recommendedActions[] } — the engine iterates issue.markers
      const abnormal = biomarkers.filter(b => b.status !== 'normal');
      const pdfData = {
        healthReport: {
          score: overall_score ?? 0,
          biologicalAge: biological_age != null
            ? (typeof biological_age === 'object'
                ? biological_age
                : { estimate: biological_age, comparison: null })
            : { estimate: null, comparison: null },
          scoreLabel: `Baseline scan — ${biomarkers.length} markers analyzed.`,
          categoryGrades: [],
          biomarkerSummary: {
            optimal:    biomarkers.filter(b => b.status === 'normal').length,
            inRange:    0,
            outOfRange: abnormal.length,
          },
        },
        monitoredIssues: abnormal.map(b => ({
          title:    b.name,
          priority: b.status === 'critical' ? 'high' : b.status === 'high' ? 'high' : 'medium',
          summary:  `${b.name} is ${b.status}. Recorded value: ${b.value} ${b.unit || ''}.`.trim(),
          markers: [{
            name:   b.name,
            value:  `${b.value}${b.unit ? ' ' + b.unit : ''}`,
            status: b.status === 'normal' ? 'optimal' : 'out-of-range',
          }],
          whatThisMeans: b.reference_min != null
            ? `Reference range: ${b.reference_min}–${b.reference_max} ${b.unit || ''}`
            : '',
          potentialCauses:    '',
          recommendedActions: [],
        })),
        protocol: {
          lifestyle:       { sleep: [], exercise: [], stress: [], environment: [] },
          nutrition:       [],
          peptides:        (peptide_stack?.stack || []).map(p => ({
            label:       p.compound,
            howToTakeIt: p.dosing    || '',
            rationale:   p.rationale || '',
            detail:      p.priority  ? `Priority: ${p.priority}` : '',
          })),
          supplements:     [],
          diagnosticTests: [],
          insights:        insights.map(text => ({ label: text })),
        },
        disclaimer: peptide_stack?.summary ||
          'This analysis is generated by AI for informational and research purposes only. ' +
          'Consult a licensed physician before making any health or supplementation decisions.',
      };

      const res = await apiFetch('/api/analysis/action-plan-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: pdfData,
          patientName,
          date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        }),
      }, { apiRoute: true });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `PDF generation failed (${res.status})`);
      }
      const blob = await res.blob();
      if (!blob.size) throw new Error('Server returned an empty PDF');
      const url = URL.createObjectURL(blob);
      const a   = document.createElement('a');
      a.style.display = 'none';
      a.href          = url;
      a.download      = 'vril-baseline-scan.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      console.error('[baseline pdf]', err);
    } finally {
      setPdfLoading(false);
    }
  }

  // Group biomarkers by category
  const grouped = {};
  for (const b of biomarkers) {
    const cat = b.category || 'other';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(b);
  }
  const categories = CATEGORY_ORDER.filter(c => grouped[c]);

  return (
    <div>
      <button
        onClick={onReset}
        className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors duration-200 mb-10 inline-block"
      >
        ← Back
      </button>

      {/* Header */}
      <div className="anim-fade-up-1 flex flex-wrap items-start justify-between gap-8 mb-14">
        <div>
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-3">Baseline Scan</p>
          <h1 className="text-4xl font-bold tracking-tight text-white leading-tight">
            Your Bloodwork<br />Results
          </h1>
          {biological_age != null && (
            <p className="text-[13px] text-white/40 mt-3">
              Biological age estimate: <span className="text-white/70">{biological_age}</span>
            </p>
          )}
        </div>
        {overall_score != null && (
          <div className="flex flex-col items-center gap-4">
            <ScoreRing score={overall_score} />
            <p className="text-[11px] text-white/30">{biomarkers.length} markers analyzed</p>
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
        )}
      </div>

      {/* Biomarkers by category */}
      {categories.length > 0 && (
        <div className="anim-fade-up-2 mb-14">
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-6">Biomarker Panel</p>
          <div className="space-y-8">
            {categories.map(cat => (
              <div key={cat}>
                <p className="text-[10px] tracking-[0.25em] uppercase text-white/20 mb-3">{cat}</p>
                <div className="space-y-px">
                  {grouped[cat].map((b, i) => {
                    const sc = STATUS_COLOR[b.status] || STATUS_COLOR.normal;
                    return (
                      <div key={i} className="flex items-center justify-between gap-4 px-5 py-3 border border-white/[0.06] bg-white/[0.02]">
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] text-white/70 font-medium">{b.name}</p>
                          {b.reference_min != null && b.reference_max != null && (
                            <p className="text-[11px] text-white/20 mt-0.5">
                              Ref: {b.reference_min}–{b.reference_max} {b.unit}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <span className="text-[13px] font-mono text-white/60">
                            {b.value} <span className="text-white/25 text-[11px]">{b.unit}</span>
                          </span>
                          <span
                            className="text-[9px] font-mono font-bold tracking-[0.12em] uppercase px-2 py-0.5"
                            style={{ background: sc.bg, border: `1px solid ${sc.border}`, color: sc.text }}
                          >
                            {b.status}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Insights */}
      {insights.length > 0 && (
        <div className="anim-fade-up-3 mb-14">
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-6">Insights</p>
          <div className="space-y-px">
            {insights.map((insight, i) => (
              <div key={i} className="flex gap-4 px-5 py-4 border border-white/[0.06] bg-white/[0.02]">
                <span className="text-[11px] font-mono text-white/20 flex-shrink-0 mt-0.5">{String(i + 1).padStart(2, '0')}</span>
                <p className="text-[13px] text-white/55 leading-relaxed">{insight}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Peptide Stack */}
      {peptide_stack?.stack?.length > 0 && (
        <div className="anim-fade-up-3 mb-14">
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-3">Peptide Stack</p>
          {peptide_stack.summary && (
            <p className="text-[13px] text-white/35 leading-relaxed mb-6 max-w-2xl">{peptide_stack.summary}</p>
          )}
          <div className="space-y-px">
            {peptide_stack.stack.map((item, i) => {
              const priorityColor = item.priority === 'high' ? '#4ade80' : item.priority === 'medium' ? '#fbbf24' : '#94a3b8';
              return (
                <div key={i} className="px-5 py-5 border border-white/[0.06] bg-white/[0.02]">
                  <div className="flex items-center gap-3 mb-2">
                    <p className="text-[14px] font-semibold text-white/80">{item.compound}</p>
                    <span className="text-[9px] font-mono uppercase tracking-widest px-2 py-0.5" style={{ color: priorityColor, background: `${priorityColor}14`, border: `1px solid ${priorityColor}40` }}>
                      {item.priority}
                    </span>
                  </div>
                  {item.rationale && (
                    <p className="text-[12px] text-white/40 leading-relaxed mb-2">{item.rationale}</p>
                  )}
                  {item.dosing && (
                    <p className="text-[11px] text-white/25">
                      <span className="text-white/15 uppercase tracking-widest text-[9px] mr-2">Dosing</span>
                      {item.dosing}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <div className="border-l border-white/10 pl-5">
        <p className="text-[11px] text-white/20 leading-relaxed max-w-xl">
          This analysis is generated by AI for informational and research purposes only.
          Peptide recommendations are for research use only. Consult a licensed physician
          before making any health or supplementation decisions.
        </p>
      </div>
    </div>
  );
}

// ── Deep Decode results (biohacker engine format) ─────────────────────────────

function ResultsState({ result, onReset, patientName }) {
  const normalizedResult = normalizeBiohackerResult(result);
  const { healthReport = {}, monitoredIssues = [], protocol = {}, disclaimer } = normalizedResult;
  const bioAge = healthReport.biologicalAge;
  const [pdfLoading, setPdfLoading] = useState(false);
  const protocolSections = getProtocolSections(protocol);

  async function handleDownloadPDF() {
    setPdfLoading(true);
    try {
      const res = await apiFetch('/api/analysis/action-plan-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: normalizedResult,
          patientName,
          date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        }),
      }, { apiRoute: true });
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
    <div>
      <button
        onClick={onReset}
        className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors duration-200 mb-10 inline-block"
      >
        ← Back
      </button>

      {/* Header */}
      <div className="anim-fade-up-1 flex flex-wrap items-start justify-between gap-8 mb-14">
        <div>
          <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-3">Deep Decode</p>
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
                { label: 'Optimal',      val: healthReport.biomarkerSummary.optimal },
                { label: 'In Range',     val: healthReport.biomarkerSummary.inRange },
                { label: 'Out of Range', val: healthReport.biomarkerSummary.outOfRange },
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
    </div>
  );
}

// ── Form ──────────────────────────────────────────────────────────────────────

function FormState({ onBaselineScan, onDeepDecode, hasInitialTest, savedContext }) {
  const [age, setAge]     = useState(savedContext?.age  || '');
  const [sex, setSex]     = useState(savedContext?.sex  || '');
  const [goals, setGoals] = useState(savedContext?.goals || []);
  const [file, setFile]   = useState(null);

  // Reconstruct the previously uploaded file from stored base64
  useEffect(() => {
    if (!savedContext?.fileData || !savedContext?.fileName) return;
    try {
      const binary  = atob(savedContext.fileData);
      const bytes   = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob    = new Blob([bytes], { type: savedContext.fileType });
      setFile(new File([blob], savedContext.fileName, { type: savedContext.fileType }));
    } catch { /* corrupt stored data — ignore */ }
  }, []);

  function toggleGoal(goal) {
    setGoals(prev => prev.includes(goal) ? prev.filter(g => g !== goal) : [...prev, goal]);
  }

  const canSubmit = !!file && goals.length > 0;

  const arrowIcon = (
    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
    </svg>
  );

  return (
    <div className="anim-fade-up-2">

      {/* ── Patient Context ────────────────────────────────────────────────── */}
      <div className="mb-8 pb-8" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <p className="text-[10px] tracking-[0.2em] uppercase text-white/20 mb-4">Patient Context</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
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
          <label className="block text-[11px] text-white/30 mb-2 tracking-wide">
            Goals <span className="text-white/20">(required)</span>
          </label>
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

      {/* ── Bloodwork File ─────────────────────────────────────────────────── */}
      <div className="mb-10">
        <p className="text-[10px] tracking-[0.2em] uppercase text-white/20 mb-4">Bloodwork File</p>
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
      </div>

      {/* ── Validation hints ───────────────────────────────────────────────── */}
      {!file && (
        <p className="mb-5 text-[11px] text-white/20">Upload a file to continue</p>
      )}
      {file && goals.length === 0 && (
        <p className="mb-5 text-[11px] text-white/20">Select at least one goal to continue</p>
      )}

      {/* ── CTA buttons ────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap gap-4 items-center">

        {/* Baseline Scan — secondary style */}
        <button
          type="button"
          disabled={!canSubmit}
          onClick={() => onBaselineScan({ file, age, sex, goals })}
          className="inline-flex items-center gap-3 text-[12px] tracking-[0.22em] uppercase
                     border border-white/20 text-white/55 px-7 py-3.5
                     hover:border-white/45 hover:text-white
                     transition-all duration-300
                     disabled:opacity-30 disabled:cursor-not-allowed"
        >
          Baseline Scan
          {arrowIcon}
        </button>

        {/* Deep Decode — primary style (or dashboard if initial test done) */}
        {hasInitialTest ? (
          <Link
            href="/lab/dashboard"
            className="inline-flex items-center gap-3 text-[13px] tracking-[0.22em] uppercase text-white
                       border border-white/35 px-8 py-4
                       hover:border-white hover:bg-white/[0.06]
                       transition-all duration-300"
          >
            View Dashboard
            {arrowIcon}
          </Link>
        ) : (
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => onDeepDecode({ file, age, sex, goals })}
            className="inline-flex items-center gap-3 text-[13px] tracking-[0.22em] uppercase text-white
                       border border-white/35 px-8 py-4
                       hover:border-white hover:bg-white/[0.06]
                       transition-all duration-300
                       disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Deep Decode
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </button>
        )}
      </div>

      {hasInitialTest && (
        <p className="mt-3 text-[11px] text-white/20">
          Deep Decode complete — follow-up testing available from your dashboard.
        </p>
      )}

      {/* ── Mode descriptions ──────────────────────────────────────────────── */}
      <div className="mt-10 pt-8 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div>
          <p className="text-[10px] tracking-[0.25em] uppercase text-white/20 mb-2">Baseline Scan</p>
          <p className="text-[12px] text-white/30 leading-relaxed">
            Biomarker extraction, health insights, and a personalised peptide stack. Results returned immediately.
          </p>
        </div>
        <div>
          <p className="text-[10px] tracking-[0.25em] uppercase text-white/20 mb-2">Deep Decode</p>
          <p className="text-[12px] text-white/30 leading-relaxed">
            32 precision biomarkers across 8 panels. You'll receive a comprehensive health report with a personalised optimisation protocol, plus 4 complimentary follow-ups over 12 months.
          </p>
        </div>
      </div>

      {/* ── Disclaimer ────────────────────────────────────────────────────── */}
      <div className="mt-10 border-l border-white/10 pl-5">
        <p className="text-[11px] text-white/20 leading-relaxed max-w-xl">
          VRIL Labs does not provide medical advice. All analyses are for informational and
          research purposes only. Consult a licensed physician before making any health decisions.
        </p>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function LabPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [state, setState]           = useState('form'); // 'form' | 'loading' | 'results' | 'error'
  const [result, setResult]         = useState(null);
  const [resultType, setResultType] = useState(null);  // 'baseline' | 'decode'
  const [error, setError]           = useState(null);
  const [hasInitialTest, setHasInitialTest] = useState(false);
  const [savedContext, setSavedContext]     = useState(null); // { age, sex, goals }
  const [contextReady, setContextReady]     = useState(false);

  const username    = session?.user?.username || session?.user?.name || 'researcher';
  const patientName = session?.user?.username || session?.user?.name || 'VRIL Member';

  // localStorage key scoped to user so context doesn't bleed between accounts
  const contextKey = session?.user?.email
    ? `vril_patient_context_${session.user.email}`
    : null;

  async function savePatientContext({ age, sex, goals, file }) {
    if (!contextKey) return;
    try {
      const ctx = { age, sex, goals };
      // Store file as base64 if it's small enough for localStorage (~3 MB limit)
      if (file && file.size < 3 * 1024 * 1024) {
        const buffer = await file.arrayBuffer();
        const bytes  = new Uint8Array(buffer);
        let binary   = '';
        const chunk  = 8192;
        for (let i = 0; i < bytes.length; i += chunk) {
          binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
        }
        ctx.fileData = btoa(binary);
        ctx.fileName = file.name;
        ctx.fileType = file.type || 'application/octet-stream';
      }
      localStorage.setItem(contextKey, JSON.stringify(ctx));
      setSavedContext(ctx);
    } catch { /* storage quota / private mode — fail silently */ }
  }

  const didCheckRef = useRef(false);
  useEffect(() => {
    if (status === 'unauthenticated') { router.replace('/lab/login'); return; }
    if (!session || didCheckRef.current) return;
    didCheckRef.current = true;

    // Load persisted patient context then mark ready so FormState initialises with correct values
    if (contextKey) {
      try {
        const stored = localStorage.getItem(contextKey);
        if (stored) setSavedContext(JSON.parse(stored));
      } catch { /* ignore */ }
    }
    setContextReady(true);

    apiFetch('/payment/access/me')
      .then(async r => r.ok ? r.json() : Promise.reject())
      .then(data => { if (data.hasInitialTest) setHasInitialTest(true); })
      .catch(() => {});
  }, [session, status, router]);

  if (status === 'loading' || status === 'unauthenticated') return null;

  async function handleBaselineScan({ file, age, sex, goals }) {
    setState('loading');
    try {
      const patientContext = {};
      if (age)          patientContext.age   = parseInt(age, 10);
      if (sex)          patientContext.sex   = sex;
      if (goals.length) patientContext.goals = goals.map(g => g.toLowerCase());

      const formData = new FormData();
      formData.append('file', file);
      formData.append('patientContext', JSON.stringify(patientContext));

      // Baseline scan goes through the Next.js proxy (no direct) — it's fast
      // enough that the proxy won't time out, and avoids CORS issues.
      const res = await apiFetch('/analysis/baseline-scan', { method: 'POST', body: formData });
      let json;
      try { json = await res.json(); }
      catch { throw new Error(`Server returned non-JSON response (status ${res.status})`); }
      if (!res.ok || !json.success) throw new Error(json.error || `Scan failed (${res.status})`);

      // Persist patient context (including file) so form is pre-filled next visit
      savePatientContext({ age, sex, goals, file });

      setResult(json.data);      // raw old format — not normalized through biohacker normalizer
      setResultType('baseline'); // Baseline Scan does NOT set hasInitialTest
      setState('results');
    } catch (err) {
      console.error('[baseline-scan] error:', err);
      setError(err.message);
      setState('error');
    }
  }

  async function handleDeepDecode({ file, age, sex, goals }) {
    setState('loading');
    try {
      const patientContext = {};
      if (age)          patientContext.age   = parseInt(age, 10);
      if (sex)          patientContext.sex   = sex;
      if (goals.length) patientContext.goals = goals.map(g => g.toLowerCase());

      const formData = new FormData();
      formData.append('file', file);
      formData.append('patientContext', JSON.stringify(patientContext));

      const res = await apiFetch('/api/analysis/extract-and-run', { method: 'POST', body: formData }, { apiRoute: true });
      let json;
      try { json = await res.json(); }
      catch { throw new Error(`Server returned non-JSON response (status ${res.status})`); }
      if (!res.ok || !json.success) throw new Error(json.error || `Analysis failed (${res.status})`);

      // Persist patient context (including file) so form is pre-filled next visit
      savePatientContext({ age, sex, goals, file });

      setResult(normalizeBiohackerResult(json.data));
      setResultType('decode');
      setHasInitialTest(true);
      setState('results');
    } catch (err) {
      console.error('[deep-decode] error:', err);
      setError(err.message);
      setState('error');
    }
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

        <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-4xl">

          {/* ── Header ──────────────────────────────────────────────────────── */}
          <div className="anim-fade-up-1 mb-12 flex items-start justify-between gap-6 flex-wrap">
            <div>
              <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-4">The Lab</p>
              <h1 className="text-4xl font-bold tracking-tight text-white leading-tight">
                Welcome back,<br />
                <span className="text-white/50">{username}</span>
              </h1>
            </div>
            {hasInitialTest && state === 'form' && (
              <Link
                href="/lab/dashboard"
                className="mt-2 inline-flex items-center gap-2 text-[11px] tracking-[0.22em] uppercase
                           text-white/40 hover:text-white border border-white/10 hover:border-white/30
                           px-5 py-2.5 transition-all duration-200"
              >
                Dashboard
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </Link>
            )}
          </div>

          {/* ── States ────────────────────────────────────────────────────────── */}
          {state === 'form'    && contextReady && <FormState onBaselineScan={handleBaselineScan} onDeepDecode={handleDeepDecode} hasInitialTest={hasInitialTest} savedContext={savedContext} />}
          {state === 'loading' && <LoadingState />}
          {state === 'results' && resultType === 'baseline' && <BaselineResultsState result={result} onReset={() => setState('form')} patientName={patientName} />}
          {state === 'results' && resultType === 'decode'   && <ResultsState result={result} onReset={() => setState('form')} patientName={patientName} />}
          {state === 'error'   && <ErrorState message={error} onRetry={() => setState('form')} />}

        </main>
      </div>
    </>
  );
}
