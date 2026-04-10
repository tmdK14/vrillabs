import { useState, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Navbar from '../../components/Navbar';

const API      = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const ACCEPTED = '.pdf,.jpg,.jpeg,.png';
const MAX_MB   = 10;

const label = 'block text-[11px] tracking-[0.22em] uppercase text-white/40 mb-2';
const hint  = 'text-[11px] text-white/25 mt-1.5 tracking-wide';

export default function LabUploadPage() {
  const { data: session } = useSession();
  const router = useRouter();

  const [file, setFile]               = useState(null);
  const [dragOver, setDragOver]       = useState(false);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState(null);
  const [peptideInterest, setPeptide] = useState(false);
  const fileInputRef                  = useRef(null);

  const discordId = session?.user?.discordId  || null;
  const userEmail = session?.user?.email      || null;

  function handleFile(f) {
    if (!f) return;
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowed.includes(f.type)) {
      setError('Invalid file type. Please upload a PDF, JPG, or PNG.');
      return;
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`File exceeds the ${MAX_MB} MB limit.`);
      return;
    }
    setError(null);
    setFile(f);
  }

  function onDrop(e) {
    e.preventDefault();
    setDragOver(false);
    handleFile(e.dataTransfer.files?.[0]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (!discordId && !userEmail) { setError('Session error — please sign in again.'); return; }
    if (!file)                    { setError('Please select a file to upload.'); return; }

    setLoading(true);
    try {
      const body = new FormData();
      if (discordId) body.append('discord_id', discordId);
      if (userEmail) body.append('email', userEmail);
      body.append('file', file);
      body.append('peptide_stack_interest', String(peptideInterest));

      const res  = await fetch(`${API}/upload-bloodwork`, { method: 'POST', body });
      const text = await res.text();
      let data;
      try { data = JSON.parse(text); }
      catch { throw new Error(`API unreachable (got: ${text.slice(0, 60)})`); }

      if (!res.ok) throw new Error(data.error || 'Upload failed');

      // Redirect to analysis page
      router.push(`/lab/analysis/${data.submission_id}`);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <>
      <Head>
        <title>Submit Bloodwork — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        <main className="pt-32 pb-28 px-8 md:px-16 lg:px-24 max-w-lg">

          {/* ── Breadcrumb ────────────────────────────────────────────── */}
          <div className="anim-fade-up-1 mb-12">
            <Link
              href="/lab"
              className="text-[11px] tracking-[0.25em] uppercase text-white/25 hover:text-white/50 transition-colors duration-200 mb-6 inline-block"
            >
              ← Lab
            </Link>
            <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-4">
              Bloodwork Portal
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-white mb-4 leading-tight">
              Submit Your<br />Bloodwork
            </h1>
            <p className="text-[14px] text-white/45 leading-relaxed max-w-sm">
              Upload your lab results and receive a free biomarker
              analysis with a personalized peptide stack.
            </p>
          </div>

          {/* ── Session badge ────────────────────────────────────────── */}
          <div className="anim-fade-up-2 mb-10 flex items-center gap-3">
            {session?.user?.avatar && (
              <img
                src={session.user.avatar}
                alt={session.user.username}
                className="w-7 h-7 rounded-full border border-white/15"
              />
            )}
            <div>
              <p className="text-[11px] text-white/30 tracking-wide">
                Submitting as{' '}
                <span className="text-white/60">
                  {session?.user?.username || session?.user?.name}
                </span>
              </p>
            </div>
          </div>

          {/* ── Disclaimer ────────────────────────────────────────────── */}
          <div className="anim-fade-up-2 border-l border-white/20 pl-4 mb-10">
            <p className="text-[10px] tracking-[0.25em] uppercase text-white/25 mb-1">
              Disclaimer
            </p>
            <p className="text-[13px] text-white/40 leading-relaxed">
              This platform does not provide medical advice. Upload at your own discretion.
            </p>
          </div>

          {/* ── Form ──────────────────────────────────────────────────── */}
          <form onSubmit={handleSubmit} className="anim-fade-up-3 space-y-7">

            {/* Drop zone */}
            <div>
              <label className={label}>Bloodwork File</label>
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
                className={[
                  'border border-dashed px-6 py-12 text-center cursor-pointer transition-all duration-200',
                  dragOver
                    ? 'border-white/50 bg-white/[0.04]'
                    : file
                      ? 'border-white/30 bg-white/[0.03]'
                      : 'border-white/15 hover:border-white/30',
                ].join(' ')}
              >
                {file ? (
                  <div>
                    <p className="text-[13px] font-semibold text-white/80 mb-1 tracking-wide">
                      {file.name}
                    </p>
                    <p className="text-[11px] text-white/30">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setFile(null); }}
                      className="mt-3 text-[11px] text-white/30 hover:text-white/60 underline transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="text-white/20 text-xl mb-3">↑</div>
                    <p className="text-[13px] text-white/40 mb-1 tracking-wide">
                      Drop file here or click to browse
                    </p>
                    <p className="text-[11px] text-white/20">
                      PDF, JPG, PNG · max {MAX_MB} MB
                    </p>
                  </div>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED}
                className="absolute opacity-0 w-0 h-0 pointer-events-none"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </div>

            {/* Error */}
            {error && (
              <p className="text-[12px] text-red-400/80 border border-red-500/20 bg-red-500/[0.04] px-4 py-3 tracking-wide">
                {error}
              </p>
            )}

            {/* Peptide stack interest */}
            <label className="flex items-start gap-3 cursor-pointer group">
              <input
                type="checkbox"
                checked={peptideInterest}
                onChange={(e) => setPeptide(e.target.checked)}
                className="mt-0.5 w-3.5 h-3.5 flex-shrink-0 accent-white cursor-pointer"
              />
              <span className="text-[11px] tracking-[0.12em] text-white/30 group-hover:text-white/45 transition-colors duration-200">
                Include a personalized peptide stack recommendation{' '}
                <span className="text-white/20">(free)</span>
              </span>
            </label>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-3
                         text-[13px] tracking-[0.22em] uppercase text-white
                         border border-white/35 px-8 py-3.5
                         transition-all duration-300
                         hover:border-white hover:bg-white/[0.06]
                         disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <span className="w-3.5 h-3.5 border border-white/40 border-t-white/80 rounded-full animate-spin" />
                  Uploading…
                </>
              ) : (
                <>
                  Submit & Analyze
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </>
              )}
            </button>
          </form>

          {/* ── Privacy note ──────────────────────────────────────────── */}
          <PrivacyNote />
        </main>
      </div>
    </>
  );
}

function PrivacyNote() {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-12 pt-8 border-t border-white/10">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 text-[10px] tracking-[0.25em] uppercase text-white/25
                   hover:text-white/45 transition-colors duration-200"
      >
        <span className="text-[10px]">{open ? '−' : '+'}</span>
        Data Privacy
      </button>
      {open && (
        <p className="mt-4 text-[12px] text-white/30 leading-relaxed max-w-sm">
          Once submitted, bloodwork samples are treated as unassigned — your Discord ID
          is only used to deliver results back to you. We do not store or share your
          health data with third parties.
        </p>
      )}
    </div>
  );
}
