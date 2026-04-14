import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Navbar from '../../components/Navbar';
import { apiFetch } from '../../lib/apiClient';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const STATUS_STYLES = {
  complete:   { dot: 'bg-green-400',   label: 'Complete'   },
  processing: { dot: 'bg-yellow-400 animate-pulse', label: 'Processing' },
  failed:     { dot: 'bg-red-400',     label: 'Failed'     },
};

function ScoreBar({ score }) {
  if (score == null) return <span className="text-white/20 text-[12px]">—</span>;
  const color = score >= 75 ? 'bg-green-400' : score >= 50 ? 'bg-yellow-400' : 'bg-red-400';
  return (
    <div className="flex items-center gap-3">
      <div className="w-20 h-1 bg-white/10 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${score}%` }} />
      </div>
      <span className="text-[12px] text-white/60 font-mono tabular-nums">{score}</span>
    </div>
  );
}

function BloodworkRow({ row, onDownload, downloading }) {
  const st = STATUS_STYLES[row.status] || STATUS_STYLES.processing;
  const date = row.completed_at || row.created_at;
  const formatted = date
    ? new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '—';

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-4 border border-white/[0.07] bg-white/[0.02] px-6 py-5 hover:border-white/[0.14] transition-colors duration-200">
      <div className="flex-1 min-w-0">
        <p className="text-[13px] text-white/70 truncate">{row.file_name || 'Bloodwork upload'}</p>
        <p className="text-[11px] text-white/25 mt-0.5 font-mono">{formatted}</p>
      </div>

      <div className="sm:w-36 flex-shrink-0">
        <ScoreBar score={row.overall_score} />
      </div>

      <div className="sm:w-24 flex-shrink-0">
        {row.biological_age ? (
          <p className="text-[12px] text-white/40">
            Bio age <span className="text-white/65">{row.biological_age}</span>
          </p>
        ) : (
          <span className="text-white/20 text-[12px]">—</span>
        )}
      </div>

      <div className="sm:w-24 flex-shrink-0 flex items-center gap-2">
        <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${st.dot}`} />
        <span className="text-[11px] tracking-[0.15em] uppercase text-white/35">{st.label}</span>
      </div>

      <div className="flex items-center gap-3 flex-shrink-0">
        {row.status === 'complete' && (
          <>
            <Link
              href={`/lab/analysis/${row.submission_id}`}
              className="text-[11px] tracking-[0.18em] uppercase text-white/40 hover:text-white transition-colors duration-200"
            >
              View
            </Link>
            <button
              onClick={() => onDownload(row)}
              disabled={downloading === row.id}
              className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.18em] uppercase
                         text-white/40 border border-white/15 px-3 py-1.5
                         hover:border-white/40 hover:text-white
                         transition-all duration-200 disabled:opacity-30"
            >
              {downloading === row.id ? (
                <span className="w-2.5 h-2.5 border border-white/30 border-t-white/70 rounded-full animate-spin" />
              ) : (
                <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              )}
              PDF
            </button>
          </>
        )}
        {row.status === 'processing' && (
          <Link
            href={`/lab/analysis/${row.submission_id}`}
            className="text-[11px] tracking-[0.18em] uppercase text-white/40 hover:text-white transition-colors duration-200"
          >
            View
          </Link>
        )}
      </div>
    </div>
  );
}

function BiohackerRow({ row, onDownloadPdf, downloading }) {
  const date = row.completed_at || row.created_at;
  const formatted = date
    ? new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '—';

  const ctx = row.patient_context || {};
  const goalLabel = Array.isArray(ctx.goals) && ctx.goals.length > 0
    ? ctx.goals.slice(0, 2).join(', ')
    : null;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-4 border border-white/[0.07] bg-white/[0.02] px-6 py-5 hover:border-white/[0.14] transition-colors duration-200">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-[9px] tracking-[0.2em] uppercase text-white/20 border border-white/10 px-1.5 py-0.5">
            Biohacker
          </span>
          {goalLabel && (
            <span className="text-[11px] text-white/35 truncate">{goalLabel}</span>
          )}
        </div>
        <p className="text-[11px] text-white/25 font-mono">{formatted}</p>
      </div>

      <div className="sm:w-36 flex-shrink-0">
        <ScoreBar score={row.health_score} />
      </div>

      <div className="sm:w-24 flex-shrink-0">
        {row.biological_age_estimate != null ? (
          <p className="text-[12px] text-white/40">
            Bio age <span className="text-white/65">{row.biological_age_estimate}</span>
          </p>
        ) : (
          <span className="text-white/20 text-[12px]">—</span>
        )}
      </div>

      <div className="sm:w-24 flex-shrink-0 flex items-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-green-400" />
        <span className="text-[11px] tracking-[0.15em] uppercase text-white/35">Complete</span>
      </div>

      <div className="flex items-center gap-3 flex-shrink-0">
        {row.has_pdf && (
          <button
            onClick={() => onDownloadPdf(row)}
            disabled={downloading === row.id}
            className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.18em] uppercase
                       text-white/40 border border-white/15 px-3 py-1.5
                       hover:border-white/40 hover:text-white
                       transition-all duration-200 disabled:opacity-30"
          >
            {downloading === row.id ? (
              <span className="w-2.5 h-2.5 border border-white/30 border-t-white/70 rounded-full animate-spin" />
            ) : (
              <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            )}
            PDF
          </button>
        )}
        {!row.has_pdf && (
          <button
            onClick={() => onDownloadPdf(row)}
            disabled={downloading === row.id}
            className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.18em] uppercase
                       text-white/40 border border-white/15 px-3 py-1.5
                       hover:border-white/40 hover:text-white
                       transition-all duration-200 disabled:opacity-30"
          >
            {downloading === row.id ? (
              <span className="w-2.5 h-2.5 border border-white/30 border-t-white/70 rounded-full animate-spin" />
            ) : '↓'}
            PDF
          </button>
        )}
      </div>
    </div>
  );
}

export default function HistoryPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [bloodworkRows, setBloodworkRows]   = useState([]);
  const [biohackerRows, setBiohackerRows]   = useState([]);
  const [loading, setLoading]               = useState(true);
  const [downloading, setDownloading]       = useState(null);

  const userKey  = session?.user?.discordId || session?.user?.email;
  const username = session?.user?.username || session?.user?.name || '';

  useEffect(() => {
    if (status === 'unauthenticated') { router.replace('/lab/login'); return; }
    if (!session) return;
    Promise.all([
      apiFetch('/history/me').then(r => (r.ok ? r.json() : [])).catch(() => []),
      apiFetch('/history/biohacker/me').then(r => (r.ok ? r.json() : [])).catch(() => []),
    ]).then(([bw, bh]) => {
      setBloodworkRows(Array.isArray(bw) ? bw : []);
      setBiohackerRows(Array.isArray(bh) ? bh : []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [session, status, userKey, router]);

  async function handleBloodworkDownload(row) {
    setDownloading(row.id);
    try {
      const res  = await apiFetch(`/analysis/${row.submission_id}`);
      if (!res.ok) throw new Error('Could not load analysis');
      const data = await res.json();
      const { generateBloodworkPDF } = await import('../../components/BloodworkPDFV2');
      await generateBloodworkPDF({ data, username });
    } catch (err) {
      console.error('PDF generation failed:', err);
    } finally {
      setDownloading(null);
    }
  }

  async function handleBiohackerPdfDownload(row) {
    setDownloading(row.id);
    try {
      // Fetch full analysis result from DB
      const res  = await apiFetch(`/biohacker/${row.id}`);
      if (!res.ok) throw new Error('Could not load analysis');
      const data = await res.json();

      if (!data.result) throw new Error('No analysis data found');

      // Re-generate PDF via the API
      const pdfRes = await apiFetch('/analysis/action-plan-pdf', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          data:        data.result,
          patientName: username || 'VRIL Member',
          date:        new Date(row.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        }),
      });

      if (!pdfRes.ok) throw new Error('PDF generation failed');

      const blob = await pdfRes.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `vril-biohacker-${new Date(row.created_at).toISOString().slice(0, 10)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Biohacker PDF download failed:', err);
    } finally {
      setDownloading(null);
    }
  }

  const totalRows = bloodworkRows.length + biohackerRows.length;

  return (
    <>
      <Head>
        <title>Analysis History — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-5xl">
          <Link
            href="/lab"
            className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors mb-10 inline-block"
          >
            ← Lab
          </Link>

          <div className="anim-fade-up-1 mb-10">
            <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-3">Lab</p>
            <h1 className="text-4xl font-bold tracking-tight text-white">Analysis History</h1>
            {username && (
              <p className="text-[13px] text-white/30 mt-2">{username}</p>
            )}
          </div>

          {loading ? (
            <div className="anim-fade-up-2 flex items-center gap-3 text-white/30 text-[13px]">
              <span className="w-3.5 h-3.5 border border-white/30 border-t-white/60 rounded-full animate-spin" />
              Loading history…
            </div>
          ) : totalRows === 0 ? (
            <div className="anim-fade-up-2 border border-white/[0.07] bg-white/[0.02] px-8 py-10">
              <p className="text-[13px] text-white/40 mb-4">No analyses yet.</p>
              <Link
                href="/lab"
                className="text-[12px] tracking-[0.22em] uppercase text-white/50 hover:text-white transition-colors duration-200"
              >
                Upload bloodwork →
              </Link>
            </div>
          ) : (
            <div className="space-y-10 anim-fade-up-2">
              {/* Biohacker tests */}
              {biohackerRows.length > 0 && (
                <div>
                  <p className="text-[10px] tracking-[0.3em] uppercase text-white/25 mb-4">Biohacker Tests</p>
                  <div className="space-y-px">
                    {biohackerRows.map(row => (
                      <BiohackerRow
                        key={row.id}
                        row={row}
                        onDownloadPdf={handleBiohackerPdfDownload}
                        downloading={downloading}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Bloodwork analyses */}
              {bloodworkRows.length > 0 && (
                <div>
                  <p className="text-[10px] tracking-[0.3em] uppercase text-white/25 mb-4">Bloodwork Analyses</p>
                  <div className="space-y-px">
                    {bloodworkRows.map(row => (
                      <BloodworkRow
                        key={row.id}
                        row={row}
                        onDownload={handleBloodworkDownload}
                        downloading={downloading}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </>
  );
}
