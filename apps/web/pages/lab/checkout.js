import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useState, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Navbar from '../../components/Navbar';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

async function pollAccess(userKey, maxAttempts = 24, intervalMs = 5000) {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const res  = await fetch(`${API}/orders/access/${encodeURIComponent(userKey)}`);
      const data = await res.json();
      if (data.hasAccess) return true;
    } catch (_) {}
    if (i < maxAttempts - 1) await new Promise(r => setTimeout(r, intervalMs));
  }
  return false;
}

function PollSection({ userKey, onSuccess }) {
  const [polling, setPolling]   = useState(false);
  const [elapsed, setElapsed]   = useState(0);  // seconds elapsed
  const [result, setResult]     = useState(null);
  const timerRef                = useRef(null);

  async function handlePolling() {
    setPolling(true);
    setResult(null);
    setElapsed(0);

    // Tick every second so user sees progress
    timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000);

    const found = await pollAccess(userKey, 24, 5000); // up to 2 minutes
    clearInterval(timerRef.current);
    setPolling(false);
    setResult(found ? 'success' : 'timeout');
    if (found) onSuccess();
  }

  // Cleanup timer on unmount
  useEffect(() => () => clearInterval(timerRef.current), []);

  if (result === 'success') return null;

  return (
    <div style={{ marginTop: 16 }}>
      <button
        onClick={handlePolling}
        disabled={polling}
        style={{
          width: '100%',
          padding: '11px 0',
          fontSize: 11,
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.35)',
          background: 'transparent',
          border: '1px solid rgba(255,255,255,0.1)',
          cursor: polling ? 'not-allowed' : 'pointer',
          opacity: polling ? 0.5 : 1,
          fontFamily: 'inherit',
        }}
      >
        {polling ? `Checking… (${elapsed}s)` : "I've completed my payment"}
      </button>
      {polling && (
        <p style={s.hint}>Checking every 5 s for up to 2 minutes — keep this tab open.</p>
      )}
      {result === 'timeout' && (
        <div style={{ marginTop: 10 }}>
          <p style={s.errText}>Payment not detected yet.</p>
          <p style={s.hint}>
            Webhooks can take a few minutes. Click the button again to keep checking,
            or contact support if this persists.
          </p>
        </div>
      )}
    </div>
  );
}

const INCLUDES = [
  { label: 'Thyroid panel',         sub: 'TSH, T3, T4' },
  { label: 'Metabolic panel',       sub: 'Glucose, BUN, creatinine' },
  { label: 'Lipid panel',           sub: 'LDL, HDL, triglycerides' },
  { label: 'CBC with differential', sub: 'RBC, WBC, platelets' },
  { label: 'Hormone markers',       sub: 'Testosterone, DHEA-S, cortisol' },
  { label: 'Inflammation markers',  sub: 'CRP, homocysteine' },
  { label: 'Vitamin & mineral',     sub: 'D, B12, magnesium, iron' },
  { label: 'Liver & kidney',        sub: 'ALT, AST, GFR' },
];

export default function CheckoutPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [orderId, setOrderId]   = useState(null);
  const [orderErr, setOrderErr] = useState('');
  const [success, setSuccess]   = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/auth');
  }, [status, router]);

  useEffect(() => {
    if (!session) return;
    const userKey = session.user?.discordId || session.user?.email;
    if (!userKey) return;
    fetch(`${API}/orders/access/${encodeURIComponent(userKey)}`)
      .then(r => r.json())
      .then(data => { if (data.hasAccess) router.replace('/lab/dashboard'); })
      .catch(() => {});
  }, [session]);

  const orderCreated = useRef(false);
  useEffect(() => {
    if (!session || orderCreated.current) return;
    orderCreated.current = true;
    fetch(`${API}/orders/create`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        discord_id: session.user?.discordId || null,
        email:      session.user?.email     || null,
      }),
    })
      .then(r => r.json())
      .then(data => {
        if (data.id) setOrderId(data.id);
        else setOrderErr('Failed to create order. Please refresh.');
      })
      .catch(() => setOrderErr('Network error. Please refresh.'));
  }, [session]);

  const userKey    = session?.user?.discordId || session?.user?.email || '';
  const moonpayKey = process.env.NEXT_PUBLIC_MOONPAY_KEY;
  const vrilWallet = process.env.NEXT_PUBLIC_VRIL_ETH_WALLET || process.env.NEXT_PUBLIC_VRIL_WALLET_ADDRESS;
  const moonpayReady = !!(orderId && moonpayKey && vrilWallet);

  const moonpayUrl = moonpayReady
    ? `https://buy.moonpay.com?apiKey=${moonpayKey}&walletAddress=${vrilWallet}&currencyCode=usdc&baseCurrencyAmount=99&externalTransactionId=${orderId}&theme=dark`
    : null;

  function openMoonPay() {
    if (moonpayUrl) window.open(moonpayUrl, '_blank', 'noopener,noreferrer');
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
        <title>Checkout — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
      </Head>

      <div style={s.root}>
        <Navbar />

        <main style={s.main}>

          <Link href="/lab/order" style={s.back}>← Back</Link>

          {success ? (
            /* ── Success ──────────────────────────────────── */
            <div style={s.successWrap}>
              <div style={s.successCard}>
                <p style={s.successEyebrow}>Access Unlocked</p>
                <h2 style={s.successTitle}>Payment confirmed.</h2>
                <p style={s.successDesc}>Your Biomarkers & Precision Medicine is now active.</p>
                <Link href="/lab/dashboard" style={s.successCta}>Go to Dashboard →</Link>
              </div>
            </div>
          ) : (
            /* ── Two-column layout ────────────────────────── */
            <div style={s.grid}>

              {/* ── Left: Order summary ─────────────────── */}
              <div style={s.summaryCard}>
                <p style={s.summaryHeading}>Order Summary</p>

                {/* Biomarker category visual */}
                <div style={s.markerGrid}>
                  {['Thyroid', 'Metabolic', 'Lipids', 'CBC', 'Hormones', 'Inflammation', 'Vitamins', 'Liver/Kidney'].map(cat => (
                    <span key={cat} style={s.markerChip}>{cat}</span>
                  ))}
                </div>

                <div style={s.summaryDivider} />

                <p style={s.productName}>Biomarkers & Precision Medicine</p>
                <p style={s.productDesc}>
                  ~32 precision biomarkers across 8 panels. You'll receive a comprehensive health report with a personalised optimisation protocol, plus 4 complimentary follow-ups over 12 months.
                </p>

                <div style={s.summaryDivider} />

                {/* Line item */}
                <div style={s.lineItem}>
                  <span style={s.lineLabel}>Biomarkers & Precision Medicine</span>
                  <span style={s.linePrice}>$99</span>
                </div>

                <div style={s.summaryDivider} />

                <div style={{ ...s.lineItem, marginBottom: 0 }}>
                  <span style={{ ...s.lineLabel, fontWeight: 700, color: '#fff' }}>Total</span>
                  <span style={{ ...s.linePrice, fontSize: 22, fontWeight: 700 }}>$99</span>
                </div>
              </div>

              {/* ── Right: Payment + includes ────────────── */}
              <div style={s.payColumn}>

                {/* What's included */}
                <div style={s.includesCard}>
                  <p style={s.includesHeading}>What's included</p>
                  <ul style={s.includesList}>
                    {INCLUDES.map(item => (
                      <li key={item.label} style={s.includesItem}>
                        <span style={s.includeDot} />
                        <span>
                          <span style={s.includeLabel}>{item.label}</span>
                          <span style={s.includeSub}> — {item.sub}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Payment */}
                <div style={s.payCard}>
                  <p style={s.payHeading}>Payment</p>

                  {orderErr && <p style={s.errText}>{orderErr}</p>}

                  {moonpayReady ? (
                    <>
                      <button
                        onClick={openMoonPay}
                        style={s.payBtn}
                      >
                        Pay $99 with MoonPay →
                      </button>
                      <p style={s.hint}>Card or crypto · secure overlay powered by MoonPay</p>
                      <PollSection userKey={userKey} onSuccess={() => setSuccess(true)} />
                    </>
                  ) : (
                    <p style={s.hint}>Preparing payment…</p>
                  )}

                  {orderId && (
                    <p style={s.orderRef}>
                      ref: <span style={{ fontFamily: 'monospace' }}>{orderId}</span>
                    </p>
                  )}
                </div>

                <p style={s.disclaimer}>
                  Biomarker testing is for informational and research purposes only.
                  VRIL Labs is not a medical provider.
                </p>
              </div>

            </div>
          )}

        </main>
      </div>
    </>
  );
}

const s = {
  root: {
    minHeight: '100vh',
    background: '#000',
    color: '#fff',
    fontFamily: 'var(--f-sans, system-ui, sans-serif)',
  },
  main: {
    paddingTop: 112,
    paddingBottom: 96,
    paddingLeft: 32,
    paddingRight: 32,
    maxWidth: 1040,
    margin: '0 auto',
  },
  back: {
    display: 'inline-block',
    fontSize: 11,
    letterSpacing: '0.25em',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.25)',
    textDecoration: 'none',
    marginBottom: 48,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)',
    gap: 24,
    alignItems: 'start',
  },
  // ── Summary card ──
  summaryCard: {
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'rgba(255,255,255,0.02)',
    padding: '32px 28px',
  },
  summaryHeading: {
    fontSize: 10,
    letterSpacing: '0.35em',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.3)',
    marginBottom: 20,
  },
  markerGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 24,
  },
  markerChip: {
    fontSize: 10,
    letterSpacing: '0.08em',
    padding: '4px 10px',
    border: '1px solid rgba(255,255,255,0.12)',
    color: 'rgba(255,255,255,0.45)',
    background: 'rgba(255,255,255,0.03)',
  },
  summaryDivider: {
    borderTop: '1px solid rgba(255,255,255,0.07)',
    margin: '20px 0',
  },
  productName: {
    fontSize: 18,
    fontWeight: 700,
    color: '#fff',
    marginBottom: 8,
    letterSpacing: '-0.01em',
  },
  productDesc: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.35)',
    lineHeight: 1.65,
  },
  lineItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  lineLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.45)',
  },
  linePrice: {
    fontSize: 14,
    fontWeight: 600,
    color: '#fff',
    fontFamily: 'monospace',
  },
  // ── Pay column ──
  payColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  includesCard: {
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'rgba(255,255,255,0.02)',
    padding: '24px 28px',
  },
  includesHeading: {
    fontSize: 10,
    letterSpacing: '0.35em',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.3)',
    marginBottom: 16,
  },
  includesList: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  includesItem: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 10,
    fontSize: 12,
    color: 'rgba(255,255,255,0.55)',
    lineHeight: 1.5,
  },
  includeDot: {
    width: 4,
    height: 4,
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.2)',
    flexShrink: 0,
    marginTop: 6,
  },
  includeLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontWeight: 500,
  },
  includeSub: {
    color: 'rgba(255,255,255,0.3)',
  },
  payCard: {
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'rgba(255,255,255,0.02)',
    padding: '24px 28px',
  },
  payHeading: {
    fontSize: 10,
    letterSpacing: '0.35em',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.3)',
    marginBottom: 20,
  },
  payBtn: {
    display: 'block',
    width: '100%',
    textAlign: 'center',
    padding: '13px 0',
    fontSize: 12,
    letterSpacing: '0.2em',
    textTransform: 'uppercase',
    color: '#000',
    background: '#fff',
    border: 'none',
    cursor: 'pointer',
    textDecoration: 'none',
    fontFamily: 'inherit',
    fontWeight: 600,
    boxSizing: 'border-box',
  },
  hint: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.2)',
    marginTop: 8,
    lineHeight: 1.5,
  },
  errText: {
    fontSize: 11,
    color: '#e05050',
    marginBottom: 12,
    lineHeight: 1.5,
  },
  orderRef: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.1)',
    marginTop: 16,
    wordBreak: 'break-all',
    letterSpacing: '0.05em',
  },
  disclaimer: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.15)',
    lineHeight: 1.6,
    borderLeft: '1px solid rgba(255,255,255,0.08)',
    paddingLeft: 14,
  },
  // ── Success ──
  successWrap: {
    maxWidth: 480,
  },
  successCard: {
    border: '1px solid rgba(255,255,255,0.12)',
    background: 'rgba(255,255,255,0.02)',
    padding: '36px 32px',
  },
  successEyebrow: {
    fontSize: 10,
    letterSpacing: '0.35em',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.3)',
    marginBottom: 12,
  },
  successTitle: {
    fontSize: 26,
    fontWeight: 700,
    color: '#fff',
    marginBottom: 8,
  },
  successDesc: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.4)',
    lineHeight: 1.6,
    marginBottom: 24,
  },
  successCta: {
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: 12,
    letterSpacing: '0.2em',
    textTransform: 'uppercase',
    color: '#fff',
    border: '1px solid rgba(255,255,255,0.35)',
    padding: '10px 20px',
    textDecoration: 'none',
  },
};
