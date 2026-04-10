import { signIn } from 'next-auth/react';
import Head from 'next/head';
import Navbar from '../../components/Navbar';

export default function LabLogin() {
  return (
    <>
      <Head>
        <title>Enter the Lab — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div className="min-h-screen bg-black text-white" style={{ fontFamily: 'var(--f-sans)' }}>
        <Navbar />

        <main className="flex flex-col items-center justify-center min-h-screen px-8 text-center">
          <div className="anim-fade-up-1 mb-10">
            <p className="text-[11px] tracking-[0.35em] uppercase text-white/30 mb-4">
              Restricted Access
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-white mb-4">
              Enter the Lab
            </h1>
            <p className="text-[14px] text-white/40 max-w-sm leading-relaxed">
              Connect your Discord account to access bloodwork analysis,
              personalized peptide stacks, and biomarker testing.
            </p>
          </div>

          <div className="anim-fade-up-2">
            <button
              onClick={() => signIn('discord', { callbackUrl: '/lab' })}
              className="inline-flex items-center gap-3
                         text-[13px] tracking-[0.22em] uppercase text-white
                         border border-white/35 px-8 py-3.5
                         transition-all duration-300
                         hover:border-white hover:bg-white/[0.06]"
            >
              {/* Discord icon */}
              <svg className="w-4 h-4" viewBox="0 0 71 55" fill="currentColor" aria-hidden="true">
                <path d="M60.105 4.898A58.549 58.549 0 0 0 45.803.584a.225.225 0 0 0-.238.113c-.619 1.1-1.304 2.535-1.784 3.662a54.084 54.084 0 0 0-16.238 0 37.139 37.139 0 0 0-1.813-3.662.234.234 0 0 0-.238-.113 58.384 58.384 0 0 0-14.302 4.314.212.212 0 0 0-.097.084C1.577 19.461-.941 33.602.292 47.558a.248.248 0 0 0 .095.169 58.799 58.799 0 0 0 17.718 8.957.237.237 0 0 0 .257-.084 42.065 42.065 0 0 0 3.622-5.892.231.231 0 0 0-.126-.322 38.718 38.718 0 0 1-5.532-2.637.234.234 0 0 1-.023-.388c.372-.279.744-.57 1.1-.862a.225.225 0 0 1 .235-.032c11.602 5.298 24.168 5.298 35.63 0a.224.224 0 0 1 .237.029c.356.295.728.586 1.103.865a.234.234 0 0 1-.02.388 36.365 36.365 0 0 1-5.535 2.634.232.232 0 0 0-.123.325 47.23 47.23 0 0 0 3.619 5.89.233.233 0 0 0 .257.085 58.638 58.638 0 0 0 17.731-8.957.237.237 0 0 0 .094-.167c1.48-15.316-2.48-28.618-10.498-40.426a.186.186 0 0 0-.094-.084zM23.725 39.228c-3.497 0-6.38-3.211-6.38-7.156 0-3.944 2.826-7.156 6.38-7.156 3.582 0 6.436 3.24 6.38 7.156 0 3.945-2.826 7.156-6.38 7.156zm23.591 0c-3.497 0-6.38-3.211-6.38-7.156 0-3.944 2.826-7.156 6.38-7.156 3.582 0 6.436 3.24 6.38 7.156 0 3.945-2.797 7.156-6.38 7.156z"/>
              </svg>
              Continue with Discord
            </button>
          </div>

          <p className="anim-fade-up-3 mt-8 text-[11px] text-white/20 tracking-wide">
            Only your Discord ID is stored. No passwords, no email.
          </p>
        </main>
      </div>
    </>
  );
}
