import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';

export default function Hero() {
  const router = useRouter();
  const { data: session } = useSession();
  const [exiting, setExiting] = useState(false);
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    // Tiny delay so fade-in feels intentional, not instant
    const t = setTimeout(() => setVisible(true), 80);
    return () => clearTimeout(t);
  }, []);

  function handleEnter(e) {
    e.preventDefault();
    setExiting(true);
    setTimeout(() => router.push(session ? '/lab' : '/flow'), 460);
  }

  return (
    <section
      className="relative w-full h-screen overflow-hidden bg-black flex items-center"
      style={{ transition: 'opacity 0.46s ease-in', opacity: exiting ? 0 : 1 }}
      aria-label="VRIL Labs hero"
      ref={ref}
    >

      {/* ── Background video ───────────────────────────────────────────── */}
      <video
        className="absolute inset-0 w-full h-full object-cover"
        src="/bg.mp4"
        autoPlay muted loop playsInline
        aria-hidden="true" tabIndex={-1}
      />

      {/* ── Overlays ───────────────────────────────────────────────────── */}
      <div className="absolute inset-0 bg-black/70" aria-hidden="true" />
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 55%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.55) 100%)' }}
        aria-hidden="true"
      />
      <div
        className="absolute bottom-0 inset-x-0 h-48"
        style={{ background: 'linear-gradient(to top, #000 0%, rgba(0,0,0,0) 100%)' }}
        aria-hidden="true"
      />

      {/* ── Scan glow ──────────────────────────────────────────────────── */}
      <div className="hero-scan-glow" aria-hidden="true" />
      <div className="hero-scan-line"  aria-hidden="true" />

      {/* ── Content — centered like Superpower ────────────────────────── */}
      <div
        className="relative z-10 flex flex-col items-start text-left px-8 md:px-16 lg:px-24 max-w-5xl w-full"
        style={{
          transition: 'opacity 0.9s ease, transform 0.9s ease',
          opacity:    visible ? 1 : 0,
          transform:  visible ? 'translateY(0)' : 'translateY(18px)',
        }}
      >
        {/* Eyebrow */}
        <p
          className="mb-7"
          style={{
            fontFamily:    'var(--f--mono)',
            fontSize:      '10px',
            letterSpacing: '0.38em',
            textTransform: 'uppercase',
            color:         'rgba(255,255,255,0.28)',
          }}
        >
          Autonomous Health Intelligence
        </p>

        {/* Headline */}
        <h1
          className="mb-6"
          style={{
            fontFamily:    'var(--f-sans)',
            fontSize:      'clamp(28px, 4.2vw, 62px)',
            fontWeight:    700,
            letterSpacing: '-0.035em',
            lineHeight:    0.95,
            color:         '#ffffff',
          }}
        >
          Who needs a doctor
          <br />
          <span style={{ color: 'rgba(255,255,255,0.55)' }}>when you've got a whole lab?</span>
        </h1>

        {/* Subtext */}
        <p
          className="mb-11"
          style={{
            fontFamily: 'var(--f-sans)',
            fontSize:   'clamp(15px, 1.4vw, 18px)',
            fontWeight: 300,
            color:      'rgba(255,255,255,0.38)',
            lineHeight: 1.55,
          }}
        >
          Your protocol, built instantly.
        </p>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <button
            onClick={handleEnter}
            className="hero-cta-btn"
            aria-label="Enter VRIL Labs"
          >
            Enter <span style={{ marginLeft: 10 }}>→</span>
          </button>

          <a
            href="#how-it-works"
            className="text-[12px] tracking-[0.22em] uppercase text-white/35 hover:text-white/70 transition-colors duration-200 no-underline"
            style={{ fontFamily: 'var(--f-sans)' }}
          >
            See how it works
          </a>
        </div>

        {/* Claims strip */}
        <div
          className="mt-14 flex flex-wrap items-center justify-center gap-x-10 gap-y-3"
          style={{
            fontFamily:    'var(--f--mono)',
            fontSize:      '10px',
            letterSpacing: '0.28em',
            textTransform: 'uppercase',
            color:         'rgba(255,255,255,0.18)',
          }}
        >
          <span>Full system build</span>
          <span style={{ opacity: 0.3 }}>·</span>
          <span>Ongoing updates</span>
          <span style={{ opacity: 0.3 }}>·</span>
          <span>Private + secure</span>
        </div>
      </div>

    </section>
  );
}
