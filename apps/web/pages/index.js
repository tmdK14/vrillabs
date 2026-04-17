import Head from 'next/head';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Navbar from '../components/Navbar';
import Hero from '../components/Hero';

// ── Intersection-observer fade-in hook ───────────────────────────────────────
function useReveal(threshold = 0.15) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold }
    );
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, visible];
}

// ── Process step ─────────────────────────────────────────────────────────────
function Step({ number, title, body, delay = 0, visible }) {
  return (
    <div
      style={{
        transition: `opacity 0.75s ease ${delay}ms, transform 0.75s ease ${delay}ms`,
        opacity:    visible ? 1 : 0,
        transform:  visible ? 'translateY(0)' : 'translateY(28px)',
      }}
    >
      <p
        style={{
          fontFamily:    'var(--f--mono)',
          fontSize:      'clamp(48px, 6vw, 80px)',
          fontWeight:    700,
          letterSpacing: '-0.03em',
          color:         'rgba(255,255,255,0.06)',
          lineHeight:    1,
          marginBottom:  '20px',
        }}
      >
        {number}
      </p>
      <h3
        style={{
          fontFamily:    'var(--f-sans)',
          fontSize:      'clamp(20px, 2.2vw, 26px)',
          fontWeight:    700,
          letterSpacing: '-0.02em',
          color:         '#ffffff',
          marginBottom:  '12px',
        }}
      >
        {title}
      </h3>
      <p
        style={{
          fontFamily: 'var(--f-sans)',
          fontSize:   '14px',
          fontWeight: 300,
          color:      'rgba(255,255,255,0.35)',
          lineHeight: 1.65,
          maxWidth:   '260px',
        }}
      >
        {body}
      </p>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function LandingPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [processRef, processVisible] = useReveal(0.15);
  const [ctaRef, ctaVisible]         = useReveal(0.2);
  const [exiting, setExiting]        = useState(false);

  function handleEnter(e) {
    e.preventDefault();
    setExiting(true);
    setTimeout(() => router.push(session ? '/lab' : '/flow'), 460);
  }

  return (
    <>
      <Head>
        <title>VRIL Labs</title>
        <meta name="description" content="Autonomous health intelligence. Your protocol, built instantly." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:type"        content="website" />
        <meta property="og:url"         content="https://vrillabs.com" />
        <meta property="og:title"       content="VRIL Labs" />
        <meta property="og:description" content="Autonomous health intelligence. Your protocol, built instantly." />
        <meta property="og:image"       content="https://vrillabs.com/og.png" />
        <meta name="twitter:card"        content="summary_large_image" />
        <meta name="twitter:title"       content="VRIL Labs" />
        <meta name="twitter:description" content="Autonomous health intelligence. Your protocol, built instantly." />
        <meta name="twitter:image"       content="https://vrillabs.com/og.png" />
      </Head>

      <div
        className="bg-black overflow-x-hidden"
        style={{
          fontFamily:  'var(--f-sans)',
          transition:  'opacity 0.46s ease-in',
          opacity:     exiting ? 0 : 1,
        }}
      >
        <Navbar />
        <Hero />

        {/* ── Section 2: How it works ────────────────────────────────────── */}
        <section
          id="how-it-works"
          ref={processRef}
          className="relative bg-black"
          style={{ padding: 'clamp(80px, 10vw, 140px) clamp(24px, 8vw, 96px)' }}
        >
          {/* Section label */}
          <p
            style={{
              fontFamily:    'var(--f--mono)',
              fontSize:      '10px',
              letterSpacing: '0.38em',
              textTransform: 'uppercase',
              color:         'rgba(255,255,255,0.20)',
              marginBottom:  'clamp(48px, 6vw, 80px)',
              transition:    `opacity 0.6s ease, transform 0.6s ease`,
              opacity:       processVisible ? 1 : 0,
              transform:     processVisible ? 'translateY(0)' : 'translateY(16px)',
            }}
          >
            How it works
          </p>

          {/* Steps grid */}
          <div
            className="grid grid-cols-1 md:grid-cols-3"
            style={{ gap: 'clamp(48px, 6vw, 80px)' }}
          >
            <Step
              number="01"
              title="Submit your bloodwork"
              body="Upload your lab results. Any format, any provider — no preparation required."
              delay={0}
              visible={processVisible}
            />
            <Step
              number="02"
              title="Precision analysis"
              body="Every biomarker is decoded, cross-referenced, and structured into a personalized optimization framework."
              delay={120}
              visible={processVisible}
            />
            <Step
              number="03"
              title="Receive your protocol"
              body="A complete protocol — peptides, interventions, and a structured follow-up plan. Delivered instantly."
              delay={240}
              visible={processVisible}
            />
          </div>

          {/* Thin divider */}
          <div
            style={{
              marginTop:   'clamp(80px, 10vw, 120px)',
              height:      '1px',
              background:  'rgba(255,255,255,0.06)',
              transition:  'opacity 0.8s ease 0.4s',
              opacity:     processVisible ? 1 : 0,
            }}
          />
        </section>

        {/* ── Section 3: Final CTA ───────────────────────────────────────── */}
        <section
          ref={ctaRef}
          className="relative bg-black flex flex-col items-center justify-center text-center"
          style={{ padding: 'clamp(80px, 12vw, 160px) clamp(24px, 8vw, 96px)' }}
        >
          <p
            style={{
              fontFamily:    'var(--f--mono)',
              fontSize:      '10px',
              letterSpacing: '0.38em',
              textTransform: 'uppercase',
              color:         'rgba(255,255,255,0.18)',
              marginBottom:  '28px',
              transition:    'opacity 0.7s ease, transform 0.7s ease',
              opacity:       ctaVisible ? 1 : 0,
              transform:     ctaVisible ? 'translateY(0)' : 'translateY(16px)',
            }}
          >
            Ready?
          </p>

          <h2
            style={{
              fontFamily:    'var(--f-sans)',
              fontSize:      'clamp(36px, 5.5vw, 76px)',
              fontWeight:    700,
              letterSpacing: '-0.035em',
              lineHeight:    0.95,
              color:         '#ffffff',
              marginBottom:  '48px',
              transition:    'opacity 0.7s ease 0.1s, transform 0.7s ease 0.1s',
              opacity:       ctaVisible ? 1 : 0,
              transform:     ctaVisible ? 'translateY(0)' : 'translateY(20px)',
            }}
          >
            Your protocol<br />
            <span style={{ color: 'rgba(255,255,255,0.45)' }}>awaits.</span>
          </h2>

          <button
            onClick={handleEnter}
            className="hero-cta-btn"
            style={{
              transition: 'opacity 0.7s ease 0.2s, transform 0.7s ease 0.2s, border-color 0.3s, background 0.3s',
              opacity:    ctaVisible ? 1 : 0,
              transform:  ctaVisible ? 'translateY(0)' : 'translateY(20px)',
            }}
          >
            Enter <span style={{ marginLeft: 10 }}>→</span>
          </button>

          {/* Footer */}
          <p
            className="absolute bottom-8"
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
        </section>
      </div>
    </>
  );
}
