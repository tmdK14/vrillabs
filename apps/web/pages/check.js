import { useState } from 'react';
import Head from 'next/head';
import Navbar from '../components/Navbar';

const API = '/backend';

const STATUS_LABELS = {
  pending:  'Pending Review',
  approved: 'Approved',
  rejected: 'Rejected',
};

export default function CheckPage() {
  const [submissionId, setSubmissionId] = useState('');
  const [loading, setLoading]           = useState(false);
  const [submission, setSubmission]     = useState(null);
  const [error, setError]               = useState(null);

  async function handleCheck(e) {
    e.preventDefault();
    setError(null);
    setSubmission(null);

    const id = submissionId.trim();
    if (!id) { setError('Submission ID is required.'); return; }

    setLoading(true);
    try {
      const res  = await fetch(`${API}/submission-status/${encodeURIComponent(id)}`);
      const text = await res.text();
      let data;
      try { data = JSON.parse(text); }
      catch { throw new Error(`API unreachable — check backend URL`); }
      if (!res.ok) throw new Error(data.error || 'Not found');
      setSubmission(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Head>
        <title>Check Status — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        <main className="flex flex-col items-center justify-center min-h-screen px-8">
          <div className="w-full max-w-sm anim-fade-up-1">

            <div className="text-center mb-10">
              <h1
                style={{
                  fontFamily:    'var(--f-sans)',
                  fontSize:      'clamp(28px, 4vw, 40px)',
                  fontWeight:    900,
                  letterSpacing: '-0.03em',
                  color:         '#ffffff',
                  marginBottom:  '12px',
                }}
              >
                Check Status
              </h1>
              <p
                style={{
                  fontFamily: 'var(--f-sans)',
                  fontSize:   '14px',
                  fontWeight: 300,
                  color:      'rgba(255,255,255,0.35)',
                  lineHeight: 1.55,
                }}
              >
                Enter the submission ID from your bloodwork upload.
              </p>
            </div>

            <form onSubmit={handleCheck} className="space-y-4 anim-fade-up-2">
              <div>
                <label
                  className="block mb-2"
                  htmlFor="sub-id"
                  style={{
                    fontFamily:    'var(--f--mono)',
                    fontSize:      '10px',
                    letterSpacing: '0.28em',
                    textTransform: 'uppercase',
                    color:         'rgba(255,255,255,0.30)',
                  }}
                >
                  Submission ID
                </label>
                <input
                  id="sub-id"
                  type="text"
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  value={submissionId}
                  onChange={(e) => setSubmissionId(e.target.value)}
                  disabled={loading}
                  autoComplete="off"
                  className="w-full bg-transparent border-b border-white/15 py-3
                             text-[13px] text-white placeholder-white/20 font-mono
                             focus:outline-none focus:border-white/40
                             transition-colors duration-200"
                />
              </div>

              {error && (
                <p className="text-[12px] text-red-400/80 border border-red-500/20 bg-red-500/[0.04] px-4 py-3">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || !submissionId.trim()}
                className="w-full inline-flex items-center justify-center gap-2
                           text-[13px] tracking-[0.22em] uppercase text-white
                           border border-white/35 px-8 py-3.5
                           transition-all duration-300
                           hover:border-white hover:bg-white/[0.06]
                           disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="w-3.5 h-3.5 border border-white/30 border-t-white/80 rounded-full animate-spin" />
                ) : 'Check Status'}
              </button>
            </form>

            {submission && (
              <div
                className="mt-8 space-y-4 anim-fade-up-3"
                style={{
                  border:       '1px solid rgba(255,255,255,0.08)',
                  padding:      '20px',
                  background:   'rgba(255,255,255,0.02)',
                }}
              >
                <div className="flex items-center justify-between">
                  <p
                    style={{
                      fontFamily:    'var(--f--mono)',
                      fontSize:      '10px',
                      letterSpacing: '0.28em',
                      textTransform: 'uppercase',
                      color:         'rgba(255,255,255,0.25)',
                    }}
                  >
                    Result
                  </p>
                  <span
                    style={{
                      fontFamily:    'var(--f--mono)',
                      fontSize:      '10px',
                      letterSpacing: '0.2em',
                      textTransform: 'uppercase',
                      color: submission.status === 'approved'
                        ? 'rgba(134,239,172,0.8)'
                        : submission.status === 'rejected'
                        ? 'rgba(252,165,165,0.8)'
                        : 'rgba(255,255,255,0.35)',
                    }}
                  >
                    {STATUS_LABELS[submission.status] || submission.status}
                  </span>
                </div>

                <div className="space-y-2">
                  <Row label="ID"        value={submission.id} mono />
                  <Row label="Submitted" value={fmt(submission.created_at)} />
                  {submission.reviewed_at && (
                    <Row label="Reviewed" value={fmt(submission.reviewed_at)} />
                  )}
                </div>

                {submission.status === 'approved' && (
                  <p style={{ fontFamily: 'var(--f--mono)', fontSize: '11px', color: 'rgba(134,239,172,0.65)', lineHeight: 1.5 }}>
                    Your Discord role has been assigned. Welcome to VRIL.
                  </p>
                )}
                {submission.status === 'rejected' && (
                  <p style={{ fontFamily: 'var(--f--mono)', fontSize: '11px', color: 'rgba(252,165,165,0.65)', lineHeight: 1.5 }}>
                    Your submission was not approved. You may resubmit with updated bloodwork.
                  </p>
                )}
              </div>
            )}

          </div>
        </main>

        <footer className="absolute bottom-8 w-full text-center">
          <p
            style={{
              fontFamily:    'var(--f--mono)',
              fontSize:      '10px',
              letterSpacing: '0.22em',
              textTransform: 'uppercase',
              color:         'rgba(255,255,255,0.10)',
              userSelect:    'none',
            }}
          >
            VRIL LABS © {new Date().getFullYear()}
          </p>
        </footer>
      </div>
    </>
  );
}

function Row({ label, value, mono = false }) {
  return (
    <div className="flex gap-3">
      <span
        style={{
          fontFamily:    'var(--f--mono)',
          fontSize:      '10px',
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          color:         'rgba(255,255,255,0.20)',
          width:         '72px',
          flexShrink:    0,
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontFamily: mono ? 'var(--f--mono)' : 'var(--f-sans)',
          fontSize:   '12px',
          color:      'rgba(255,255,255,0.55)',
          wordBreak:  'break-all',
        }}
      >
        {value}
      </span>
    </div>
  );
}

function fmt(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
