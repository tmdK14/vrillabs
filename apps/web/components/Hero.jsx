import Link from 'next/link';

export default function Hero() {
  return (
    <section
      className="relative w-full h-screen overflow-hidden bg-black"
      aria-label="VRIL Labs hero"
    >

      {/* ── Background video ───────────────────────────────────────────── */}
      <video
        className="absolute inset-0 w-full h-full object-cover"
        src="/bg.mp4"
        autoPlay
        muted
        loop
        playsInline
        aria-hidden="true"
        tabIndex={-1}
      />

      {/* ── Overlays ───────────────────────────────────────────────────── */}
      <div className="absolute inset-0 bg-black/50" aria-hidden="true" />
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(to right, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.35) 55%, rgba(0,0,0,0.10) 100%)' }}
        aria-hidden="true"
      />
      <div
        className="absolute bottom-0 inset-x-0 h-40"
        style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0) 100%)' }}
        aria-hidden="true"
      />

      {/* ── Content ────────────────────────────────────────────────────── */}
      <div className="relative z-10 flex flex-col justify-center h-full px-8 md:px-16 lg:px-24 max-w-5xl">

        {/* Eyebrow */}
        <p className="anim-fade-up-1 text-[13px] tracking-[0.35em] uppercase text-white/40 mb-6">
          Autonomous Research · Real-World Validation
        </p>

        {/* Headline — two display:block spans instead of <br> to avoid ghost line-height gap */}
        <h1
          className="anim-fade-up-2"
          style={{
            fontFamily:    'var(--f--sans)',
            fontSize:      '80px',
            fontWeight:    900,
            letterSpacing: '-0.04em',
            lineHeight:    0.95,
            color:         'var(--c--text)',
            marginBottom:  '20px',
          }}
        >
          <span style={{ display: 'block' }}>VRIL</span>
          <span style={{ display: 'block', color: 'rgba(255,255,255,0.75)' }}>LABS</span>
        </h1>

        {/* Subheadline */}
        <p className="anim-fade-up-3 text-[17px] text-white/60 mb-2 max-w-md tracking-[0.06em]">
          Autonomous research. Real-world validation.
        </p>

        {/* Descriptor */}
        <p className="anim-fade-up-3 text-[13px] tracking-[0.2em] uppercase text-white/30 mb-10">
          AI-powered scientific auditing and experimentation
        </p>

        {/* CTA */}
        <div className="anim-fade-up-4">
          <Link href="/upload" className="hero-cta-btn">
            Enter Lab
            <svg
              className="w-3.5 h-3.5 ml-3 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </Link>
        </div>
      </div>

      {/* Corner accent */}
      <div
        className="absolute bottom-8 right-8 md:right-12 text-[11px] tracking-[0.25em] uppercase text-white/15 select-none"
        aria-hidden="true"
      >
        VRIL LABS © {new Date().getFullYear()}
      </div>

    </section>
  );
}
