import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Navbar from '../../components/Navbar';
import { apiFetch } from '../../lib/apiClient';

const PREVIEW_COUNT = 2;
const MAX_MB        = 10;
const ACCEPTED      = '.pdf,.jpg,.jpeg,.png';

// ── Page ─────────────────────────────────────────────────────────────────────

export default function CheckoutPage() {
  const { data: session, status } = useSession();
  const router      = useRouter();
  const fileInputRef = useRef(null);

  // Carousel
  const [previewSlide, setPreviewSlide] = useState(0);

  // Waitlist status (undefined=loading, null=not joined, 'pending'|'approved'|'rejected')
  const [wlStatus, setWlStatus] = useState(undefined);

  // Step 1 — upload bloodwork
  const [step,          setStep]         = useState(1); // 1 = upload, 2 = apply
  const [file,          setFile]         = useState(null);
  const [dragOver,      setDragOver]     = useState(false);
  const [uploading,     setUploading]    = useState(false);
  const [uploadError,   setUploadError]  = useState('');
  const [submissionId,  setSubmissionId] = useState(null);

  // Step 2 — apply form
  const [name,      setName]      = useState('');
  const [note,      setNote]      = useState('');
  const [age,       setAge]       = useState('');
  const [sex,       setSex]       = useState('');
  const [goals,     setGoals]     = useState([]);
  const [joining,   setJoining]   = useState(false);
  const [joinError, setJoinError] = useState('');

  const GOAL_OPTIONS = [
    'Longevity', 'Performance', 'Cardiovascular Health',
    'Hormone Optimization', 'Weight Loss', 'Cognitive Enhancement',
    'Muscle Building', 'Recovery',
  ];
  function toggleGoal(g) {
    setGoals(prev => prev.includes(g) ? prev.filter(x => x !== g) : [...prev, g]);
  }

  // Auth gate — only acts once status is resolved (not during 'loading')
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/lab/login');
  }, [status, router]);

  // Access check + waitlist load — run once when session first becomes available.
  // Using a ref guard prevents re-running on every session object update (which
  // NextAuth triggers on focus/refetch, causing loops on mobile).
  const didCheckRef = useRef(false);
  useEffect(() => {
    if (!session || didCheckRef.current) return;
    didCheckRef.current = true;

    apiFetch('/payment/access/me')
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => { if (data.hasAccess) router.replace('/lab/dashboard'); })
      .catch(() => {});

    apiFetch('/payment/waitlist/me')
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => setWlStatus(data.status ?? null))
      .catch(() => setWlStatus(null));
  }, [session, router]);

  // Auto-scroll carousel
  useEffect(() => {
    const t = setInterval(() => setPreviewSlide(s => (s + 1) % PREVIEW_COUNT), 4000);
    return () => clearInterval(t);
  }, []);

  // ── File helpers ────────────────────────────────────────────────────────────

  function handleFile(f) {
    if (!f) return;
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowed.includes(f.type)) {
      setUploadError('Invalid file type. Please upload a PDF, JPG, or PNG.');
      return;
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setUploadError(`File exceeds the ${MAX_MB} MB limit.`);
      return;
    }
    setUploadError('');
    setFile(f);
  }

  function onDrop(e) {
    e.preventDefault();
    setDragOver(false);
    handleFile(e.dataTransfer.files?.[0]);
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (!file) { setUploadError('Please select your bloodwork file.'); return; }
    setUploading(true);
    setUploadError('');
    try {
      const body = new FormData();
      body.append('file', file);
      const res  = await apiFetch('/upload-bloodwork/waitlist', { method: 'POST', body });
      const text = await res.text();
      let data;
      try { data = JSON.parse(text); } catch { throw new Error(`Upload failed (${text.slice(0, 60)})`); }
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setSubmissionId(data.submission_id);
      setStep(2);
    } catch (err) {
      setUploadError(err.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  async function handleJoin(e) {
    e.preventDefault();
    if (!name.trim())    { setJoinError('Please enter your name.'); return; }
    if (!age || isNaN(parseInt(age, 10))) { setJoinError('Please enter your age.'); return; }
    if (!sex)            { setJoinError('Please select your sex.'); return; }
    if (goals.length === 0) { setJoinError('Please select at least one goal.'); return; }
    setJoining(true);
    setJoinError('');
    try {
      const res  = await apiFetch('/payment/waitlist', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          name:          name.trim(),
          note:          note.trim(),
          submission_id: submissionId,
          age:           parseInt(age, 10),
          sex,
          goals:         goals.map(g => g.toLowerCase()),
        }),
      });
      const data = await res.json();
      if (res.status === 409) { setWlStatus(data.status); return; }
      if (!res.ok) throw new Error(data.error || 'Failed to join waitlist');
      setWlStatus('pending');
    } catch (err) {
      setJoinError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setJoining(false);
    }
  }

  if (status === 'loading' || status === 'unauthenticated') {
    return (
      <div style={{ minHeight: '100vh', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'rgba(255,255,255,0.2)', fontSize: 12, letterSpacing: '0.2em' }}>Loading…</p>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Access — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
        <style>{`
          .co-main      { padding: 108px 32px 96px; }
          .co-back      { margin-bottom: 44px; }
          .co-titlewrap { margin-bottom: 40px; }
          .co-h1        { font-size: 30px; }
          .co-grid      { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,420px); gap: 32px; }
          @media (max-width: 640px) {
            .co-main      { padding: 76px 16px 60px; }
            .co-back      { margin-bottom: 20px; }
            .co-titlewrap { margin-bottom: 20px; }
            .co-h1        { font-size: 22px; }
            .co-grid      { grid-template-columns: 1fr; gap: 20px; }
          }
          @keyframes spin { to { transform: rotate(360deg); } }
        `}</style>
      </Head>

      <div style={{ minHeight: '100vh', background: '#000', color: '#fff', fontFamily: 'var(--f-sans, system-ui, sans-serif)' }}>
        <Navbar />

        <main className="co-main" style={{ maxWidth: 1080, margin: '0 auto' }}>

          <Link href="/lab" className="co-back" style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase',
            color: 'rgba(255,255,255,0.22)', textDecoration: 'none',
          }}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M8 2L4 6l4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Back
          </Link>

          <div className="co-titlewrap">
            <p style={{ fontSize: 10, letterSpacing: '0.35em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)', marginBottom: 8 }}>
              Private Access
            </p>
            <h1 className="co-h1" style={{ fontWeight: 700, color: '#fff', letterSpacing: '-0.02em', marginBottom: 0 }}>
              Biomarkers &amp; Precision Medicine
            </h1>
          </div>

          <div className="co-grid" style={{ alignItems: 'start' }}>

            {/* ── Left: what's included + carousel ── */}
            <div>
              <div style={{ border: '1px solid rgba(255,255,255,0.09)', background: 'rgba(255,255,255,0.02)', borderRadius: 4, padding: 0, overflow: 'hidden' }}>
                <div style={{ padding: '24px 26px 0' }}>
                  <p style={{ fontSize: 10, letterSpacing: '0.35em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.28)', marginBottom: 16 }}>What's included</p>
                  <p style={{ fontSize: 20, fontWeight: 700, color: '#fff', letterSpacing: '-0.02em', marginBottom: 6 }}>
                    ~32 precision biomarkers
                  </p>
                  <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', lineHeight: 1.7, marginBottom: 24 }}>
                    Comprehensive health report, personalised optimisation protocol, plus 4 complimentary follow-ups over 12 months.
                  </p>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 24 }}>
                    {['Thyroid','Metabolic','Lipids','CBC','Hormones','Inflammation','Vitamins','Liver/Kidney'].map(c => (
                      <span key={c} style={{
                        fontSize: 10, padding: '4px 10px',
                        border: '1px solid rgba(255,255,255,0.1)',
                        color: 'rgba(255,255,255,0.4)',
                        background: 'rgba(255,255,255,0.02)',
                        letterSpacing: '0.07em', borderRadius: 2,
                      }}>{c}</span>
                    ))}
                  </div>

                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: 22 }}>
                    <p style={{ fontSize: 10, letterSpacing: '0.28em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.22)', marginBottom: 6 }}>Preview</p>
                    <p style={{ fontSize: 14, fontWeight: 600, color: '#fff', marginBottom: 20 }}>What you'll unlock</p>
                  </div>
                </div>

                {/* Carousel */}
                <div style={{ padding: '0 16px 16px' }}>
                  <div style={{ position: 'relative' }}>
                    <div style={{ border: '2px solid rgba(255,255,255,0.22)', borderRadius: 6, overflow: 'hidden', background: '#0a0a0d', position: 'relative' }}>
                      {[
                        { src: '/preview1.png', alt: 'Dashboard preview' },
                        { src: '/preview2.png', alt: 'Insights preview'  },
                      ].map(({ src, alt }, i) => (
                        <img key={src} src={src} alt={alt} style={{
                          width: '100%', height: 'auto', display: 'block',
                          opacity: previewSlide === i ? 1 : 0,
                          transition: 'opacity 0.6s ease',
                          ...(i === 0 ? {} : { position: 'absolute', top: 0, left: 0 }),
                        }} />
                      ))}
                    </div>
                    {previewSlide > 0 && (
                      <button onClick={() => setPreviewSlide(s => s - 1)} style={{
                        position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)',
                        background: 'rgba(0,0,0,0.55)', border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '50%', width: 30, height: 30, cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 14,
                      }}>‹</button>
                    )}
                    {previewSlide < PREVIEW_COUNT - 1 && (
                      <button onClick={() => setPreviewSlide(s => s + 1)} style={{
                        position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
                        background: 'rgba(0,0,0,0.55)', border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '50%', width: 30, height: 30, cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 14,
                      }}>›</button>
                    )}
                    <div style={{ position: 'absolute', bottom: 10, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 6 }}>
                      {Array.from({ length: PREVIEW_COUNT }, (_, i) => (
                        <button key={i} onClick={() => setPreviewSlide(i)} style={{
                          width: previewSlide === i ? 18 : 6, height: 6,
                          borderRadius: 3, border: 'none', cursor: 'pointer', padding: 0,
                          background: previewSlide === i ? '#34c759' : 'rgba(255,255,255,0.25)',
                          transition: 'width 0.2s, background 0.2s',
                        }} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Right: waitlist flow ── */}
            <div>

              {/* Loading waitlist status */}
              {wlStatus === undefined && (
                <div style={{ border: '1px solid rgba(255,255,255,0.09)', background: 'rgba(255,255,255,0.02)', borderRadius: 4, padding: '24px 26px' }}>
                  <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.2)', letterSpacing: '0.1em' }}>Loading…</p>
                </div>
              )}

              {/* Not yet applied */}
              {wlStatus === null && (
                <div style={{ border: '1px solid rgba(255,255,255,0.09)', background: 'rgba(255,255,255,0.02)', borderRadius: 4, padding: '24px 26px' }}>

                  {/* Step indicators */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
                    {[
                      { n: 1, label: 'Bloodwork' },
                      { n: 2, label: 'Apply'     },
                    ].map(({ n, label }, i) => (
                      <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {i > 0 && <div style={{ width: 20, height: 1, background: 'rgba(255,255,255,0.12)' }} />}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div style={{
                            width: 20, height: 20, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 10, fontWeight: 700,
                            background: step === n ? '#fff' : step > n ? 'rgba(52,199,89,0.15)' : 'rgba(255,255,255,0.06)',
                            color:      step === n ? '#000' : step > n ? '#34c759' : 'rgba(255,255,255,0.3)',
                            border:     step > n ? '1px solid rgba(52,199,89,0.3)' : 'none',
                          }}>
                            {step > n ? '✓' : n}
                          </div>
                          <span style={{ fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', color: step >= n ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.2)' }}>
                            {label}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* ── Step 1: Upload bloodwork ── */}
                  {step === 1 && (
                    <>
                      <p style={{ fontSize: 10, letterSpacing: '0.35em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.28)', marginBottom: 14 }}>
                        Step 1 — Upload Bloodwork
                      </p>
                      <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', lineHeight: 1.75, marginBottom: 24 }}>
                        Upload your most recent lab results. This will be used for your precision biomarker analysis once you're approved.
                      </p>

                      <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {/* Drop zone */}
                        <div
                          onClick={() => fileInputRef.current?.click()}
                          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                          onDragLeave={() => setDragOver(false)}
                          onDrop={onDrop}
                          role="button"
                          tabIndex={0}
                          onKeyDown={e => e.key === 'Enter' && fileInputRef.current?.click()}
                          style={{
                            border: `1px dashed ${dragOver ? 'rgba(255,255,255,0.5)' : file ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.15)'}`,
                            background: dragOver ? 'rgba(255,255,255,0.03)' : 'transparent',
                            borderRadius: 3, padding: '24px 16px', textAlign: 'center', cursor: 'pointer',
                            transition: 'border-color 0.15s, background 0.15s',
                          }}
                        >
                          {file ? (
                            <div>
                              <p style={{ fontSize: 13, fontWeight: 600, color: 'rgba(255,255,255,0.8)', marginBottom: 4 }}>{file.name}</p>
                              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginBottom: 10 }}>{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                              <button
                                type="button"
                                onClick={e => { e.stopPropagation(); setFile(null); setUploadError(''); }}
                                style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}
                              >
                                Remove
                              </button>
                            </div>
                          ) : (
                            <div>
                              <p style={{ fontSize: 24, color: 'rgba(255,255,255,0.2)', marginBottom: 8 }}>↑</p>
                              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', marginBottom: 4 }}>Drop file or click to browse</p>
                              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.2)' }}>PDF, JPG, PNG · max {MAX_MB} MB</p>
                            </div>
                          )}
                        </div>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept={ACCEPTED}
                          style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
                          onChange={e => handleFile(e.target.files?.[0])}
                        />

                        {uploadError && (
                          <div style={{
                            display: 'flex', alignItems: 'flex-start', gap: 8,
                            padding: '10px 14px',
                            background: 'rgba(220,60,60,0.08)', border: '1px solid rgba(220,60,60,0.2)', borderRadius: 3,
                          }}>
                            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
                              <circle cx="7" cy="7" r="6" stroke="rgba(220,80,80,0.7)" strokeWidth="1.3"/>
                              <path d="M7 4v3.5M7 9.5v.5" stroke="rgba(220,80,80,0.8)" strokeWidth="1.3" strokeLinecap="round"/>
                            </svg>
                            <p style={{ fontSize: 12, color: 'rgba(220,100,100,0.9)', lineHeight: 1.55, margin: 0 }}>{uploadError}</p>
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={uploading || !file}
                          style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                            width: '100%', padding: '14px 0',
                            fontSize: 12, letterSpacing: '0.18em', textTransform: 'uppercase',
                            color: '#000', background: '#fff', border: 'none',
                            cursor: (uploading || !file) ? 'not-allowed' : 'pointer',
                            fontFamily: 'inherit', fontWeight: 700,
                            opacity: (uploading || !file) ? 0.4 : 1,
                            transition: 'opacity 0.15s', borderRadius: 3,
                          }}
                        >
                          {uploading ? (
                            <>
                              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ animation: 'spin 0.9s linear infinite' }}>
                                <circle cx="7" cy="7" r="5.5" stroke="rgba(0,0,0,0.3)" strokeWidth="1.5"/>
                                <path d="M7 1.5A5.5 5.5 0 0112.5 7" stroke="#000" strokeWidth="1.5" strokeLinecap="round"/>
                              </svg>
                              Uploading…
                            </>
                          ) : (
                            <>
                              Upload &amp; Continue
                              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                                <path d="M2 6h8M6 2l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                              </svg>
                            </>
                          )}
                        </button>
                      </form>
                    </>
                  )}

                  {/* ── Step 2: Apply ── */}
                  {step === 2 && (
                    <>
                      <p style={{ fontSize: 10, letterSpacing: '0.35em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.28)', marginBottom: 14 }}>
                        Step 2 — Apply for Access
                      </p>
                      <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', lineHeight: 1.75, marginBottom: 24 }}>
                        We review applications manually and will email you once a decision is made. Once approved, your analysis runs automatically.
                      </p>

                      <form onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <div>
                          <label style={{ display: 'block', fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.35)', marginBottom: 7 }}>
                            Name
                          </label>
                          <input
                            type="text"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="Your full name"
                            maxLength={120}
                            style={{
                              width: '100%', boxSizing: 'border-box', padding: '11px 14px',
                              fontSize: 13, fontFamily: 'inherit',
                              background: 'rgba(255,255,255,0.04)',
                              border: '1px solid rgba(255,255,255,0.12)',
                              color: '#fff', outline: 'none', borderRadius: 3,
                            }}
                          />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                          <div>
                            <label style={{ display: 'block', fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.35)', marginBottom: 7 }}>
                              Age
                            </label>
                            <input
                              type="number"
                              value={age}
                              onChange={e => setAge(e.target.value)}
                              placeholder="e.g. 33"
                              min={1}
                              max={120}
                              style={{
                                width: '100%', boxSizing: 'border-box', padding: '11px 14px',
                                fontSize: 13, fontFamily: 'inherit',
                                background: 'rgba(255,255,255,0.04)',
                                border: '1px solid rgba(255,255,255,0.12)',
                                color: '#fff', outline: 'none', borderRadius: 3,
                              }}
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.35)', marginBottom: 7 }}>
                              Sex
                            </label>
                            <select
                              value={sex}
                              onChange={e => setSex(e.target.value)}
                              style={{
                                width: '100%', boxSizing: 'border-box', padding: '11px 14px',
                                fontSize: 13, fontFamily: 'inherit',
                                background: '#0a0a0a',
                                border: '1px solid rgba(255,255,255,0.12)',
                                color: sex ? '#fff' : 'rgba(255,255,255,0.3)',
                                outline: 'none', borderRadius: 3,
                              }}
                            >
                              <option value="">Select</option>
                              <option value="male">Male</option>
                              <option value="female">Female</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.35)', marginBottom: 10 }}>
                            Goals
                          </label>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                            {GOAL_OPTIONS.map(g => (
                              <button
                                key={g}
                                type="button"
                                onClick={() => toggleGoal(g)}
                                style={{
                                  fontSize: 11, padding: '6px 12px',
                                  border: goals.includes(g) ? '1px solid rgba(255,255,255,0.5)' : '1px solid rgba(255,255,255,0.12)',
                                  background: goals.includes(g) ? 'rgba(255,255,255,0.06)' : 'transparent',
                                  color: goals.includes(g) ? '#fff' : 'rgba(255,255,255,0.35)',
                                  cursor: 'pointer', borderRadius: 2, fontFamily: 'inherit',
                                  transition: 'border-color 0.15s, color 0.15s, background 0.15s',
                                }}
                              >
                                {g}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.35)', marginBottom: 7 }}>
                            Tell us about yourself{' '}
                            <span style={{ color: 'rgba(255,255,255,0.18)', textTransform: 'none', letterSpacing: 0 }}>— optional</span>
                          </label>
                          <textarea
                            value={note}
                            onChange={e => setNote(e.target.value)}
                            placeholder="Your background, goals, or why you're interested in precision biomarker testing…"
                            maxLength={500}
                            rows={4}
                            style={{
                              width: '100%', boxSizing: 'border-box', padding: '11px 14px',
                              fontSize: 13, fontFamily: 'inherit', lineHeight: 1.6,
                              background: 'rgba(255,255,255,0.04)',
                              border: '1px solid rgba(255,255,255,0.12)',
                              color: '#fff', outline: 'none', borderRadius: 3,
                              resize: 'vertical',
                            }}
                          />
                        </div>

                        {joinError && (
                          <div style={{
                            display: 'flex', alignItems: 'flex-start', gap: 8,
                            padding: '10px 14px',
                            background: 'rgba(220,60,60,0.08)', border: '1px solid rgba(220,60,60,0.2)', borderRadius: 3,
                          }}>
                            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
                              <circle cx="7" cy="7" r="6" stroke="rgba(220,80,80,0.7)" strokeWidth="1.3"/>
                              <path d="M7 4v3.5M7 9.5v.5" stroke="rgba(220,80,80,0.8)" strokeWidth="1.3" strokeLinecap="round"/>
                            </svg>
                            <p style={{ fontSize: 12, color: 'rgba(220,100,100,0.9)', lineHeight: 1.55, margin: 0 }}>{joinError}</p>
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: 10 }}>
                          <button
                            type="button"
                            onClick={() => setStep(1)}
                            style={{
                              padding: '14px 18px', fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase',
                              color: 'rgba(255,255,255,0.35)', background: 'none',
                              border: '1px solid rgba(255,255,255,0.12)', borderRadius: 3,
                              cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
                            }}
                          >
                            ← Back
                          </button>
                          <button
                            type="submit"
                            disabled={joining}
                            style={{
                              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                              padding: '14px 0',
                              fontSize: 12, letterSpacing: '0.18em', textTransform: 'uppercase',
                              color: '#000', background: '#fff', border: 'none',
                              cursor: joining ? 'not-allowed' : 'pointer',
                              fontFamily: 'inherit', fontWeight: 700,
                              opacity: joining ? 0.5 : 1,
                              transition: 'opacity 0.15s', borderRadius: 3,
                            }}
                          >
                            {joining ? (
                              <>
                                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ animation: 'spin 0.9s linear infinite' }}>
                                  <circle cx="7" cy="7" r="5.5" stroke="rgba(0,0,0,0.3)" strokeWidth="1.5"/>
                                  <path d="M7 1.5A5.5 5.5 0 0112.5 7" stroke="#000" strokeWidth="1.5" strokeLinecap="round"/>
                                </svg>
                                Submitting…
                              </>
                            ) : (
                              <>
                                Apply for Access
                                <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                                  <path d="M2 6h8M6 2l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    </>
                  )}

                  <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.15)', lineHeight: 1.65, marginTop: 20, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                    Biomarker testing is for informational and research purposes only. VRIL Labs is not a medical provider.
                  </p>
                </div>
              )}

              {/* Pending review */}
              {wlStatus === 'pending' && (
                <div style={{ border: '1px solid rgba(255,255,255,0.09)', background: 'rgba(255,255,255,0.02)', borderRadius: 4, padding: '24px 26px' }}>
                  <p style={{ fontSize: 10, letterSpacing: '0.35em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.28)', marginBottom: 20 }}>
                    Application Received
                  </p>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 24 }}>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#f59e0b', flexShrink: 0, marginTop: 4, boxShadow: '0 0 8px rgba(245,158,11,0.4)' }} />
                    <div>
                      <p style={{ fontSize: 16, fontWeight: 600, color: '#fff', marginBottom: 8, letterSpacing: '-0.01em' }}>Under review</p>
                      <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', lineHeight: 1.75 }}>
                        We've received your application and bloodwork. Once approved, your precision analysis
                        will run automatically and be ready in your dashboard.
                      </p>
                    </div>
                  </div>
                  <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.18)', lineHeight: 1.65 }}>
                    No action needed — you'll receive an email when a decision is made.
                  </p>
                </div>
              )}

              {/* Rejected */}
              {wlStatus === 'rejected' && (
                <div style={{ border: '1px solid rgba(255,255,255,0.09)', background: 'rgba(255,255,255,0.02)', borderRadius: 4, padding: '24px 26px' }}>
                  <p style={{ fontSize: 10, letterSpacing: '0.35em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.28)', marginBottom: 20 }}>
                    Application Status
                  </p>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'rgba(220,80,80,0.8)', flexShrink: 0, marginTop: 4 }} />
                    <div>
                      <p style={{ fontSize: 16, fontWeight: 600, color: '#fff', marginBottom: 8, letterSpacing: '-0.01em' }}>Not approved at this time</p>
                      <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', lineHeight: 1.75 }}>
                        Your application was not approved in this round. If you believe this is an error
                        or would like to reapply, please contact us.
                      </p>
                    </div>
                  </div>
                </div>
              )}

            </div>
          </div>
        </main>
      </div>
    </>
  );
}
