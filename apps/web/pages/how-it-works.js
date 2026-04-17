import Head from 'next/head';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Navbar from '../components/Navbar';

// ── Scroll-reveal hook ────────────────────────────────────────────────────────
function useReveal(threshold = 0.12) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold }
    );
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, visible];
}

// ── Step ─────────────────────────────────────────────────────────────────────
function Step({ number, timing, title, body, bullets, delay = 0, visible, last = false }) {
  return (
    <div style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      transition: `opacity 0.75s ease ${delay}ms, transform 0.75s ease ${delay}ms`,
      opacity: visible ? 1 : 0,
      transform: visible ? 'translateY(0)' : 'translateY(32px)',
      position: 'relative',
    }}>
      {/* Connector line (hidden on last) */}
      {!last && (
        <div style={{
          position: 'absolute',
          top: '28px',
          left: 'calc(50% + 28px)',
          right: '-50%',
          height: '1px',
          background: 'rgba(255,255,255,0.08)',
          display: 'none', // hidden on mobile, shown via class below
        }} className="step-connector" />
      )}

      {/* Timing label */}
      <p style={{
        fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.32em',
        textTransform: 'uppercase', color: 'rgba(255,255,255,0.35)',
        marginBottom: '20px',
      }}>
        {timing}
      </p>

      {/* Ghost numeral */}
      <p style={{
        fontFamily: 'var(--f--mono)',
        fontSize: 'clamp(52px, 7vw, 88px)',
        fontWeight: 700,
        letterSpacing: '-0.03em',
        color: 'rgba(255,255,255,0.05)',
        lineHeight: 1,
        marginBottom: '16px',
        userSelect: 'none',
      }}>
        {number}
      </p>

      {/* Title */}
      <h3 style={{
        fontFamily: 'var(--f-sans)',
        fontSize: 'clamp(20px, 2.2vw, 26px)',
        fontWeight: 700,
        letterSpacing: '-0.02em',
        color: '#ffffff',
        marginBottom: '12px',
      }}>
        {title}
      </h3>

      {/* Body */}
      <p style={{
        fontFamily: 'var(--f-sans)',
        fontSize: '14px',
        fontWeight: 300,
        color: 'rgba(255,255,255,0.55)',
        lineHeight: 1.65,
        marginBottom: '24px',
        maxWidth: '280px',
      }}>
        {body}
      </p>

      {/* Bullets */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: 'auto' }}>
        {bullets.map((b, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{
              width: '4px', height: '4px', borderRadius: '50%', flexShrink: 0,
              background: 'rgba(255,255,255,0.30)',
            }} />
            <p style={{
              fontFamily: 'var(--f--mono)', fontSize: '11px', letterSpacing: '0.14em',
              textTransform: 'uppercase', color: 'rgba(255,255,255,0.48)',
            }}>
              {b}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Stat ─────────────────────────────────────────────────────────────────────
function Stat({ value, label, delay = 0, visible }) {
  return (
    <div style={{
      textAlign: 'center',
      transition: `opacity 0.7s ease ${delay}ms, transform 0.7s ease ${delay}ms`,
      opacity: visible ? 1 : 0,
      transform: visible ? 'translateY(0)' : 'translateY(24px)',
    }}>
      <p style={{
        fontFamily: 'var(--f-sans)',
        fontSize: 'clamp(48px, 7vw, 88px)',
        fontWeight: 700,
        letterSpacing: '-0.04em',
        color: '#ffffff',
        lineHeight: 1,
        marginBottom: '12px',
      }}>
        {value}
      </p>
      <p style={{
        fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.28em',
        textTransform: 'uppercase', color: 'rgba(255,255,255,0.40)',
        maxWidth: '160px', margin: '0 auto', lineHeight: 1.55,
      }}>
        {label}
      </p>
    </div>
  );
}

// ── Comparison row ────────────────────────────────────────────────────────────
function CompRow({ label, standard, vril, delay = 0, visible }) {
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      borderBottom: '1px solid rgba(255,255,255,0.06)',
      transition: `opacity 0.5s ease ${delay}ms`,
      opacity: visible ? 1 : 0,
    }}>
      <div style={{ padding: '14px 0', fontSize: '13px', color: 'rgba(255,255,255,0.62)', lineHeight: 1.4 }}>
        {label}
      </div>
      <div style={{ padding: '14px 24px', textAlign: 'center' }}>
        {standard ? (
          <span style={{ fontSize: '16px', color: 'rgba(255,255,255,0.25)' }}>✓</span>
        ) : (
          <span style={{ fontSize: '14px', color: 'rgba(255,255,255,0.15)' }}>—</span>
        )}
      </div>
      <div style={{ padding: '14px 24px', textAlign: 'center' }}>
        <span style={{ fontSize: '16px', color: '#4ade80' }}>✓</span>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function HowItWorks() {
  const router = useRouter();
  const { data: session } = useSession();
  const [exiting, setExiting] = useState(false);

  const [stepsRef, stepsVisible]   = useReveal(0.10);
  const [statsRef, statsVisible]   = useReveal(0.15);
  const [compRef, compVisible]     = useReveal(0.10);
  const [ctaRef, ctaVisible]       = useReveal(0.20);

  function handleEnter(e) {
    e.preventDefault();
    setExiting(true);
    setTimeout(() => router.push(session ? '/lab' : '/flow'), 460);
  }

  return (
    <>
      <Head>
        <title>How It Works — VRIL Labs</title>
        <meta name="description" content="From bloodwork to protocol. Upload your results, get 32+ biomarkers analyzed, and receive a complete personalized protocol instantly." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div
        className="bg-black text-white overflow-x-hidden"
        style={{
          fontFamily: 'var(--f-sans)',
          transition: 'opacity 0.46s ease-in',
          opacity: exiting ? 0 : 1,
        }}
      >
        <Navbar />

        {/* ── Hero ──────────────────────────────────────────────────────────── */}
        <section style={{ padding: 'clamp(140px, 18vw, 200px) clamp(24px, 8vw, 96px) clamp(80px, 10vw, 120px)' }}>
          <div style={{
            transition: 'opacity 0.9s ease 0.1s, transform 0.9s ease 0.1s',
            animation: 'pageFadeIn 0.9s cubic-bezier(0.22,1,0.36,1) both',
          }}>
            <p style={{
              fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.38em',
              textTransform: 'uppercase', color: 'rgba(255,255,255,0.30)',
              marginBottom: '28px',
            }}>
              How It Works
            </p>
            <h1 style={{
              fontFamily: 'var(--f-sans)',
              fontSize: 'clamp(42px, 7vw, 100px)',
              fontWeight: 700,
              letterSpacing: '-0.04em',
              lineHeight: 0.92,
              color: '#ffffff',
              marginBottom: '28px',
              maxWidth: '800px',
            }}>
              From bloodwork<br />
              <span style={{ color: 'rgba(255,255,255,0.45)' }}>to protocol.</span>
            </h1>
            <p style={{
              fontFamily: 'var(--f-sans)',
              fontSize: 'clamp(15px, 1.5vw, 18px)',
              fontWeight: 300,
              color: 'rgba(255,255,255,0.45)',
              lineHeight: 1.6,
              maxWidth: '420px',
            }}>
              Upload your results. 32+ biomarkers decoded. A complete, personalized protocol delivered instantly.
            </p>
          </div>
        </section>

        {/* ── Three steps ───────────────────────────────────────────────────── */}
        <section
          ref={stepsRef}
          style={{ padding: '0 clamp(24px, 8vw, 96px) clamp(100px, 12vw, 160px)', position: 'relative' }}
        >
          {/* Top divider */}
          <div style={{
            height: '1px', background: 'rgba(255,255,255,0.08)',
            marginBottom: 'clamp(60px, 8vw, 100px)',
            transition: 'opacity 0.8s ease',
            opacity: stepsVisible ? 1 : 0,
          }} />

          {/* Steps grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 'clamp(40px, 6vw, 80px)',
          }} className="steps-grid">
            <Step
              number="01"
              timing="Instantly"
              title="Upload your bloodwork"
              body="Drop in your lab report as a PDF. Any provider, any lab — no preparation, no re-testing required."
              bullets={['Any lab provider accepted', 'PDF format', 'No re-testing needed']}
              delay={0}
              visible={stepsVisible}
            />
            <Step
              number="02"
              timing="Under 60 seconds"
              title="Receive your analysis"
              body="Every biomarker is decoded, cross-referenced, and scored across 8 health categories. Your biological age, estimated."
              bullets={['32+ biomarkers decoded', '8 health categories scored', 'Biological age estimate']}
              delay={140}
              visible={stepsVisible}
            />
            <Step
              number="03"
              timing="Ongoing"
              title="Execute your protocol"
              body="A complete peptide stack, lifestyle interventions, and 4 automated follow-up protocols delivered over 12 months."
              bullets={['Personalized peptide stack', '4 follow-ups over 12 months', 'Structured action plan']}
              delay={280}
              visible={stepsVisible}
              last
            />
          </div>
        </section>

        {/* ── Sample spec ───────────────────────────────────────────────────── */}
        <section style={{
          padding: '0 clamp(24px, 8vw, 96px)',
          paddingBottom: 'clamp(80px, 10vw, 130px)',
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '24px',
            padding: 'clamp(24px, 4vw, 40px)',
            border: '1px solid rgba(255,255,255,0.10)',
            background: 'rgba(255,255,255,0.02)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
              {/* PDF icon */}
              <div style={{
                width: '44px', height: '44px', flexShrink: 0,
                border: '1px solid rgba(255,255,255,0.12)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <svg width="18" height="18" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                </svg>
              </div>
              <div>
                <p style={{ fontFamily: 'var(--f-sans)', fontSize: '14px', fontWeight: 600, color: 'rgba(255,255,255,0.88)', marginBottom: '4px' }}>
                  Sample Bloodwork Specification
                </p>
                <p style={{ fontFamily: 'var(--f-sans)', fontSize: '12px', color: 'rgba(255,255,255,0.45)', lineHeight: 1.5 }}>
                  The exact panels to request from your doctor or lab — optimized for VRIL analysis.
                </p>
              </div>
            </div>

            <a
              href="/sample-bloodwork-spec.pdf"
              download
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '10px', flexShrink: 0,
                fontFamily: 'var(--f--mono)', fontSize: '11px', letterSpacing: '0.22em', textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.70)', border: '1px solid rgba(255,255,255,0.22)',
                padding: '12px 22px', textDecoration: 'none', transition: 'all 0.2s',
                background: 'transparent',
              }}
            >
              Download PDF
              <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </a>
          </div>
        </section>

        {/* ── Stats ─────────────────────────────────────────────────────────── */}
        <section
          ref={statsRef}
          style={{
            padding: 'clamp(80px, 10vw, 130px) clamp(24px, 8vw, 96px)',
            background: 'rgba(255,255,255,0.02)',
            borderTop: '1px solid rgba(255,255,255,0.06)',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 'clamp(40px, 6vw, 80px)',
            maxWidth: '860px',
            margin: '0 auto',
          }} className="stats-grid">
            <Stat value="32+" label="Biomarkers decoded per scan" delay={0}   visible={statsVisible} />
            <Stat value="8"   label="Health categories scored"    delay={120}  visible={statsVisible} />
            <Stat value="4x"  label="Follow-up protocols included" delay={240} visible={statsVisible} />
          </div>
        </section>

        {/* ── Comparison ────────────────────────────────────────────────────── */}
        <section
          ref={compRef}
          style={{ padding: 'clamp(80px, 10vw, 140px) clamp(24px, 8vw, 96px)' }}
        >
          {/* Label */}
          <p style={{
            fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.38em',
            textTransform: 'uppercase', color: 'rgba(255,255,255,0.30)',
            marginBottom: 'clamp(40px, 5vw, 64px)',
            transition: 'opacity 0.6s ease',
            opacity: compVisible ? 1 : 0,
          }}>
            The difference
          </p>

          <div style={{ maxWidth: '720px' }}>
            {/* Column headers */}
            <div style={{
              display: 'grid', gridTemplateColumns: '1fr 1fr 1fr',
              marginBottom: '8px',
              transition: 'opacity 0.6s ease 0.1s',
              opacity: compVisible ? 1 : 0,
            }}>
              <div />
              <div style={{ padding: '0 24px', textAlign: 'center' }}>
                <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.22em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.28)' }}>
                  Standard<br />Bloodwork
                </p>
              </div>
              <div style={{ padding: '0 24px', textAlign: 'center' }}>
                <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.22em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.75)' }}>
                  VRIL<br />Protocol
                </p>
              </div>
            </div>

            {/* Top border */}
            <div style={{ height: '1px', background: 'rgba(255,255,255,0.10)', marginBottom: '0', transition: 'opacity 0.5s ease 0.15s', opacity: compVisible ? 1 : 0 }} />

            {[
              { label: 'Biomarker values',               standard: true,  delay: 150 },
              { label: 'Normal / abnormal flags',        standard: true,  delay: 180 },
              { label: 'Plain-language explanations',    standard: false, delay: 210 },
              { label: 'Health score by category',       standard: false, delay: 240 },
              { label: 'Biological age estimate',        standard: false, delay: 270 },
              { label: 'Root cause analysis',            standard: false, delay: 300 },
              { label: 'Personalized peptide stack',     standard: false, delay: 330 },
              { label: 'Structured action protocol',     standard: false, delay: 360 },
              { label: 'Automated follow-up protocol',   standard: false, delay: 390 },
            ].map((row, i) => (
              <CompRow
                key={i}
                label={row.label}
                standard={row.standard}
                vril={true}
                delay={row.delay}
                visible={compVisible}
              />
            ))}
          </div>
        </section>

        {/* ── What gets analyzed ────────────────────────────────────────────── */}
        <section style={{
          padding: 'clamp(80px, 10vw, 130px) clamp(24px, 8vw, 96px)',
          borderTop: '1px solid rgba(255,255,255,0.06)',
          background: 'rgba(255,255,255,0.015)',
        }}>
          <p style={{
            fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.38em',
            textTransform: 'uppercase', color: 'rgba(255,255,255,0.30)',
            marginBottom: 'clamp(40px, 5vw, 64px)',
          }}>
            What we analyze
          </p>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
            gap: '1px',
            background: 'rgba(255,255,255,0.06)',
            maxWidth: '860px',
          }}>
            {[
              { cat: 'Hormones',      markers: 'Testosterone · DHEA · Cortisol · Thyroid' },
              { cat: 'Lipids',        markers: 'LDL · HDL · Triglycerides · ApoB' },
              { cat: 'CBC',           markers: 'RBC · WBC · Hemoglobin · Platelets' },
              { cat: 'Metabolic',     markers: 'Glucose · HbA1c · Insulin · eGFR' },
              { cat: 'Inflammation',  markers: 'CRP · IL-6 · Homocysteine · ESR' },
              { cat: 'Liver',         markers: 'ALT · AST · GGT · Bilirubin' },
              { cat: 'Kidney',        markers: 'Creatinine · BUN · Uric acid' },
              { cat: '+ More',        markers: 'Vitamins · Minerals · Electrolytes' },
            ].map(({ cat, markers }) => (
              <div key={cat} style={{
                background: '#000',
                padding: '20px',
              }}>
                <p style={{ fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.22em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.55)', marginBottom: '8px' }}>
                  {cat}
                </p>
                <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.32)', lineHeight: 1.6 }}>
                  {markers}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Final CTA ─────────────────────────────────────────────────────── */}
        <section
          ref={ctaRef}
          style={{
            padding: 'clamp(100px, 14vw, 180px) clamp(24px, 8vw, 96px)',
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', textAlign: 'center',
            borderTop: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <p style={{
            fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.38em',
            textTransform: 'uppercase', color: 'rgba(255,255,255,0.25)',
            marginBottom: '28px',
            transition: 'opacity 0.7s ease',
            opacity: ctaVisible ? 1 : 0,
          }}>
            Begin
          </p>

          <h2 style={{
            fontFamily: 'var(--f-sans)',
            fontSize: 'clamp(36px, 5.5vw, 76px)',
            fontWeight: 700,
            letterSpacing: '-0.035em',
            lineHeight: 0.95,
            color: '#ffffff',
            marginBottom: '48px',
            transition: 'opacity 0.7s ease 0.1s, transform 0.7s ease 0.1s',
            opacity: ctaVisible ? 1 : 0,
            transform: ctaVisible ? 'translateY(0)' : 'translateY(20px)',
          }}>
            Your protocol<br />
            <span style={{ color: 'rgba(255,255,255,0.45)' }}>awaits.</span>
          </h2>

          <button
            onClick={handleEnter}
            className="hero-cta-btn"
            style={{
              transition: 'opacity 0.7s ease 0.2s, transform 0.7s ease 0.2s, border-color 0.3s, background 0.3s',
              opacity: ctaVisible ? 1 : 0,
              transform: ctaVisible ? 'translateY(0)' : 'translateY(20px)',
            }}
          >
            Upload Bloodwork <span style={{ marginLeft: 10 }}>→</span>
          </button>

          <p style={{
            marginTop: '20px',
            fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.22em',
            textTransform: 'uppercase', color: 'rgba(255,255,255,0.22)',
            transition: 'opacity 0.7s ease 0.3s',
            opacity: ctaVisible ? 1 : 0,
          }}>
            Results in under 60 seconds
          </p>

          {/* Footer */}
          <p style={{
            position: 'absolute', bottom: '32px',
            fontFamily: 'var(--f--mono)', fontSize: '10px', letterSpacing: '0.22em',
            textTransform: 'uppercase', color: 'rgba(255,255,255,0.10)', userSelect: 'none',
          }}>
            VRIL LABS © {new Date().getFullYear()}
          </p>
        </section>
      </div>

      <style>{`
        @media (max-width: 768px) {
          .steps-grid { grid-template-columns: 1fr !important; }
          .stats-grid { grid-template-columns: 1fr !important; gap: 48px !important; }
        }
        @media (min-width: 769px) {
          .step-connector { display: block !important; }
        }
      `}</style>
    </>
  );
}
