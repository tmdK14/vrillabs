import { useState, useEffect } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { apiFetch } from '../lib/apiClient';

const BUILD_PHRASES = [
  'Parsing biomarkers',
  'Mapping patterns',
  'Building report',
  'Finalising system',
];

// ── Step wrapper — fades in on mount ─────────────────────────────────────────
function Step({ children }) {
  return (
    <div className="page-fade-in w-full flex flex-col items-center justify-center px-8">
      {children}
    </div>
  );
}

// ── Shared input style ────────────────────────────────────────────────────────
const inputCls = `
  w-full bg-transparent border-b border-white/15 px-0 py-3
  text-white placeholder-white/18
  focus:outline-none focus:border-white/45
  transition-colors duration-300
`.trim();

const btnCls = `
  w-full text-[11px] tracking-[0.3em] uppercase text-white
  border border-white/20 py-3.5
  hover:border-white/50 hover:bg-white/[0.03]
  transition-all duration-300
  disabled:opacity-20 disabled:cursor-not-allowed
`.trim();

function Spinner() {
  return (
    <span className="inline-block w-3 h-3 border border-white/30 border-t-white/80 rounded-full animate-spin" />
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function FlowPage() {
  const router = useRouter();
  const callbackUrl = (typeof router.query.callbackUrl === 'string' && router.query.callbackUrl) || '/lab/dashboard';

  const [step, setStep]               = useState(1);
  const [email, setEmail]             = useState('');
  const [otp, setOtp]                 = useState('');
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState(null);
  const [phraseIdx, setPhraseIdx]     = useState(0);
  const [phraseVis, setPhraseVis]     = useState(true);

  // ── Step 1: send OTP ───────────────────────────────────────────────────────
  async function handleEmail(e) {
    e.preventDefault();
    if (!email) return;
    setError(null);
    setLoading(true);
    try {
      const res  = await fetch('/api/auth/send-otp', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send code.');
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // ── Step 2: verify OTP ─────────────────────────────────────────────────────
  async function handleOTP(e) {
    e.preventDefault();
    if (otp.length !== 6) return;
    setError(null);
    setLoading(true);
    try {
      const result = await signIn('email-otp', {
        email,
        otp,
        redirect: false,
        callbackUrl,
      });
      if (result?.error) throw new Error('Invalid or expired code.');
      setStep(3);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  // ── Step 3: building — rotate phrases, prefetch, redirect ─────────────────
  useEffect(() => {
    if (step !== 3) return;

    let alive = true;

    // Phrase rotation
    const interval = setInterval(() => {
      setPhraseVis(false);
      setTimeout(() => {
        if (!alive) return;
        setPhraseIdx(i => (i + 1) % BUILD_PHRASES.length);
        setPhraseVis(true);
      }, 280);
    }, 1200);

    // Prefetch history + latest record in parallel with min display time
    const prefetch = async () => {
      try {
        const histRes = await apiFetch('/history/biohacker/me');
        if (histRes.ok) {
          const data = await histRes.json();
          if (Array.isArray(data) && data[0]) {
            await apiFetch(`/biohacker/${data[0].id}`);
          }
        }
      } catch { /* non-fatal */ }
    };

    Promise.all([
      prefetch(),
      new Promise(res => setTimeout(res, 2600)),
    ]).then(() => {
      if (alive) router.push(callbackUrl);
    });

    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [step, router]);

  return (
    <>
      <Head>
        <title>VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div
        className="fixed inset-0 bg-black flex flex-col items-center justify-center"
        style={{ fontFamily: 'var(--f-sans)' }}
      >
        {/* ── Step 1: Email ───────────────────────────────────────────────── */}
        {step === 1 && (
          <Step key="email">
            <div className="w-full max-w-[320px]">
              <p
                className="text-center mb-10"
                style={{
                  fontFamily:    'var(--f--mono)',
                  fontSize:      '10px',
                  letterSpacing: '0.38em',
                  textTransform: 'uppercase',
                  color:         'rgba(255,255,255,0.20)',
                }}
              >
                Enter
              </p>

              <form onSubmit={handleEmail} className="space-y-5">
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  autoFocus
                  className={inputCls}
                  style={{ fontSize: '16px', textAlign: 'center' }}
                />

                {error && (
                  <p className="text-[11px] text-red-400/70 text-center">{error}</p>
                )}

                <button type="submit" disabled={loading || !email} className={btnCls}>
                  {loading ? <Spinner /> : 'Continue'}
                </button>
              </form>
            </div>
          </Step>
        )}

        {/* ── Step 2: OTP ─────────────────────────────────────────────────── */}
        {step === 2 && (
          <Step key="otp">
            <div className="w-full max-w-[320px]">
              <p
                className="text-center mb-10"
                style={{
                  fontFamily:    'var(--f--mono)',
                  fontSize:      '10px',
                  letterSpacing: '0.38em',
                  textTransform: 'uppercase',
                  color:         'rgba(255,255,255,0.20)',
                }}
              >
                Enter code
              </p>

              <form onSubmit={handleOTP} className="space-y-5">
                <input
                  type="text"
                  inputMode="numeric"
                  value={otp}
                  onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  maxLength={6}
                  required
                  autoFocus
                  className={inputCls}
                  style={{
                    fontSize:      '26px',
                    letterSpacing: '0.45em',
                    fontFamily:    'var(--f--mono)',
                    textAlign:     'center',
                  }}
                />

                {error && (
                  <p className="text-[11px] text-red-400/70 text-center">{error}</p>
                )}

                <button type="submit" disabled={loading || otp.length !== 6} className={btnCls}>
                  {loading ? <Spinner /> : 'Continue'}
                </button>

                <button
                  type="button"
                  onClick={() => { setStep(1); setOtp(''); setError(null); }}
                  className="w-full pt-1 text-[10px] tracking-[0.22em] uppercase text-white/15 hover:text-white/35 transition-colors duration-200"
                >
                  ← back
                </button>
              </form>
            </div>
          </Step>
        )}

        {/* ── Step 3: Building ────────────────────────────────────────────── */}
        {step === 3 && (
          <Step key="building">
            <p
              style={{
                fontFamily:    'var(--f-sans)',
                fontSize:      '14px',
                letterSpacing: '0.03em',
                color:         'rgba(255,255,255,0.35)',
                transition:    'opacity 0.28s ease',
                opacity:       phraseVis ? 1 : 0,
                userSelect:    'none',
              }}
            >
              {BUILD_PHRASES[phraseIdx]}
            </p>

            <div className="mt-7 flex items-center gap-2">
              {[0, 1, 2].map(i => (
                <div
                  key={i}
                  style={{
                    width:        '3px',
                    height:       '3px',
                    borderRadius: '50%',
                    background:   'rgba(255,255,255,0.22)',
                    animation:    `flowDot 1.4s ease-in-out ${i * 0.22}s infinite`,
                  }}
                />
              ))}
            </div>
          </Step>
        )}
      </div>

      <style jsx>{`
        @keyframes flowDot {
          0%, 100% { opacity: 0.15; transform: scale(1);   }
          50%       { opacity: 0.9;  transform: scale(1.5); }
        }
      `}</style>
    </>
  );
}
