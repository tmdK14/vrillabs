import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Navbar from '../../components/Navbar';

export default function LabLogin() {
  const router = useRouter();
  // Respect the callbackUrl the middleware set when redirecting here.
  // Falls back to /lab so users always end up somewhere useful.
  const callbackUrl = (typeof router.query.callbackUrl === 'string' && router.query.callbackUrl) || '/lab';

  const [tab, setTab]         = useState('discord'); // 'discord' | 'email'
  const [email, setEmail]     = useState('');
  const [otp, setOtp]         = useState('');
  const [step, setStep]       = useState('email');   // 'email' | 'otp'
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);
  const [sent, setSent]       = useState(false);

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
      setSent(true);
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

  const tabCls = (active) =>
    `flex-1 pb-3 text-[11px] tracking-[0.22em] uppercase transition-all duration-200 ${
      active
        ? 'text-white border-b border-white'
        : 'text-white/30 border-b border-white/10 hover:text-white/55'
    }`;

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

            {/* Header */}
            <div className="anim-fade-up-1 text-center mb-10">
              <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-4">
                Restricted Access
              </p>
              <h1 className="text-4xl font-bold tracking-tight text-white mb-4">
                Enter the Lab
              </h1>
              <p className="text-[14px] text-white/40 leading-relaxed">
                Sign in to access bloodwork analysis and your personalized peptide stack.
              </p>
            </div>

            {/* Tab switcher */}
            <div className="anim-fade-up-2 flex mb-8">
              <button className={tabCls(tab === 'discord')} onClick={() => { setTab('discord'); setError(null); }}>
                Discord
              </button>
              <button className={tabCls(tab === 'email')} onClick={() => { setTab('email'); setError(null); }}>
                Email
              </button>
            </div>

            {/* Discord tab */}
            {tab === 'discord' && (
              <div className="anim-fade-up-2 flex flex-col items-center gap-6">
                <button
                  onClick={() => signIn('discord', { callbackUrl })}
                  className="w-full inline-flex items-center justify-center gap-3
                             text-[13px] tracking-[0.22em] uppercase text-white
                             border border-white/35 px-8 py-3.5
                             transition-all duration-300
                             hover:border-white hover:bg-white/[0.06]"
                >
                  <svg className="w-4 h-4" viewBox="0 0 71 55" fill="currentColor" aria-hidden="true">
                    <path d="M60.105 4.898A58.549 58.549 0 0 0 45.803.584a.225.225 0 0 0-.238.113c-.619 1.1-1.304 2.535-1.784 3.662a54.084 54.084 0 0 0-16.238 0 37.139 37.139 0 0 0-1.813-3.662.234.234 0 0 0-.238-.113 58.384 58.384 0 0 0-14.302 4.314.212.212 0 0 0-.097.084C1.577 19.461-.941 33.602.292 47.558a.248.248 0 0 0 .095.169 58.799 58.799 0 0 0 17.718 8.957.237.237 0 0 0 .257-.084 42.065 42.065 0 0 0 3.622-5.892.231.231 0 0 0-.126-.322 38.718 38.718 0 0 1-5.532-2.637.234.234 0 0 1-.023-.388c.372-.279.744-.57 1.1-.862a.225.225 0 0 1 .235-.032c11.602 5.298 24.168 5.298 35.63 0a.224.224 0 0 1 .237.029c.356.295.728.586 1.103.865a.234.234 0 0 1-.02.388 36.365 36.365 0 0 1-5.535 2.634.232.232 0 0 0-.123.325 47.23 47.23 0 0 0 3.619 5.89.233.233 0 0 0 .257.085 58.638 58.638 0 0 0 17.731-8.957.237.237 0 0 0 .094-.167c1.48-15.316-2.48-28.618-10.498-40.426a.186.186 0 0 0-.094-.084zM23.725 39.228c-3.497 0-6.38-3.211-6.38-7.156 0-3.944 2.826-7.156 6.38-7.156 3.582 0 6.436 3.24 6.38 7.156 0 3.945-2.826 7.156-6.38 7.156zm23.591 0c-3.497 0-6.38-3.211-6.38-7.156 0-3.944 2.826-7.156 6.38-7.156 3.582 0 6.436 3.24 6.38 7.156 0 3.945-2.797 7.156-6.38 7.156z"/>
                  </svg>
                  Continue with Discord
                </button>
                <p className="text-[11px] text-white/20 tracking-wide text-center">
                  Only your Discord ID is stored. No passwords.
                </p>
              </div>
            )}

            {/* Email tab */}
            {tab === 'email' && (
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
                      onClick={() => { setStep('email'); setOtp(''); setError(null); setSent(false); }}
                      className="w-full text-[11px] tracking-[0.18em] uppercase text-white/25 hover:text-white/50 transition-colors duration-200 pt-1"
                    >
                      ← Use a different email
                    </button>
                  </form>
                )}
              </div>
            )}

          </div>
        </main>
      </div>
    </>
  );
}
