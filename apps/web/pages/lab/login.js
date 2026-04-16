import { useState } from 'react';
import { signIn, useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Navbar from '../../components/Navbar';

export default function LabLogin() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const callbackUrl = (typeof router.query.callbackUrl === 'string' && router.query.callbackUrl) || '/lab';

  if (status === 'loading') return null;
  if (session) {
    router.replace(callbackUrl);
    return null;
  }

  const [email, setEmail]     = useState('');
  const [otp, setOtp]         = useState('');
  const [step, setStep]       = useState('email'); // 'email' | 'otp'
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);

  async function handleSendOTP(e) {
    e.preventDefault();
    setError(null);
    if (!email) return;
    setLoading(true);
    try {
      const res  = await fetch('/api/auth/send-otp', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send code.');
      setStep('otp');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOTP(e) {
    e.preventDefault();
    setError(null);
    if (!otp) return;
    setLoading(true);
    try {
      const result = await signIn('email-otp', {
        email,
        otp,
        redirect:    false,
        callbackUrl,
      });
      if (result?.error) throw new Error('Invalid or expired code.');
      if (result?.url)   window.location.href = result.url;
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <>
      <Head>
        <title>Enter the Lab — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        <main className="flex flex-col items-center justify-center min-h-screen px-8">
          <div className="w-full max-w-sm">

            <div className="anim-fade-up-1 text-center mb-10">
              <h1
                style={{
                  fontFamily:    'var(--f-sans)',
                  fontSize:      'clamp(32px, 5vw, 48px)',
                  fontWeight:    900,
                  letterSpacing: '-0.035em',
                  color:         '#ffffff',
                }}
              >
                Enter the Lab
              </h1>
            </div>

            <div className="anim-fade-up-2">
              {step === 'email' ? (
                <form onSubmit={handleSendOTP} className="space-y-4">
                  <div>
                    <label className="block text-[11px] tracking-[0.22em] uppercase text-white/40 mb-2">
                      Email address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                      autoFocus
                      className="w-full bg-white/[0.03] border border-white/15 px-4 py-3
                                 text-[14px] text-white placeholder-white/20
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
                    disabled={loading || !email}
                    className="w-full inline-flex items-center justify-center gap-2
                               text-[13px] tracking-[0.22em] uppercase text-white
                               border border-white/35 px-8 py-3.5
                               transition-all duration-300
                               hover:border-white hover:bg-white/[0.06]
                               disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <span className="w-3.5 h-3.5 border border-white/30 border-t-white/80 rounded-full animate-spin" />
                    ) : 'Send Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOTP} className="space-y-4">
                  <div>
                    <label className="block text-[11px] tracking-[0.22em] uppercase text-white/40 mb-2">
                      6-digit code
                    </label>
                    <p className="text-[12px] text-white/30 mb-3">
                      Sent to <span className="text-white/55">{email}</span>
                    </p>
                    <input
                      type="text"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      maxLength={6}
                      required
                      autoFocus
                      className="w-full bg-white/[0.03] border border-white/15 px-4 py-3
                                 text-[20px] text-white placeholder-white/15 tracking-[0.4em] font-mono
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
                    disabled={loading || otp.length !== 6}
                    className="w-full inline-flex items-center justify-center gap-2
                               text-[13px] tracking-[0.22em] uppercase text-white
                               border border-white/35 px-8 py-3.5
                               transition-all duration-300
                               hover:border-white hover:bg-white/[0.06]
                               disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <span className="w-3.5 h-3.5 border border-white/30 border-t-white/80 rounded-full animate-spin" />
                    ) : 'Verify & Enter Lab'}
                  </button>

                  <button
                    type="button"
                    onClick={() => { setStep('email'); setOtp(''); setError(null); }}
                    className="w-full text-[11px] tracking-[0.18em] uppercase text-white/25 hover:text-white/50 transition-colors duration-200 pt-1"
                  >
                    ← Use a different email
                  </button>
                </form>
              )}
            </div>

          </div>
        </main>
      </div>
    </>
  );
}
