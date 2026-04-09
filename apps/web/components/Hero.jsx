import Link from 'next/link';

/**
 * Hero — fullscreen video background with animated content overlay.
 *
 * VIDEO SETUP:
 *   Place your background video at:  public/video/bg.mp4
 *   Recommended: H.264, 1920×1080, ≤ 10 MB, no audio track.
 */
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

      {/* ── Layered overlays for depth & readability ───────────────────── */}
      {/* Main dark veil */}
      <div className="absolute inset-0 bg-black/50" aria-hidden="true" />
      {/* Left-side gradient (pulls focus toward content) */}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(to right, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.35) 55%, rgba(0,0,0,0.10) 100%)' }}
        aria-hidden="true"
      />
      {/* Bottom vignette */}
      <div
        className="absolute bottom-0 inset-x-0 h-40"
        style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0) 100%)' }}
        aria-hidden="true"
      />

      {/* ── Content ────────────────────────────────────────────────────── */}
      <div className="relative z-10 flex flex-col justify-center h-full px-8 md:px-16 lg:px-24 max-w-5xl">

        {/* Eyebrow label */}
        <p className="anim-fade-up-1 font-mono text-[9.5px] font-bold tracking-[0.35em] uppercase text-white/40 mb-7">
          Autonomous Research · Real-World Validation
        </p>

        {/* Primary headline */}
        <h1 className="anim-fade-up-2"
            style={{
              fontFamily:    'var(--f--sans)',
              fontSize:      '80px',
              fontWeight:    900,
              letterSpacing: '-0.04em',
              lineHeight:    0.95,
              color:         'var(--c--text)',
              marginBottom:  '20px',
            }}>
          VRIL<br />
          <span className="text-white/80">Labs</span>
        </h1>

        {/* Subheadline */}
        <p className="anim-fade-up-3 text-base md:text-lg text-white/60 mb-3 max-w-md leading-relaxed font-light tracking-wide">
          Autonomous research. Real-world validation.
        </p>

        {/* Descriptor line */}
        <p className="anim-fade-up-3 font-mono text-[11px] tracking-[0.18em] uppercase text-white/30 mb-12">
          AI-powered scientific auditing and experimentation
        </p>

        {/* CTA button */}
        <div className="anim-fade-up-4">
          <Link
            href="/upload"
            className="hero-cta-btn"
          >
            Enter Lab
            <svg
              className="w-3.5 h-3.5 ml-3 flex-shrink-0 transition-transform duration-300 group-hover:translate-x-1"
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

      {/* ── Subtle corner accent ───────────────────────────────────────── */}
      <div
        className="absolute bottom-8 right-8 md:right-12 font-mono text-[8px] tracking-[0.25em] uppercase text-white/15 select-none"
        aria-hidden="true"
      >
        VRIL LABS © {new Date().getFullYear()}
      </div>

    </section>
  );
}
