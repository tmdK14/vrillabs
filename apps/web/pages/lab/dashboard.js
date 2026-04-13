import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Navbar from '../../components/Navbar';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

// ── Follow-up schedule logic ──────────────────────────────────────────────────

/**
 * Derive recommended follow-up interval (in months) from a stored analysis.
 * Based on health score and highest-priority monitored issue.
 */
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

/**
 * Return due date and time-remaining breakdown for a follow-up.
 */
function getFollowUpInfo(analysis) {
  const months  = getFollowUpMonths(analysis);
  const base    = new Date(analysis.completed_at || analysis.created_at);
  const due     = new Date(base);
  due.setMonth(due.getMonth() + months);

  const now     = new Date();
  const msLeft  = due - now;
  const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
  const isOverdue = daysLeft < 0;

  return { months, due, daysLeft, isOverdue };
}

// ── Countdown component ───────────────────────────────────────────────────────

function FollowUpCountdown({ analysis }) {
  const { months, due, daysLeft, isOverdue } = getFollowUpInfo(analysis);
  const [tick, setTick] = useState(0);

  // Re-render every hour to keep countdown live
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 3600_000);
    return () => clearInterval(id);
  }, []);

  const dueStr = due.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const absDays = Math.abs(daysLeft);
  const weeksLeft = Math.floor(absDays / 7);
  const remDays   = absDays % 7;

  const urgencyColor = isOverdue
    ? 'text-red-400 border-red-500/20 bg-red-500/[0.04]'
    : daysLeft <= 14
      ? 'text-yellow-400 border-yellow-500/20 bg-yellow-500/[0.03]'
      : 'text-white/60 border-white/[0.07] bg-white/[0.02]';

  const timeStr = absDays === 0
    ? 'Today'
    : weeksLeft > 0
      ? `${weeksLeft}w ${remDays > 0 ? `${remDays}d` : ''}`.trim()
      : `${absDays}d`;

  return (
    <div className={`border px-6 py-5 mb-10 ${urgencyColor}`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[10px] tracking-[0.3em] uppercase opacity-50 mb-2">
            {isOverdue ? 'Follow-Up Overdue' : 'Next Follow-Up Recommended'}
          </p>
          <p className="text-[13px] opacity-70">
            {isOverdue
              ? `Was due ${dueStr} — ${absDays} day${absDays !== 1 ? 's' : ''} ago`
              : `Due ${dueStr} · ${months}-month interval`}
          </p>
        </div>

        <div className="text-right flex-shrink-0">
          <p className="text-3xl font-bold font-mono tracking-tight">{isOverdue ? `+${timeStr}` : timeStr}</p>
          <p className="text-[10px] tracking-[0.2em] uppercase opacity-40 mt-1">
            {isOverdue ? 'overdue' : 'remaining'}
          </p>
        </div>
      </div>

      {!isOverdue && daysLeft <= 30 && (
        <div className="mt-4 pt-4 border-t border-current/10">
          <Link
            href={`/lab/test?followUp=${analysis.id}`}
            className="inline-flex items-center gap-2 text-[11px] tracking-[0.18em] uppercase
                       border border-current/30 px-4 py-2
                       hover:border-current/70
                       transition-all duration-200"
          >
            Run Follow-Up Now
            <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </Link>
        </div>
      )}

      {isOverdue && (
        <div className="mt-4 pt-4 border-t border-current/10">
          <Link
            href={`/lab/test?followUp=${analysis.id}`}
            className="inline-flex items-center gap-2 text-[11px] tracking-[0.18em] uppercase
                       border border-current/30 px-4 py-2
                       hover:border-current/70
                       transition-all duration-200"
          >
            Run Follow-Up Test
            <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </Link>
        </div>
      )}
    </div>
  );
}

// ── Score ring (small) ────────────────────────────────────────────────────────

function ScoreRing({ score, size = 64 }) {
  if (score == null) return <div className="text-white/20 text-[12px] font-mono">—</div>;
  const r = (size / 2) - 6;
  const circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  const color = score >= 75 ? '#4ade80' : score >= 50 ? '#facc15' : '#f87171';
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="5" />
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
    </div>
  );
}

// ── Score trend chart ─────────────────────────────────────────────────────────

function TrendChart({ analyses }) {
  if (analyses.length < 2) return null;

  const W = 600;
  const H = 120;
  const PAD = { top: 20, bottom: 20, left: 20, right: 20 };

  const scores = analyses.map(a => a.health_score ?? 0).reverse(); // oldest first
  const dates  = analyses.map(a => a.created_at).reverse();
  const minS = Math.max(0,   Math.min(...scores) - 10);
  const maxS = Math.min(100, Math.max(...scores) + 10);
  const n    = scores.length;

  const cx = (i) => PAD.left + (i / (n - 1)) * (W - PAD.left - PAD.right);
  const cy = (s) => PAD.top + (1 - (s - minS) / (maxS - minS)) * (H - PAD.top - PAD.bottom);

  const polyline = scores.map((s, i) => `${cx(i)},${cy(s)}`).join(' ');

  return (
    <div className="mb-10">
      <p className="text-[10px] tracking-[0.3em] uppercase text-white/20 mb-3">Score Trend</p>
      <div className="border border-white/[0.07] bg-white/[0.02] px-4 py-4 overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ minWidth: 280, height: H }}>
          {/* Grid lines */}
          {[25, 50, 75].map(v => (
            <line key={v}
              x1={PAD.left} y1={cy(v)} x2={W - PAD.right} y2={cy(v)}
              stroke="rgba(255,255,255,0.05)" strokeWidth="1"
            />
          ))}
          {/* Line */}
          <polyline points={polyline} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" />
          {/* Dots + labels */}
          {scores.map((s, i) => {
            const color = s >= 75 ? '#4ade80' : s >= 50 ? '#facc15' : '#f87171';
            const date  = new Date(dates[i]).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            return (
              <g key={i}>
                <circle cx={cx(i)} cy={cy(s)} r="4" fill={color} />
                <text x={cx(i)} y={cy(s) - 8} textAnchor="middle" fill={color} fontSize="10" fontWeight="bold">{s}</text>
                <text x={cx(i)} y={H - 2} textAnchor="middle" fill="rgba(255,255,255,0.2)" fontSize="9">{date}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

// ── Single test card ──────────────────────────────────────────────────────────

function TestCard({ analysis, index, isLatest }) {
  const [expanded, setExpanded] = useState(isLatest);

  const date = new Date(analysis.created_at).toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric',
  });

  const ctx    = analysis.patient_context || {};
  const goals  = Array.isArray(ctx.goals) ? ctx.goals : [];
  const followUpCtx = ctx.followUp;

  const scoreDiff = analysis._scoreDiff;

  return (
    <div className={`border transition-colors duration-200 ${isLatest ? 'border-white/20' : 'border-white/[0.07]'} bg-white/[0.02]`}>
      {/* Header row */}
      <button
        onClick={() => setExpanded(e => !e)}
        className="w-full flex items-center gap-4 px-6 py-5 text-left hover:bg-white/[0.02] transition-colors"
      >
        <ScoreRing score={analysis.health_score} size={56} />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {isLatest && (
              <span className="text-[9px] tracking-[0.2em] uppercase text-white/20 border border-white/10 px-1.5 py-0.5">
                Latest
              </span>
            )}
            {analysis.prior_analysis_id && (
              <span className="text-[9px] tracking-[0.2em] uppercase text-white/20 border border-white/10 px-1.5 py-0.5">
                Follow-Up
              </span>
            )}
            {scoreDiff != null && scoreDiff !== 0 && (
              <span className={`text-[11px] font-mono font-bold ${scoreDiff > 0 ? 'text-green-400' : 'text-red-400'}`}>
                {scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff}
              </span>
            )}
          </div>
          <p className="text-[13px] text-white/60">{date}</p>
          {goals.length > 0 && (
            <p className="text-[11px] text-white/25 mt-0.5 truncate">{goals.join(' · ')}</p>
          )}
          {isLatest && (() => {
            const { months, daysLeft, isOverdue } = getFollowUpInfo(analysis);
            return (
              <p className={`text-[10px] mt-1 font-mono ${isOverdue ? 'text-red-400/70' : daysLeft <= 14 ? 'text-yellow-400/70' : 'text-white/20'}`}>
                {isOverdue
                  ? `Follow-up ${Math.abs(daysLeft)}d overdue`
                  : `Follow-up in ${daysLeft <= 6 ? `${daysLeft}d` : daysLeft <= 30 ? `${Math.ceil(daysLeft/7)}w` : `${months}mo`}`}
              </p>
            );
          })()}
        </div>

        <div className="flex items-center gap-4 flex-shrink-0">
          {analysis.biological_age_estimate != null && (
            <div className="text-right hidden sm:block">
              <p className="text-[11px] text-white/20 mb-0.5">Bio age</p>
              <p className="text-[15px] font-bold text-white/60">{analysis.biological_age_estimate}</p>
            </div>
          )}
          <svg
            className={`w-3.5 h-3.5 text-white/20 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
            fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {/* Expanded detail */}
      {expanded && (
        <div className="px-6 pb-6 border-t border-white/[0.06] pt-5 space-y-5">
          {/* What changed since prior test */}
          {followUpCtx?.interventionsSince && (
            <div>
              <p className="text-[10px] tracking-[0.25em] uppercase text-white/20 mb-3">Since Last Test</p>
              <div className="space-y-2">
                {followUpCtx.interventionsSince.peptides && (
                  <div className="flex gap-3">
                    <span className="text-[10px] tracking-[0.15em] uppercase text-white/20 w-20 flex-shrink-0 mt-0.5">Peptides</span>
                    <p className="text-[12px] text-white/45 leading-relaxed">{followUpCtx.interventionsSince.peptides}</p>
                  </div>
                )}
                {followUpCtx.interventionsSince.lifestyle && (
                  <div className="flex gap-3">
                    <span className="text-[10px] tracking-[0.15em] uppercase text-white/20 w-20 flex-shrink-0 mt-0.5">Lifestyle</span>
                    <p className="text-[12px] text-white/45 leading-relaxed">{followUpCtx.interventionsSince.lifestyle}</p>
                  </div>
                )}
                {followUpCtx.interventionsSince.other && (
                  <div className="flex gap-3">
                    <span className="text-[10px] tracking-[0.15em] uppercase text-white/20 w-20 flex-shrink-0 mt-0.5">Other</span>
                    <p className="text-[12px] text-white/45 leading-relaxed">{followUpCtx.interventionsSince.other}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CTA row */}
          <div className="flex flex-wrap gap-3 pt-1">
            {(() => {
              const { daysLeft, isOverdue } = getFollowUpInfo(analysis);
              const unlocked = isOverdue || daysLeft <= 0;
              if (unlocked) {
                return (
                  <Link
                    href={`/lab/test?followUp=${analysis.id}`}
                    className="inline-flex items-center gap-2 text-[11px] tracking-[0.18em] uppercase
                               text-white border border-white/30 px-5 py-2.5
                               hover:border-white hover:bg-white/[0.06]
                               transition-all duration-200"
                  >
                    Run Follow-Up Test
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                    </svg>
                  </Link>
                );
              }
              return (
                <div className="inline-flex items-center gap-2 text-[11px] tracking-[0.18em] uppercase
                               text-white/20 border border-white/[0.08] px-5 py-2.5 cursor-not-allowed select-none">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                  </svg>
                  Follow-Up in {daysLeft}d
                </div>
              );
            })()}

            {analysis.has_pdf && (
              <DownloadPdfButton analysisId={analysis.id} date={date} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function DownloadPdfButton({ analysisId, date }) {
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    try {
      const res  = await fetch(`${API}/biohacker/${analysisId}`);
      const data = await res.json();
      if (!data.result) return;

      const pdfRes = await fetch(`${API}/analysis/action-plan-pdf`, {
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
      className="inline-flex items-center gap-2 text-[11px] tracking-[0.18em] uppercase
                 text-white/40 border border-white/15 px-5 py-2.5
                 hover:border-white/40 hover:text-white
                 transition-all duration-200 disabled:opacity-30"
    >
      {loading ? (
        <span className="w-3 h-3 border border-white/30 border-t-white/70 rounded-full animate-spin" />
      ) : (
        <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
      )}
      {loading ? 'Generating…' : 'Download PDF'}
    </button>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [analyses, setAnalyses]       = useState([]);
  const [latestFull, setLatestFull]   = useState(null); // full result for countdown
  const [loading, setLoading]         = useState(true);

  const userKey  = session?.user?.discordId || session?.user?.email;
  const username = session?.user?.username || session?.user?.name || '';

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/lab/login');
      return;
    }
    if (!userKey) return;

    fetch(`${API}/history/biohacker/${encodeURIComponent(userKey)}`)
      .then(r => r.json())
      .then(async data => {
        const list = Array.isArray(data) ? data : [];
        setAnalyses(list);
        setLoading(false);

        // Fetch full result for latest analysis (needed for follow-up schedule)
        if (list[0]) {
          try {
            const full = await fetch(`${API}/biohacker/${list[0].id}`).then(r => r.json());
            setLatestFull({ ...list[0], result: full.result });
          } catch {}
        }
      })
      .catch(() => setLoading(false));
  }, [userKey, status, router]);

  // Compute score diffs (vs prior test in history)
  const analysesWithDiff = analyses.map((a, i) => {
    const next = analyses[i + 1]; // next in desc order = older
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
        <title>Biohacker Dashboard — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-4xl">
          <Link
            href="/lab"
            className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors mb-10 inline-block"
          >
            ← Lab
          </Link>

          {/* Header */}
          <div className="anim-fade-up-1 flex items-start justify-between gap-6 mb-12">
            <div>
              <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-3">Biohacker</p>
              <h1 className="text-4xl font-bold tracking-tight text-white leading-tight">
                Your Dashboard
              </h1>
              {username && (
                <p className="text-[13px] text-white/30 mt-2">{username}</p>
              )}
            </div>
            <Link
              href="/lab/test"
              className="flex-shrink-0 inline-flex items-center gap-2 text-[11px] tracking-[0.2em] uppercase
                         text-white border border-white/30 px-5 py-2.5 mt-2
                         hover:border-white hover:bg-white/[0.06]
                         transition-all duration-200"
            >
              New Test
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            </Link>
          </div>

          {loading ? (
            <div className="flex items-center gap-3 text-white/30 text-[13px]">
              <span className="w-3.5 h-3.5 border border-white/30 border-t-white/60 rounded-full animate-spin" />
              Loading…
            </div>
          ) : analyses.length === 0 ? (
            <div className="anim-fade-up-2 border border-white/[0.07] bg-white/[0.02] px-8 py-12">
              <p className="text-[13px] text-white/40 mb-2">No tests on record yet.</p>
              <p className="text-[12px] text-white/20 mb-8">
                Run your first biohacker analysis to start tracking your biomarker health over time.
              </p>
              <Link
                href="/lab/test"
                className="text-[12px] tracking-[0.22em] uppercase text-white/50 hover:text-white transition-colors border border-white/20 hover:border-white/50 px-6 py-2.5 inline-block"
              >
                Run First Test →
              </Link>
            </div>
          ) : (
            <>
              {/* Stats row */}
              <div className="anim-fade-up-2 grid grid-cols-2 sm:grid-cols-4 gap-px bg-white/[0.06] mb-10">
                {[
                  { label: 'Latest Score',  value: latest?.health_score   ?? '—' },
                  { label: 'Biological Age',value: latest?.biological_age_estimate ?? '—' },
                  { label: 'Total Tests',   value: totalTests },
                  { label: 'Tests Improved',value: improved > 0 ? `${improved}/${totalTests - 1}` : '—' },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-black px-5 py-5">
                    <p className="text-[9px] tracking-[0.25em] uppercase text-white/20 mb-2">{label}</p>
                    <p className="text-2xl font-bold text-white/80 font-mono">{value}</p>
                  </div>
                ))}
              </div>

              {/* Follow-up countdown */}
              {(latestFull || latest) && (
                <div className="anim-fade-up-2">
                  <FollowUpCountdown analysis={latestFull || latest} />
                </div>
              )}

              {/* Trend chart */}
              <div className="anim-fade-up-2">
                <TrendChart analyses={analyses} />
              </div>

              {/* Test history */}
              <div className="anim-fade-up-3">
                <p className="text-[10px] tracking-[0.3em] uppercase text-white/20 mb-4">Test History</p>
                <div className="space-y-px">
                  {analysesWithDiff.map((a, i) => (
                    <TestCard
                      key={a.id}
                      analysis={a}
                      index={i}
                      isLatest={i === 0}
                    />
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
