import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Navbar from '../../components/Navbar';
import { apiFetch } from '../../lib/apiClient';

// ── Follow-up schedule logic ──────────────────────────────────────────────────

function getFollowUpMonths(analysis) {
  const score  = analysis.health_score ?? 100;
  const result = analysis.result || {};
  const issues = result.monitoredIssues || [];

  const hasHigh   = issues.some(i => i.priority === 'high');
  const hasMedium = issues.some(i => i.priority === 'medium');

  if (hasHigh   || score < 55) return 3;
  if (hasMedium || score < 70) return 4;
  if (score < 82)              return 6;
  return 12;
}

function getFollowUpInfo(analysis) {
  const months  = getFollowUpMonths(analysis);
  const base    = new Date(analysis.completed_at || analysis.created_at);
  const due     = new Date(base);
  due.setMonth(due.getMonth() + months);

  const now      = new Date();
  const msLeft   = due - now;
  const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
  const isOverdue = daysLeft < 0;

  return { months, due, daysLeft, isOverdue };
}

// ── System update countdown ───────────────────────────────────────────────────

function FollowUpCountdown({ analysis }) {
  const { months, due, daysLeft, isOverdue } = getFollowUpInfo(analysis);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 3600_000);
    return () => clearInterval(id);
  }, []);

  const dueStr   = due.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const absDays  = Math.abs(daysLeft);
  const weeksLeft = Math.floor(absDays / 7);
  const remDays   = absDays % 7;

  const timeStr = absDays === 0
    ? 'Today'
    : weeksLeft > 0
      ? `${weeksLeft}w ${remDays > 0 ? `${remDays}d` : ''}`.trim()
      : `${absDays}d`;

  const accent = isOverdue
    ? 'rgba(248,113,113,1)'
    : daysLeft <= 14
      ? 'rgba(251,191,36,1)'
      : 'rgba(255,255,255,0.55)';

  const accentBg = isOverdue
    ? 'rgba(248,113,113,0.05)'
    : daysLeft <= 14
      ? 'rgba(251,191,36,0.04)'
      : 'rgba(255,255,255,0.02)';

  const accentBorder = isOverdue
    ? 'rgba(248,113,113,0.20)'
    : daysLeft <= 14
      ? 'rgba(251,191,36,0.18)'
      : 'rgba(255,255,255,0.08)';

  return (
    <div style={{
      border: `1px solid ${accentBorder}`,
      background: accentBg,
      padding: '20px 24px',
      marginBottom: '32px',
    }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.3em', textTransform: 'uppercase', color: accent, opacity: 0.7, marginBottom: '6px' }}>
            {isOverdue ? 'System update overdue' : 'Next system update'}
          </p>
          <p style={{ fontFamily: 'var(--f-sans)', fontSize: '13px', color: 'rgba(255,255,255,0.62)' }}>
            {isOverdue
              ? `Was due ${dueStr} — ${absDays} day${absDays !== 1 ? 's' : ''} ago`
              : `Due ${dueStr} · ${months}-month interval`}
          </p>
        </div>

        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <p style={{ fontFamily: 'var(--f--mono)', fontSize: '28px', fontWeight: 700, letterSpacing: '-0.03em', color: accent, lineHeight: 1 }}>
            {isOverdue ? `+${timeStr}` : timeStr}
          </p>
          <p style={{ fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.22em', textTransform: 'uppercase', color: accent, opacity: 0.5, marginTop: '4px' }}>
            {isOverdue ? 'overdue' : 'remaining'}
          </p>
        </div>
      </div>

      {(isOverdue || (!isOverdue && daysLeft <= 30)) && (
        <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: `1px solid ${accentBorder}` }}>
          <Link
            href={`/lab/test?followUp=${analysis.id}`}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '8px',
              fontFamily: 'var(--f--mono)', fontSize: '11px', letterSpacing: '0.20em', textTransform: 'uppercase',
              color: accent, border: `1px solid ${accentBorder}`,
              padding: '10px 18px', textDecoration: 'none', transition: 'all 0.2s',
            }}
          >
            Update System
            <svg width="10" height="10" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </Link>
        </div>
      )}
    </div>
  );
}

// ── Score ring ────────────────────────────────────────────────────────────────

function ScoreRing({ score, size = 56 }) {
  if (score == null) return <div style={{ fontFamily: 'var(--f--mono)', color: 'rgba(255,255,255,0.25)', fontSize: '12px' }}>—</div>;
  const r     = (size / 2) - 6;
  const circ  = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  const color  = score >= 75 ? '#4ade80' : score >= 50 ? '#facc15' : '#f87171';
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
      <circle
        cx={size/2} cy={size/2} r={r} fill="none"
        stroke={color} strokeWidth="5"
        strokeDasharray={circ} strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size/2} ${size/2})`}
        style={{ transition: 'stroke-dashoffset 0.8s ease' }}
      />
      <text x={size/2} y={size/2 + 5} textAnchor="middle" fill="white" fontSize={size * 0.22} fontWeight="bold">
        {score}
      </text>
    </svg>
  );
}

// ── Score trend chart ─────────────────────────────────────────────────────────

function TrendChart({ analyses }) {
  if (analyses.length < 2) return null;

  const W = 600, H = 120;
  const PAD = { top: 20, bottom: 20, left: 20, right: 20 };

  const scores = analyses.map(a => a.health_score ?? 0).reverse();
  const dates  = analyses.map(a => a.created_at).reverse();
  const minS = Math.max(0,   Math.min(...scores) - 10);
  const maxS = Math.min(100, Math.max(...scores) + 10);
  const n    = scores.length;

  const cx = (i) => PAD.left + (i / (n - 1)) * (W - PAD.left - PAD.right);
  const cy = (s) => PAD.top + (1 - (s - minS) / (maxS - minS)) * (H - PAD.top - PAD.bottom);

  const polyline = scores.map((s, i) => `${cx(i)},${cy(s)}`).join(' ');

  return (
    <div style={{ marginBottom: '32px' }}>
      <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.3em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.38)', marginBottom: '12px' }}>
        Score Trend
      </p>
      <div style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', padding: '16px', overflowX: 'auto' }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', minWidth: 280, height: H }}>
          {[25, 50, 75].map(v => (
            <line key={v}
              x1={PAD.left} y1={cy(v)} x2={W - PAD.right} y2={cy(v)}
              stroke="rgba(255,255,255,0.05)" strokeWidth="1"
            />
          ))}
          <polyline points={polyline} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
          {scores.map((s, i) => {
            const color = s >= 75 ? '#4ade80' : s >= 50 ? '#facc15' : '#f87171';
            const date  = new Date(dates[i]).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            return (
              <g key={i}>
                <circle cx={cx(i)} cy={cy(s)} r="4" fill={color} />
                <text x={cx(i)} y={cy(s) - 8} textAnchor="middle" fill={color} fontSize="10" fontWeight="bold">{s}</text>
                <text x={cx(i)} y={H - 2} textAnchor="middle" fill="rgba(255,255,255,0.30)" fontSize="9">{date}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

// ── Single state card ─────────────────────────────────────────────────────────

function TestCard({ analysis, index, isLatest }) {
  const [expanded, setExpanded] = useState(isLatest);

  const date = new Date(analysis.created_at).toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric',
  });

  const ctx         = analysis.patient_context || {};
  const goals       = Array.isArray(ctx.goals) ? ctx.goals : [];
  const followUpCtx = ctx.followUp;
  const scoreDiff   = analysis._scoreDiff;

  return (
    <div style={{
      border: isLatest ? '1px solid rgba(255,255,255,0.15)' : '1px solid rgba(255,255,255,0.07)',
      background: 'rgba(255,255,255,0.02)',
      transition: 'border-color 0.2s',
    }}>
      <button
        onClick={() => setExpanded(e => !e)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: '16px',
          padding: '20px 24px', textAlign: 'left', background: 'transparent',
          cursor: 'pointer', border: 'none',
        }}
      >
        <ScoreRing score={analysis.health_score} size={52} />

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            {isLatest && (
              <span style={{
                fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.2em', textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.40)', border: '1px solid rgba(255,255,255,0.14)',
                padding: '2px 6px',
              }}>
                Current
              </span>
            )}
            {analysis.prior_analysis_id && (
              <span style={{
                fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.2em', textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.40)', border: '1px solid rgba(255,255,255,0.14)',
                padding: '2px 6px',
              }}>
                Update
              </span>
            )}
            {scoreDiff != null && scoreDiff !== 0 && (
              <span style={{
                fontFamily: 'var(--f--mono)', fontSize: '11px', fontWeight: 700,
                color: scoreDiff > 0 ? '#4ade80' : '#f87171',
              }}>
                {scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff}
              </span>
            )}
          </div>
          <p style={{ fontFamily: 'var(--f-sans)', fontSize: '13px', color: 'rgba(255,255,255,0.72)' }}>{date}</p>
          {goals.length > 0 && (
            <p style={{ fontFamily: 'var(--f-sans)', fontSize: '11px', color: 'rgba(255,255,255,0.38)', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {goals.join(' · ')}
            </p>
          )}
          {isLatest && (() => {
            const { months, daysLeft, isOverdue } = getFollowUpInfo(analysis);
            const col = isOverdue ? 'rgba(248,113,113,0.75)' : daysLeft <= 14 ? 'rgba(251,191,36,0.75)' : 'rgba(255,255,255,0.30)';
            return (
              <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', marginTop: '4px', color: col }}>
                {isOverdue
                  ? `Update ${Math.abs(daysLeft)}d overdue`
                  : `Update in ${daysLeft <= 6 ? `${daysLeft}d` : daysLeft <= 30 ? `${Math.ceil(daysLeft/7)}w` : `${months}mo`}`}
              </p>
            );
          })()}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0 }}>
          {analysis.biological_age_estimate != null && (
            <div style={{ textAlign: 'right' }} className="hidden sm:block">
              <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.18em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.30)', marginBottom: '2px' }}>Bio age</p>
              <p style={{ fontFamily: 'var(--f--mono)', fontSize: '15px', fontWeight: 700, color: 'rgba(255,255,255,0.72)' }}>{analysis.biological_age_estimate}</p>
            </div>
          )}
          <svg
            style={{
              width: '12px', height: '12px', color: 'rgba(255,255,255,0.30)',
              transition: 'transform 0.2s',
              transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
            }}
            fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {expanded && (
        <div style={{ padding: '20px 24px 24px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          {followUpCtx?.interventionsSince && (
            <div style={{ marginBottom: '20px' }}>
              <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.25em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.38)', marginBottom: '12px' }}>
                Since Last State
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {followUpCtx.interventionsSince.peptides && (
                  <div style={{ display: 'flex', gap: '12px' }}>
                    <span style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.15em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.30)', width: '72px', flexShrink: 0, marginTop: '1px' }}>Peptides</span>
                    <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.62)', lineHeight: 1.6 }}>{followUpCtx.interventionsSince.peptides}</p>
                  </div>
                )}
                {followUpCtx.interventionsSince.lifestyle && (
                  <div style={{ display: 'flex', gap: '12px' }}>
                    <span style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.15em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.30)', width: '72px', flexShrink: 0, marginTop: '1px' }}>Lifestyle</span>
                    <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.62)', lineHeight: 1.6 }}>{followUpCtx.interventionsSince.lifestyle}</p>
                  </div>
                )}
                {followUpCtx.interventionsSince.other && (
                  <div style={{ display: 'flex', gap: '12px' }}>
                    <span style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.15em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.30)', width: '72px', flexShrink: 0, marginTop: '1px' }}>Other</span>
                    <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.62)', lineHeight: 1.6 }}>{followUpCtx.interventionsSince.other}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            {(() => {
              const { daysLeft, isOverdue } = getFollowUpInfo(analysis);
              const unlocked = isOverdue || daysLeft <= 0;
              if (unlocked) {
                return (
                  <Link
                    href={`/lab/test?followUp=${analysis.id}`}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: '8px',
                      fontFamily: 'var(--f--mono)', fontSize: '11px', letterSpacing: '0.20em', textTransform: 'uppercase',
                      color: '#ffffff', border: '1px solid rgba(255,255,255,0.35)',
                      padding: '11px 20px', textDecoration: 'none', transition: 'all 0.2s',
                    }}
                  >
                    Update System
                    <svg width="10" height="10" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                    </svg>
                  </Link>
                );
              }
              return (
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: '8px',
                  fontFamily: 'var(--f--mono)', fontSize: '11px', letterSpacing: '0.20em', textTransform: 'uppercase',
                  color: 'rgba(255,255,255,0.25)', border: '1px solid rgba(255,255,255,0.08)',
                  padding: '11px 20px', cursor: 'not-allowed', userSelect: 'none',
                }}>
                  <svg width="10" height="10" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                  </svg>
                  Update in {daysLeft}d
                </div>
              );
            })()}

            {analysis.has_pdf && (
              <ViewReportButton analysisId={analysis.id} date={date} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── View report button ────────────────────────────────────────────────────────

function ViewReportButton({ analysisId, date }) {
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    try {
      const res  = await apiFetch(`/biohacker/${analysisId}`);
      const data = await res.json();
      if (!res.ok || !data.result) return;

      const pdfRes = await apiFetch('/analysis/action-plan-pdf', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          data:        data.result,
          patientName: 'VRIL Member',
          date,
        }),
      });
      if (!pdfRes.ok) return;

      const blob = await pdfRes.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `vril-analysis-${analysisId.slice(0, 8)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('[pdf download]', err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: '8px',
        fontFamily: 'var(--f--mono)', fontSize: '11px', letterSpacing: '0.20em', textTransform: 'uppercase',
        color: 'rgba(255,255,255,0.55)', border: '1px solid rgba(255,255,255,0.14)',
        padding: '11px 20px', background: 'transparent', cursor: 'pointer',
        transition: 'all 0.2s', opacity: loading ? 0.4 : 1,
      }}
    >
      {loading ? (
        <span style={{ width: '10px', height: '10px', border: '1px solid rgba(255,255,255,0.3)', borderTop: '1px solid rgba(255,255,255,0.7)', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} />
      ) : (
        <svg width="10" height="10" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
      )}
      {loading ? 'Building…' : 'View Report'}
    </button>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [analyses, setAnalyses]     = useState([]);
  const [latestFull, setLatestFull] = useState(null);
  const [loading, setLoading]       = useState(true);

  const userKey  = session?.user?.discordId || session?.user?.email;
  const username = session?.user?.username  || session?.user?.name || '';

  useEffect(() => {
    if (!session) return;

    let cancelled = false;

    (async () => {
      try {
        const historyRes = await apiFetch('/history/biohacker/me');
        if (!historyRes.ok) throw new Error('History fetch failed');

        const data = await historyRes.json();
        const list = Array.isArray(data) ? data : [];
        if (cancelled) return;

        setAnalyses(list);
        setLoading(false);

        if (list[0]) {
          try {
            const fullRes = await apiFetch(`/biohacker/${list[0].id}`);
            if (!fullRes.ok) return;
            const full = await fullRes.json();
            if (!cancelled) setLatestFull({ ...list[0], result: full.result });
          } catch {}
        }
      } catch {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [session, userKey]);

  const analysesWithDiff = analyses.map((a, i) => {
    const next = analyses[i + 1];
    const diff = next?.health_score != null && a.health_score != null
      ? a.health_score - next.health_score
      : null;
    return { ...a, _scoreDiff: diff };
  });

  const latest     = analysesWithDiff[0];
  const totalTests = analyses.length;
  const improved   = analysesWithDiff.filter(a => a._scoreDiff != null && a._scoreDiff > 0).length;

  return (
    <>
      <Head>
        <title>Your System — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        {/* ── Page header ───────────────────────────────────────────────────── */}
        <div style={{
          padding: 'clamp(100px, 12vw, 140px) clamp(20px, 5vw, 56px) 0',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
          paddingBottom: '24px',
          flexWrap: 'wrap', gap: '16px',
        }}>
          <div>
            <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.35em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.38)', marginBottom: '6px' }}>
              Your System
            </p>
            <h1 style={{ fontFamily: 'var(--f-sans)', fontSize: 'clamp(20px, 2.5vw, 28px)', fontWeight: 700, letterSpacing: '-0.02em', color: 'rgba(255,255,255,0.88)' }}>
              {username || 'Dashboard'}
            </h1>
          </div>
          <Link
            href="/lab"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '8px',
              fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.22em', textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.12)',
              padding: '10px 16px', textDecoration: 'none', transition: 'all 0.2s',
            }}
          >
            <svg width="10" height="10" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
            Lab
          </Link>
        </div>

        {/* ── Main ──────────────────────────────────────────────────────────── */}
        <main style={{ padding: 'clamp(24px, 5vw, 56px) clamp(20px, 5vw, 56px)', maxWidth: '860px', margin: '0 auto' }}>
          <style jsx>{`
            @media (max-width: 480px) {
              :global(.dash-stats-grid) {
                grid-template-columns: 1fr !important;
              }
            }
          `}</style>

          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'rgba(255,255,255,0.40)', fontSize: '13px', padding: '48px 0' }}>
              <span style={{ width: '14px', height: '14px', border: '1px solid rgba(255,255,255,0.25)', borderTop: '1px solid rgba(255,255,255,0.65)', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} />
              Loading…
            </div>
          ) : analyses.length === 0 ? (
            <div className="anim-fade-up-2" style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', padding: '48px 32px', marginTop: '32px' }}>
              <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.50)', marginBottom: '24px' }}>No data on record yet.</p>
              <Link
                href="/lab"
                style={{
                  fontFamily: 'var(--f--mono)', fontSize: '12px', letterSpacing: '0.22em', textTransform: 'uppercase',
                  color: 'rgba(255,255,255,0.65)', border: '1px solid rgba(255,255,255,0.22)',
                  padding: '12px 24px', textDecoration: 'none', display: 'inline-block', transition: 'all 0.2s',
                }}
              >
                Run First Scan →
              </Link>
            </div>
          ) : (
            <>
              {/* ── Health Score block ─────────────────────────────────────── */}
              <div className="anim-fade-up-2" style={{ marginBottom: '32px' }}>
                <div style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', padding: '28px 28px 24px', marginBottom: '1px' }}>
                  <p style={{ fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.30em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.38)', marginBottom: '10px' }}>
                    Health Score
                  </p>
                  <p style={{ fontFamily: 'var(--f--mono)', fontWeight: 700, color: '#ffffff', lineHeight: 1, fontSize: 'clamp(52px, 8vw, 80px)', letterSpacing: '-0.03em' }}>
                    {latest?.health_score ?? '—'}
                  </p>
                </div>

                <div className="dash-stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1px', background: 'rgba(255,255,255,0.08)' }}>
                  {[
                    { label: 'Biological Age', value: latest?.biological_age_estimate ?? '—' },
                    { label: 'Total Scans',    value: totalTests },
                    { label: 'Improvements',   value: improved > 0 ? `${improved}/${totalTests - 1}` : '—' },
                  ].map(({ label, value }) => (
                    <div key={label} style={{ background: '#000', padding: '16px 20px' }}>
                      <p style={{ fontFamily: 'var(--f--mono)', fontSize: '9px', letterSpacing: '0.25em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.35)', marginBottom: '6px' }}>{label}</p>
                      <p style={{ fontFamily: 'var(--f--mono)', fontSize: '18px', fontWeight: 700, color: 'rgba(255,255,255,0.78)' }}>{value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* ── Countdown ──────────────────────────────────────────────── */}
              {(latestFull || latest) && (
                <div className="anim-fade-up-2">
                  <FollowUpCountdown analysis={latestFull || latest} />
                </div>
              )}

              {/* ── Trend chart ────────────────────────────────────────────── */}
              <div className="anim-fade-up-2">
                <TrendChart analyses={analyses} />
              </div>

              {/* ── Previous states ────────────────────────────────────────── */}
              <div className="anim-fade-up-3">
                <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.3em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.38)', marginBottom: '12px' }}>
                  Previous States
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                  {analysesWithDiff.map((a, i) => (
                    <TestCard key={a.id} analysis={a} index={i} isLatest={i === 0} />
                  ))}
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </>
  );
}
