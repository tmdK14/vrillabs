import Head from 'next/head';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Navbar from '../../components/Navbar';
import { getProtocolSections, normalizeBiohackerResult } from '../../lib/biohackerResult';
import { apiFetch } from '../../lib/apiClient';
import useIsMobile from '../../lib/useIsMobile';

const GOAL_OPTIONS = [
  'Longevity', 'Performance', 'Cardiovascular Health',
  'Hormone Optimization', 'Weight Loss', 'Cognitive Enhancement',
  'Muscle Building', 'Recovery',
];

// ── ScoreRing ─────────────────────────────────────────────────────────────────

function ScoreRing({ score, size = 110 }) {
  if (score == null) return null;
  const r = size * 0.38;
  const color = score >= 75 ? '#4ade80' : score >= 50 ? '#facc15' : '#f87171';
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (score / 100) * circumference;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="6" />
      <circle
        cx={size/2} cy={size/2} r={r} fill="none"
        stroke={color} strokeWidth="6"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size/2} ${size/2})`}
        style={{ transition: 'stroke-dashoffset 1.2s ease' }}
      />
      <text x={size/2} y={size/2 + 6} textAnchor="middle" fill="white" fontSize={size * 0.18} fontWeight="bold">{score}</text>
    </svg>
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
      <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.28em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.48)', marginBottom: '12px' }}>{title}</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
        {items.map((item, i) => {
          const { primary, details } = resolveText(item);
          return (
            <div key={i} style={{ display: 'flex', gap: '16px', padding: '12px 16px', background: 'rgba(255,255,255,0.03)' }}>
              <span style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', color: 'rgba(255,255,255,0.35)', marginTop: '2px', flexShrink: 0 }}>{String(i + 1).padStart(2, '0')}</span>
              <div>
                <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.76)', lineHeight: 1.6 }}>{primary}</p>
                {details.map(([label, value]) => (
                  <p key={label} style={{ fontSize: '11px', color: 'rgba(255,255,255,0.55)', marginTop: '6px', lineHeight: 1.55 }}>
                    <span style={{ fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.18em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.38)', marginRight: '8px' }}>{label}</span>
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

const LOADING_PHRASES = {
  baseline: ['Reading biomarkers', 'Cross-referencing panels', 'Building insights', 'Compiling stack'],
  decode:   ['Parsing bloodwork', 'Mapping patterns', 'Scoring categories', 'Building protocol'],
};

function LoadingState({ type }) {
  const phrases = LOADING_PHRASES[type] || LOADING_PHRASES.baseline;
  const [idx, setIdx] = useState(0);
  const [fade, setFade] = useState(true);

  useEffect(() => {
    const t = setInterval(() => {
      setFade(false);
      setTimeout(() => { setIdx(i => (i + 1) % phrases.length); setFade(true); }, 260);
    }, 1800);
    return () => clearInterval(t);
  }, [phrases.length]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '28px' }}>
      <div style={{ display: 'flex', gap: '8px' }}>
        {[0, 1, 2].map(i => (
          <span key={i} style={{
            display: 'block', width: '5px', height: '5px', borderRadius: '50%',
            background: 'rgba(255,255,255,0.6)',
            animation: `flowDot 1.4s ease-in-out ${i * 0.22}s infinite`,
          }} />
        ))}
      </div>
      <p style={{
        fontFamily: 'var(--f--mono)', fontSize: '11px', letterSpacing: '0.3em',
        textTransform: 'uppercase', color: 'rgba(255,255,255,0.60)',
        transition: 'opacity 0.26s ease',
        opacity: fade ? 1 : 0,
      }}>
        {phrases[idx]}
      </p>
      <p style={{ fontFamily: 'var(--f-sans)', fontSize: '12px', color: 'rgba(255,255,255,0.38)' }}>
        {type === 'baseline' ? 'Results in under 60 seconds' : 'Please keep this tab open'}
      </p>
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div style={{ padding: '48px 0' }}>
      <p style={{ fontSize: '13px', color: 'rgba(248,113,113,0.85)', marginBottom: '20px', lineHeight: 1.6 }}>
        {message || 'Something went wrong. Please try again.'}
      </p>
      <button onClick={onRetry}
        style={{
          fontFamily: 'var(--f--mono)', fontSize: '11px', letterSpacing: '0.22em', textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.65)', border: '1px solid rgba(255,255,255,0.25)',
          padding: '10px 20px', background: 'transparent', cursor: 'pointer',
          transition: 'all 0.2s',
        }}>
        Try Again
      </button>
    </div>
  );
}

// ── Baseline results ──────────────────────────────────────────────────────────

const STATUS_COLOR = {
  low:      { bg: 'rgba(251,191,36,0.08)',  border: 'rgba(251,191,36,0.30)',  text: '#fbbf24' },
  high:     { bg: 'rgba(248,113,113,0.08)', border: 'rgba(248,113,113,0.30)', text: '#f87171' },
  critical: { bg: 'rgba(239,68,68,0.12)',   border: 'rgba(239,68,68,0.40)',   text: '#ef4444' },
  normal:   { bg: 'rgba(74,222,128,0.08)',  border: 'rgba(74,222,128,0.22)',  text: '#4ade80' },
};

const CATEGORY_ORDER = ['hormones', 'lipids', 'cbc', 'metabolic', 'inflammation', 'liver', 'kidney', 'other'];

function SectionLabel({ children }) {
  return (
    <p style={{
      fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.35em',
      textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)', marginBottom: '24px',
    }}>
      {children}
    </p>
  );
}

function BackButton({ onClick }) {
  return (
    <button onClick={onClick} style={{
      fontFamily: 'var(--f--mono)', fontSize: '11px', letterSpacing: '0.25em',
      textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)',
      background: 'transparent', border: 'none', cursor: 'pointer',
      marginBottom: '48px', display: 'inline-block', transition: 'color 0.2s',
    }}
    onMouseEnter={e => e.target.style.color = 'rgba(255,255,255,0.80)'}
    onMouseLeave={e => e.target.style.color = 'rgba(255,255,255,0.45)'}
    >
      ← Back
    </button>
  );
}

function BaselineResultsState({ result, onReset, patientName }) {
  const { biomarkers = [], overall_score, biological_age, insights = [], peptide_stack } = result;
  const [pdfLoading, setPdfLoading] = useState(false);

  async function handleDownloadPDF() {
    setPdfLoading(true);
    try {
      const { generateBloodworkPDF } = await import('../../components/BloodworkPDFV2');
      await generateBloodworkPDF({
        data: { biomarkers, overall_score, biological_age, insights, peptide_stack },
        username: patientName,
      });
    } catch (err) {
      console.error('[baseline pdf]', err);
    } finally {
      setPdfLoading(false);
    }
  }

  const grouped = {};
  for (const b of biomarkers) {
    const cat = b.category || 'other';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(b);
  }
  const categories = CATEGORY_ORDER.filter(c => grouped[c]);

  return (
    <div>
      <BackButton onClick={onReset} />

      {/* Header */}
      <div className="anim-fade-up-1" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '40px', marginBottom: '72px' }}>
        <div>
          <SectionLabel>Baseline Scan</SectionLabel>
          <h1 style={{
            fontFamily: 'var(--f-sans)', fontSize: 'clamp(32px, 5vw, 56px)',
            fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 0.95,
            color: '#ffffff', marginBottom: '16px',
          }}>
            Your Bloodwork<br />
            <span style={{ color: 'rgba(255,255,255,0.60)' }}>Results</span>
          </h1>
        </div>

        {overall_score != null && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
            <ScoreRing score={overall_score} size={120} />
            <p style={{ fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.25em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)' }}>
              Health Score
            </p>
            <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', color: 'rgba(255,255,255,0.42)' }}>
              {biomarkers.length} markers
            </p>
            <button
              onClick={handleDownloadPDF}
              disabled={pdfLoading}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '8px',
                fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.2em', textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.68)', border: '1px solid rgba(255,255,255,0.30)',
                padding: '10px 18px', background: 'transparent', cursor: 'pointer',
                transition: 'all 0.2s', opacity: pdfLoading ? 0.4 : 1,
              }}
            >
              {pdfLoading ? (
                <span style={{ width: '12px', height: '12px', border: '1px solid rgba(255,255,255,0.4)', borderTop: '1px solid rgba(255,255,255,0.85)', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} />
              ) : '↓'} {pdfLoading ? 'Generating…' : 'Download PDF'}
            </button>
          </div>
        )}
      </div>

      {/* Biomarkers */}
      {categories.length > 0 && (
        <div className="anim-fade-up-2" style={{ marginBottom: '72px' }}>
          <SectionLabel>Biomarker Panel</SectionLabel>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
            {categories.map(cat => (
              <div key={cat}>
                <p style={{ fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.28em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.40)', marginBottom: '8px' }}>{cat}</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                  {grouped[cat].map((b, i) => {
                    const sc = STATUS_COLOR[b.status] || STATUS_COLOR.normal;
                    return (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', padding: '14px 20px', border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.025)' }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.88)', fontWeight: 500 }}>{b.name}</p>
                          {b.reference_min != null && b.reference_max != null && (
                            <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', color: 'rgba(255,255,255,0.38)', marginTop: '2px' }}>
                              Ref {b.reference_min}–{b.reference_max} {b.unit}
                            </p>
                          )}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
                          <span style={{ fontFamily: 'var(--f--mono)', fontSize: '13px', color: 'rgba(255,255,255,0.78)' }}>
                            {b.value} <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.45)' }}>{b.unit}</span>
                          </span>
                          <span style={{
                            fontFamily: 'var(--f--mono)', fontSize: '9px', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase',
                            padding: '3px 8px', background: sc.bg, border: `1px solid ${sc.border}`, color: sc.text,
                          }}>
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
        <div className="anim-fade-up-3" style={{ marginBottom: '72px' }}>
          <SectionLabel>Insights</SectionLabel>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
            {insights.map((insight, i) => (
              <div key={i} style={{ display: 'flex', gap: '20px', padding: '18px 20px', border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.025)' }}>
                <span style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', color: 'rgba(255,255,255,0.38)', flexShrink: 0, marginTop: '2px' }}>{String(i + 1).padStart(2, '0')}</span>
                <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.74)', lineHeight: 1.65 }}>{insight}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Peptide Stack */}
      {peptide_stack?.stack?.length > 0 && (
        <div className="anim-fade-up-3" style={{ marginBottom: '72px' }}>
          <SectionLabel>Peptide Stack</SectionLabel>
          {peptide_stack.summary && (
            <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.58)', lineHeight: 1.65, marginBottom: '24px', maxWidth: '560px' }}>{peptide_stack.summary}</p>
          )}
          {peptide_stack.cart_url && (
            <a
              href={peptide_stack.cart_url}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '10px',
                fontFamily: 'var(--f--mono)', fontSize: '11px', letterSpacing: '0.22em', textTransform: 'uppercase',
                color: '#ffffff', border: '1px solid rgba(255,255,255,0.45)',
                padding: '13px 24px', marginBottom: '20px', textDecoration: 'none',
                background: 'rgba(255,255,255,0.04)', transition: 'all 0.2s',
              }}
            >
              Buy this stack on vrilpeptides.shop
              <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
            </a>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
            {peptide_stack.stack.map((item, i) => {
              const pc = item.priority === 'high' ? '#4ade80' : item.priority === 'medium' ? '#fbbf24' : '#94a3b8';
              const unavailable = item.available === false;
              return (
                <div key={i} style={{
                  padding: '20px',
                  border: unavailable ? '1px dashed rgba(255,255,255,0.10)' : '1px solid rgba(255,255,255,0.09)',
                  background: unavailable ? 'rgba(255,255,255,0.015)' : 'rgba(255,255,255,0.025)',
                  opacity: unavailable ? 0.78 : 1,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px', flexWrap: 'wrap' }}>
                    <p style={{ fontSize: '14px', fontWeight: 600, color: 'rgba(255,255,255,0.92)' }}>{item.compound}</p>
                    <span style={{ fontFamily: 'var(--f--mono)', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.14em', padding: '3px 8px', color: pc, background: `${pc}18`, border: `1px solid ${pc}50` }}>
                      {item.priority}
                    </span>
                    {unavailable && (
                      <span style={{
                        fontFamily: 'var(--f--mono)', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.14em',
                        padding: '3px 8px', color: 'rgba(255,255,255,0.55)',
                        background: 'rgba(255,255,255,0.04)', border: '1px dashed rgba(255,255,255,0.25)',
                      }}>
                        Not carried
                      </span>
                    )}
                  </div>
                  {Array.isArray(item.goal_alignment) && item.goal_alignment.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                      {item.goal_alignment.map((g, gi) => (
                        <span key={gi} style={{
                          fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.18em', textTransform: 'uppercase',
                          padding: '2px 7px', color: 'rgba(255,255,255,0.62)',
                          background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.14)',
                        }}>
                          {g}
                        </span>
                      ))}
                    </div>
                  )}
                  {item.rationale && <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.62)', lineHeight: 1.6, marginBottom: '6px' }}>{item.rationale}</p>}
                  {item.dosing && (
                    <p style={{ fontFamily: 'var(--f--mono)', fontSize: '11px', color: 'rgba(255,255,255,0.48)' }}>
                      <span style={{ fontSize: '9px', letterSpacing: '0.18em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.38)', marginRight: '8px' }}>Dosing</span>
                      {item.dosing}
                    </p>
                  )}
                  {item.available && item.product_url && (
                    <a
                      href={item.product_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-block', marginTop: '10px',
                        fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.20em', textTransform: 'uppercase',
                        color: 'rgba(255,255,255,0.55)', textDecoration: 'none',
                        borderBottom: '1px solid rgba(255,255,255,0.18)', paddingBottom: '2px',
                      }}
                    >
                      View on shop →
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Disclaimer />
    </div>
  );
}

// ── Deep Decode results ───────────────────────────────────────────────────────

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
      <BackButton onClick={onReset} />

      {/* Header */}
      <div className="anim-fade-up-1" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '40px', marginBottom: '72px' }}>
        <div>
          <SectionLabel>Deep Decode</SectionLabel>
          <h1 style={{
            fontFamily: 'var(--f-sans)', fontSize: 'clamp(32px, 5vw, 56px)',
            fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 0.95,
            color: '#ffffff', marginBottom: '16px',
          }}>
            Your Biomarker<br />
            <span style={{ color: 'rgba(255,255,255,0.60)' }}>Results</span>
          </h1>
          {healthReport.scoreLabel && (
            <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.58)', marginTop: '12px', maxWidth: '340px', lineHeight: 1.6 }}>{healthReport.scoreLabel}</p>
          )}
          {bioAge && (
            <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.62)', marginTop: '8px' }}>
              Biological age: <span style={{ color: 'rgba(255,255,255,0.88)' }}>{bioAge.estimate ?? bioAge}</span>
              {bioAge.comparison && <span style={{ color: 'rgba(255,255,255,0.42)', marginLeft: '8px' }}>— {bioAge.comparison}</span>}
            </p>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <ScoreRing score={healthReport.score} size={120} />
          <p style={{ fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.25em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)' }}>
            Health Score
          </p>
          {healthReport.biomarkerSummary && (
            <div style={{ display: 'flex', gap: '20px', textAlign: 'center' }}>
              {[
                { label: 'Optimal',      val: healthReport.biomarkerSummary.optimal },
                { label: 'In Range',     val: healthReport.biomarkerSummary.inRange },
                { label: 'Out of Range', val: healthReport.biomarkerSummary.outOfRange },
              ].filter(x => x.val != null).map(({ label, val }) => (
                <div key={label}>
                  <p style={{ fontSize: '16px', fontWeight: 700, color: 'rgba(255,255,255,0.92)' }}>{val}</p>
                  <p style={{ fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.42)' }}>{label}</p>
                </div>
              ))}
            </div>
          )}
          <button
            onClick={handleDownloadPDF}
            disabled={pdfLoading}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '8px',
              fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.2em', textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.68)', border: '1px solid rgba(255,255,255,0.30)',
              padding: '10px 18px', background: 'transparent', cursor: 'pointer',
              transition: 'all 0.2s', opacity: pdfLoading ? 0.4 : 1,
            }}
          >
            {pdfLoading ? (
              <span style={{ width: '12px', height: '12px', border: '1px solid rgba(255,255,255,0.4)', borderTop: '1px solid rgba(255,255,255,0.85)', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} />
            ) : '↓'} {pdfLoading ? 'Generating…' : 'Download PDF'}
          </button>
        </div>
      </div>

      {/* Category Grades */}
      {healthReport.categoryGrades?.length > 0 && (
        <div className="anim-fade-up-1" style={{ marginBottom: '56px' }}>
          <SectionLabel>Category Grades</SectionLabel>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {healthReport.categoryGrades.map(({ name, grade }) => (
              <div key={name} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 16px', border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.03)' }}>
                <span style={{ fontSize: '14px', fontWeight: 700, color: 'rgba(255,255,255,0.90)' }}>{grade}</span>
                <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.58)' }}>{name}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Monitored Issues */}
      {monitoredIssues.length > 0 && (
        <div className="anim-fade-up-2" style={{ marginBottom: '72px' }}>
          <SectionLabel>Monitored Issues</SectionLabel>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
            {monitoredIssues.map((issue, i) => (
              <div key={i} style={{ border: '1px solid rgba(255,255,255,0.10)', background: 'rgba(255,255,255,0.025)', padding: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', marginBottom: '10px' }}>
                  <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'rgba(255,255,255,0.92)', letterSpacing: '-0.01em' }}>
                    {issue.issue || issue.name || issue.title || issue.label || `Issue ${i + 1}`}
                  </h3>
                  <span style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', color: 'rgba(255,255,255,0.38)', flexShrink: 0 }}>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                </div>
                {(issue.rootCause || issue.cause || issue.description) && (
                  <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.62)', lineHeight: 1.65, marginBottom: '10px' }}>
                    <span style={{ fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.18em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.42)', marginRight: '8px' }}>Root cause</span>
                    {issue.rootCause || issue.cause || issue.description}
                  </p>
                )}
                {(issue.recommendedActions || issue.actions || issue.recommendations)?.length > 0 && (
                  <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {(issue.recommendedActions || issue.actions || issue.recommendations).map((action, j) => (
                      <div key={j} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <span style={{ color: 'rgba(255,255,255,0.42)', marginTop: '2px', flexShrink: 0, fontSize: '12px' }}>→</span>
                        <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.68)', lineHeight: 1.6 }}>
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
        <div className="anim-fade-up-3" style={{ marginBottom: '72px' }}>
          <SectionLabel>Your Protocol</SectionLabel>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {protocolSections.map(section => (
              <ProtocolList key={section.title} title={section.title} items={section.items} />
            ))}
          </div>
        </div>
      )}

      <Disclaimer text={disclaimer} />
    </div>
  );
}

function Disclaimer({ text }) {
  return (
    <div style={{ borderLeft: '1px solid rgba(255,255,255,0.12)', paddingLeft: '20px', marginTop: '48px' }}>
      <p style={{ fontFamily: 'var(--f-sans)', fontSize: '11px', color: 'rgba(255,255,255,0.38)', lineHeight: 1.7, maxWidth: '520px' }}>
        {text || 'This analysis is for educational and informational purposes only. It does not constitute medical advice. Consult a qualified healthcare provider before making any changes to your health regimen.'}
      </p>
    </div>
  );
}

// ── Form ──────────────────────────────────────────────────────────────────────

function FormState({ onBaselineScan, onDeepDecode, hasInitialTest, savedContext, lastBloodwork }) {
  const isMobile              = useIsMobile(1024); // stack below `lg` to match previous lg:grid-cols-2 hint
  const [age, setAge]         = useState(savedContext?.age  || '');
  const [sex, setSex]         = useState(savedContext?.sex  || '');
  const [goals, setGoals]     = useState(savedContext?.goals || []);
  const savedPriorPeptides    = typeof savedContext?.priorPeptides === 'string' ? savedContext.priorPeptides : '';
  const [usedPeptidesBefore, setUsedPeptidesBefore] = useState(!!savedPriorPeptides);
  const [priorPeptidesText,   setPriorPeptidesText] = useState(savedPriorPeptides);
  const [file, setFile]       = useState(null);
  const [useSaved, setUseSaved] = useState(false);

  // Only bloodwork-type uploads can be reused — biohacker uploads live under
  // biohacker_uploads/ and there's no re-run endpoint for them yet.
  const canReuse = lastBloodwork?.type === 'bloodwork' && !!lastBloodwork.id;
  const lastHref = lastBloodwork?.type === 'bloodwork'
    ? `/lab/analysis/${lastBloodwork.id}`
    : '/lab/history';
  const lastDate = lastBloodwork?.created_at
    ? new Date(lastBloodwork.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : null;

  function handleSelectFile(f) {
    setFile(f);
    if (f) setUseSaved(false); // a newly dropped file overrides the saved one
  }

  function toggleGoal(g) {
    setGoals(prev => prev.includes(g) ? prev.filter(x => x !== g) : [...prev, g]);
  }

  const hasBloodwork = !!file || useSaved;
  const canSubmit    = hasBloodwork && goals.length > 0;

  const arrowIcon = (
    <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
    </svg>
  );

  const inputStyle = {
    background: 'transparent',
    border: 'none',
    borderBottom: '1px solid rgba(255,255,255,0.18)',
    padding: '10px 0',
    fontSize: '13px',
    color: 'rgba(255,255,255,0.85)',
    outline: 'none',
    transition: 'border-color 0.2s',
    width: '100%',
    fontFamily: 'var(--f-sans)',
  };

  return (
    <div className="anim-fade-up-2">
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', minHeight: isMobile ? 'auto' : 'calc(100vh - 200px)', borderTop: '1px solid rgba(255,255,255,0.08)' }}>

        {/* ── LEFT: inputs ────────────────────────────────────────────────── */}
        <div style={{ borderRight: isMobile ? 'none' : '1px solid rgba(255,255,255,0.08)', borderBottom: isMobile ? '1px solid rgba(255,255,255,0.08)' : 'none', padding: 'clamp(24px, 6vw, 56px)', display: 'flex', flexDirection: 'column', gap: '40px', minWidth: 0 }}>

          {/* File */}
          <div>
            <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.3em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)', marginBottom: '16px' }}>
              01 — Bloodwork File
            </p>
            {lastBloodwork && (
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
                padding: '10px 14px', marginBottom: '12px',
                border: useSaved ? '1px solid rgba(255,255,255,0.35)' : '1px solid rgba(255,255,255,0.10)',
                background: useSaved ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)',
                transition: 'all 0.15s',
              }}>
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.70)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {lastBloodwork.status === 'complete'
                      ? 'Already analyzed'
                      : `Last uploaded: ${lastBloodwork.file_name || 'bloodwork file'}`}
                  </p>
                  {lastDate && (
                    <p style={{ fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.18em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.38)', marginTop: '3px' }}>
                      {lastDate}
                    </p>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0 }}>
                  {canReuse && (
                    <button
                      type="button"
                      onClick={() => { setUseSaved(v => !v); if (!useSaved) setFile(null); }}
                      style={{
                        fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.22em', textTransform: 'uppercase',
                        color: useSaved ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.55)',
                        border: useSaved ? '1px solid rgba(255,255,255,0.45)' : '1px solid rgba(255,255,255,0.18)',
                        background: useSaved ? 'rgba(255,255,255,0.06)' : 'transparent',
                        padding: '6px 12px', cursor: 'pointer', transition: 'all 0.15s',
                      }}
                    >
                      {useSaved ? 'Selected' : 'Use this file'}
                    </button>
                  )}
                  <Link
                    href={lastHref}
                    style={{
                      fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.22em', textTransform: 'uppercase',
                      color: 'rgba(255,255,255,0.55)', textDecoration: 'none',
                    }}
                  >
                    View →
                  </Link>
                </div>
              </div>
            )}
            <label style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              gap: '12px', height: '160px', cursor: 'pointer', transition: 'all 0.2s',
              border: file ? '1px solid rgba(255,255,255,0.30)' : '1px dashed rgba(255,255,255,0.14)',
              background: file ? 'rgba(255,255,255,0.03)' : 'transparent',
            }}>
              <input type="file" accept=".pdf" style={{ display: 'none' }}
                onChange={e => handleSelectFile(e.target.files?.[0] || null)} />
              {file ? (
                <>
                  <svg width="18" height="18" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={1.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                  </svg>
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.82)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name}</p>
                    <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', color: 'rgba(255,255,255,0.45)', marginTop: '4px' }}>{(file.size / 1024).toFixed(0)} KB</p>
                  </div>
                  <button type="button" onClick={e => { e.preventDefault(); handleSelectFile(null); }}
                    style={{ fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.2em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)', background: 'none', border: 'none', cursor: 'pointer' }}>
                    Remove
                  </button>
                </>
              ) : (
                <>
                  <svg width="22" height="22" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth={1.2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                  </svg>
                  <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.50)' }}>Drop file or click to upload</p>
                  <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', color: 'rgba(255,255,255,0.32)' }}>PDF only</p>
                </>
              )}
            </label>
          </div>

          {/* Spec link */}
          <a
            href="/sample-bloodwork-spec.pdf"
            download
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '8px',
              fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.20em', textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.40)', textDecoration: 'none',
              transition: 'color 0.2s', marginTop: '-16px',
            }}
          >
            <svg width="11" height="11" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Download sample spec
          </a>

          {/* Patient */}
          <div>
            <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.3em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)', marginBottom: '16px' }}>
              02 — Patient Info
            </p>
            <div style={{ display: 'flex', gap: '16px' }}>
              <input
                type="number" min="1" max="120" placeholder="Age"
                value={age} onChange={e => setAge(e.target.value)}
                style={{ ...inputStyle, width: '90px', flexShrink: 0 }}
              />
              <select
                value={sex} onChange={e => setSex(e.target.value)}
                style={{ ...inputStyle, flex: 1, cursor: 'pointer', colorScheme: 'dark' }}
              >
                <option value="" style={{ color: '#111', background: '#fff' }}>Sex</option>
                <option value="male" style={{ color: '#111', background: '#fff' }}>Male</option>
                <option value="female" style={{ color: '#111', background: '#fff' }}>Female</option>
              </select>
            </div>
          </div>

          {/* Goals */}
          <div style={{ flex: 1 }}>
            <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.3em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)', marginBottom: '16px' }}>
              03 — Goals <span style={{ color: 'rgba(255,255,255,0.28)', textTransform: 'none', letterSpacing: 'normal', fontFamily: 'var(--f-sans)' }}>— select at least one</span>
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {GOAL_OPTIONS.map(g => (
                <button key={g} type="button" onClick={() => toggleGoal(g)}
                  style={{
                    fontSize: '11px', padding: '7px 14px', cursor: 'pointer',
                    border: goals.includes(g) ? '1px solid rgba(255,255,255,0.50)' : '1px solid rgba(255,255,255,0.16)',
                    color: goals.includes(g) ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.52)',
                    transition: 'all 0.15s', fontFamily: 'var(--f-sans)',
                    background: goals.includes(g) ? 'rgba(255,255,255,0.06)' : 'transparent',
                  }}>
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Peptide History */}
          <div>
            <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.3em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)', marginBottom: '16px' }}>
              04 — Peptide History <span style={{ color: 'rgba(255,255,255,0.28)', textTransform: 'none', letterSpacing: 'normal', fontFamily: 'var(--f-sans)' }}>— have you used peptides before?</span>
            </p>
            <div style={{ display: 'flex', gap: '8px', marginBottom: usedPeptidesBefore ? '12px' : '0' }}>
              {[
                { key: true,  label: 'Yes' },
                { key: false, label: 'No'  },
              ].map(opt => (
                <button key={String(opt.key)} type="button"
                  onClick={() => setUsedPeptidesBefore(opt.key)}
                  style={{
                    fontSize: '11px', padding: '7px 18px', cursor: 'pointer',
                    border: usedPeptidesBefore === opt.key ? '1px solid rgba(255,255,255,0.50)' : '1px solid rgba(255,255,255,0.16)',
                    color:  usedPeptidesBefore === opt.key ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.52)',
                    background: usedPeptidesBefore === opt.key ? 'rgba(255,255,255,0.06)' : 'transparent',
                    transition: 'all 0.15s', fontFamily: 'var(--f-sans)',
                  }}>
                  {opt.label}
                </button>
              ))}
            </div>
            {usedPeptidesBefore && (
              <textarea
                value={priorPeptidesText}
                onChange={e => setPriorPeptidesText(e.target.value)}
                placeholder="Which peptides, roughly how long, any notes?"
                rows={3}
                style={{
                  ...inputStyle,
                  borderBottom: 'none',
                  border: '1px solid rgba(255,255,255,0.14)',
                  padding: '10px 12px',
                  resize: 'vertical',
                  minHeight: '72px',
                  fontFamily: 'var(--f-sans)',
                }}
              />
            )}
          </div>

          <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.30)', fontFamily: 'var(--f-sans)' }}>
            For informational purposes only — not medical advice.
          </p>
        </div>

        {/* ── RIGHT: scan modes ────────────────────────────────────────────── */}
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>

          {/* Baseline Scan */}
          <div style={{ flex: 1, padding: 'clamp(24px, 6vw, 56px)', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column' }}>
            <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.3em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.38)', marginBottom: '20px' }}>
              Mode 01
            </p>
            <h2 style={{ fontFamily: 'var(--f-sans)', fontSize: 'clamp(22px, 2.8vw, 34px)', fontWeight: 900, letterSpacing: '-0.03em', color: '#ffffff', lineHeight: 1, marginBottom: '16px' }}>
              Baseline Scan
            </h2>
            <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.58)', lineHeight: 1.65, flex: 1, maxWidth: '300px' }}>
              Instant biomarker extraction across all panels, personalised health insights, and a curated peptide stack. Ready in under 60 seconds.
            </p>
            <div style={{ marginTop: '32px' }}>
              <button type="button" disabled={!canSubmit}
                onClick={() => onBaselineScan({
                  file, useSaved, submissionId: lastBloodwork?.id,
                  age, sex, goals,
                  priorPeptides: usedPeptidesBefore ? priorPeptidesText.trim() : null,
                })}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '10px',
                  fontFamily: 'var(--f--mono)', fontSize: '11px', letterSpacing: '0.22em', textTransform: 'uppercase',
                  color: canSubmit ? 'rgba(255,255,255,0.80)' : 'rgba(255,255,255,0.30)',
                  border: canSubmit ? '1px solid rgba(255,255,255,0.35)' : '1px solid rgba(255,255,255,0.12)',
                  padding: '12px 24px', background: 'transparent', cursor: canSubmit ? 'pointer' : 'not-allowed',
                  transition: 'all 0.2s',
                }}>
                Run Baseline Scan {arrowIcon}
              </button>
              {!canSubmit && (
                <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', color: 'rgba(255,255,255,0.38)', marginTop: '10px' }}>
                  {!hasBloodwork ? 'Upload bloodwork or use your saved file to continue' : 'Select at least one goal'}
                </p>
              )}
            </div>
          </div>

          {/* Deep Decode */}
          <div style={{ flex: 1, padding: 'clamp(24px, 6vw, 56px)', display: 'flex', flexDirection: 'column' }}>
            <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.3em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.38)', marginBottom: '20px' }}>
              Mode 02
            </p>
            <h2 style={{ fontFamily: 'var(--f-sans)', fontSize: 'clamp(22px, 2.8vw, 34px)', fontWeight: 900, letterSpacing: '-0.03em', color: '#ffffff', lineHeight: 1, marginBottom: '16px' }}>
              Deep Decode
            </h2>
            <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.58)', lineHeight: 1.65, flex: 1, maxWidth: '300px' }}>
              32 biomarkers across 8 panels. Full health report scored by category, with a personalised optimisation protocol. Includes 4 follow-ups over 12 months.
            </p>
            <div style={{ marginTop: '32px' }}>
              {hasInitialTest ? (
                <>
                  <Link href="/lab/dashboard"
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: '10px',
                      fontFamily: 'var(--f--mono)', fontSize: '12px', letterSpacing: '0.22em', textTransform: 'uppercase',
                      color: '#ffffff', border: '1px solid rgba(255,255,255,0.45)',
                      padding: '13px 28px', textDecoration: 'none', transition: 'all 0.2s',
                    }}>
                    View Dashboard {arrowIcon}
                  </Link>
                  <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', color: 'rgba(255,255,255,0.38)', marginTop: '10px' }}>
                    Deep Decode complete — follow-ups available.
                  </p>
                </>
              ) : (
                <>
                  <button type="button" disabled={!canSubmit}
                    onClick={() => onDeepDecode({
                      file, useSaved, submissionId: lastBloodwork?.id,
                      age, sex, goals,
                      priorPeptides: usedPeptidesBefore ? priorPeptidesText.trim() : null,
                    })}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: '10px',
                      fontFamily: 'var(--f--mono)', fontSize: '12px', letterSpacing: '0.22em', textTransform: 'uppercase',
                      color: canSubmit ? '#ffffff' : 'rgba(255,255,255,0.35)',
                      border: canSubmit ? '1px solid rgba(255,255,255,0.45)' : '1px solid rgba(255,255,255,0.14)',
                      padding: '13px 28px', background: 'transparent', cursor: canSubmit ? 'pointer' : 'not-allowed',
                      transition: 'all 0.2s',
                    }}>
                    Run Deep Decode {arrowIcon}
                  </button>
                  {!canSubmit && (
                    <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', color: 'rgba(255,255,255,0.38)', marginTop: '10px' }}>
                      {!hasBloodwork ? 'Upload bloodwork or use your saved file to continue' : 'Select at least one goal'}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function LabPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [state, setState]               = useState('form');
  const [loadingType, setLoadingType]   = useState(null);
  const [result, setResult]             = useState(null);
  const [resultType, setResultType]     = useState(null);
  const [error, setError]               = useState(null);
  const [hasInitialTest, setHasInitialTest] = useState(false);
  const [savedContext, setSavedContext]     = useState(null);
  const [contextReady, setContextReady]     = useState(false);
  const [lastBloodwork, setLastBloodwork]   = useState(null);

  const username    = session?.user?.username || session?.user?.name || 'researcher';
  const patientName = session?.user?.username || session?.user?.name || 'VRIL Member';

  const userKey     = session?.user?.email || session?.user?.discordId || '';
  const CONTEXT_KEY = `vril_ctx_${userKey}`;

  function savePatientContext({ age, sex, goals, priorPeptides }) {
    const ctx = { age, sex, goals, priorPeptides: priorPeptides || '' };
    setSavedContext(ctx);
    try { localStorage.setItem(CONTEXT_KEY, JSON.stringify(ctx)); } catch { /* ignore */ }
    // Server sync via Next.js API route (avoids bearer-token issues)
    apiFetch('/api/user/context', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ age, sex, goals, priorPeptides: priorPeptides || null }),
    }, { auth: false, apiRoute: true }).then(r => {
      if (!r.ok) console.warn('[user/context PUT]', r.status, r.statusText);
    }).catch(err => console.warn('[user/context PUT]', err?.message));
  }

  const didCheckRef = useRef(false);
  useEffect(() => {
    if (!session || !userKey || didCheckRef.current) return;
    didCheckRef.current = true;

    // Load from localStorage immediately so the form is pre-filled on login
    try {
      const local = localStorage.getItem(CONTEXT_KEY);
      if (local) setSavedContext(JSON.parse(local));
    } catch { /* ignore */ }

    // Then try server — overrides localStorage if available (cross-device sync)
    apiFetch('/api/user/context', {}, { auth: false, apiRoute: true })
      .then(async r => r.ok ? r.json() : null)
      .then(data => { if (data?.context) setSavedContext(data.context); })
      .catch(() => {})
      .finally(() => setContextReady(true));

    apiFetch('/payment/access/me')
      .then(async r => r.ok ? r.json() : Promise.reject())
      .then(data => { if (data.hasInitialTest) setHasInitialTest(true); })
      .catch(() => {});

    // Fetch metadata for the user's most recent uploaded bloodwork file.
    apiFetch('/user/last-bloodwork')
      .then(async r => r.ok ? r.json() : null)
      .then(data => { if (data?.bloodwork) setLastBloodwork(data.bloodwork); })
      .catch(() => {});
  }, [session, userKey]);

  if (status === 'loading') return null;

  async function handleBaselineScan({ file, useSaved, submissionId, age, sex, goals, priorPeptides }) {
    setLoadingType('baseline');
    setState('loading');
    try {
      const patientContext = {};
      if (age)          patientContext.age   = parseInt(age, 10);
      if (sex)          patientContext.sex   = sex;
      if (goals.length) patientContext.goals = goals;
      if (priorPeptides) patientContext.priorPeptides = priorPeptides;

      let res;
      if (file) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('patientContext', JSON.stringify(patientContext));
        res = await apiFetch('/analysis/baseline-scan', { method: 'POST', body: formData });
      } else if (useSaved && submissionId) {
        res = await apiFetch('/api/analysis/baseline-scan/from-submission', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ submissionId, patientContext }),
        }, { apiRoute: true });
      } else {
        throw new Error('No bloodwork file selected.');
      }

      let json;
      try { json = await res.json(); }
      catch { throw new Error(`Server returned non-JSON response (status ${res.status})`); }
      if (!res.ok || !json.success) throw new Error(json.error || `Scan failed (${res.status})`);

      savePatientContext({ age, sex, goals, priorPeptides });
      if (useSaved) setLastBloodwork(prev => prev ? { ...prev, status: 'complete' } : prev);
      setResult(json.data);
      setResultType('baseline');
      setState('results');
    } catch (err) {
      console.error('[baseline-scan] error:', err);
      setError(err.message);
      setState('error');
    }
  }

  async function handleDeepDecode({ file, useSaved, submissionId, age, sex, goals, priorPeptides }) {
    setLoadingType('decode');
    setState('loading');
    try {
      const patientContext = {};
      if (age)          patientContext.age   = parseInt(age, 10);
      if (sex)          patientContext.sex   = sex;
      if (goals.length) patientContext.goals = goals;
      if (priorPeptides) patientContext.priorPeptides = priorPeptides;

      let res;
      if (file) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('patientContext', JSON.stringify(patientContext));
        res = await apiFetch('/api/analysis/extract-and-run', { method: 'POST', body: formData }, { apiRoute: true });
      } else if (useSaved && submissionId) {
        res = await apiFetch('/api/analysis/from-submission', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ submissionId, patientContext }),
        }, { apiRoute: true });
      } else {
        throw new Error('No bloodwork file selected.');
      }

      let json;
      try { json = await res.json(); }
      catch { throw new Error(`Server returned non-JSON response (status ${res.status})`); }
      if (!res.ok || !json.success) throw new Error(json.error || `Analysis failed (${res.status})`);

      savePatientContext({ age, sex, goals, priorPeptides });
      if (useSaved) setLastBloodwork(prev => prev ? { ...prev, status: 'complete' } : prev);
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

        {/* ── Page header ───────────────────────────────────────────────────── */}
        <div style={{
          padding: 'clamp(100px, 12vw, 140px) clamp(20px, 5vw, 56px) 0',
          borderBottom: state === 'form' ? '1px solid rgba(255,255,255,0.08)' : 'none',
          display: state === 'loading' ? 'none' : 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
          paddingBottom: state === 'form' ? '0' : '32px',
          flexWrap: 'wrap', gap: '16px',
        }}>
          <div style={{ paddingBottom: state === 'form' ? '24px' : '0' }}>
            <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.35em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.38)', marginBottom: '6px' }}>
              The Lab
            </p>
            <h1 style={{ fontFamily: 'var(--f-sans)', fontSize: 'clamp(20px, 2.5vw, 28px)', fontWeight: 700, letterSpacing: '-0.02em', color: 'rgba(255,255,255,0.88)' }}>
              {username}
            </h1>
          </div>
          {hasInitialTest && state === 'form' && (
            <div style={{ paddingBottom: '24px' }}>
              <Link href="/lab/dashboard"
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '8px',
                  fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.22em', textTransform: 'uppercase',
                  color: 'rgba(255,255,255,0.55)', border: '1px solid rgba(255,255,255,0.18)',
                  padding: '10px 16px', textDecoration: 'none', transition: 'all 0.2s',
                }}>
                Dashboard
                <svg width="10" height="10" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </Link>
            </div>
          )}
        </div>

        {/* ── Main content ──────────────────────────────────────────────────── */}
        <main style={{ padding: state === 'form' ? '0' : state === 'loading' ? '0' : 'clamp(32px, 5vw, 56px)', maxWidth: state === 'loading' ? '100%' : state === 'form' ? '100%' : '860px', margin: '0 auto', display: state === 'loading' ? 'flex' : 'block', alignItems: 'center', justifyContent: 'center', height: state === 'loading' ? '100vh' : 'auto', width: '100%', position: state === 'loading' ? 'fixed' : 'static', top: 0, left: 0 }}>
          {state === 'form'    && contextReady && <FormState onBaselineScan={handleBaselineScan} onDeepDecode={handleDeepDecode} hasInitialTest={hasInitialTest} savedContext={savedContext} lastBloodwork={lastBloodwork} />}
          {state === 'loading' && <LoadingState type={loadingType} />}
          {state === 'results' && resultType === 'baseline' && <BaselineResultsState result={result} onReset={() => setState('form')} patientName={patientName} />}
          {state === 'results' && resultType === 'decode'   && <ResultsState result={result} onReset={() => setState('form')} patientName={patientName} />}
          {state === 'error'   && <ErrorState message={error} onRetry={() => setState('form')} />}
        </main>
      </div>
    </>
  );
}
