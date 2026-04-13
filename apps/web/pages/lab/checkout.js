import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useState, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Navbar from '../../components/Navbar';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

// ── Access polling ────────────────────────────────────────────────────────────

async function pollAccess(userKey, maxAttempts = 12, intervalMs = 5000) {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const res  = await fetch(`${API}/orders/access/${encodeURIComponent(userKey)}`);
      const data = await res.json();
      if (data.hasAccess) return true;
    } catch (_) {}
    if (i < maxAttempts - 1) {
      await new Promise(r => setTimeout(r, intervalMs));
    }
  }
  return false;
}

// ── PollSection ───────────────────────────────────────────────────────────────

function PollSection({ userKey, onSuccess }) {
  const [polling, setPolling] = useState(false);
  const [result, setResult]   = useState(null);

  async function handlePolling() {
    setPolling(true);
    setResult(null);
    const found = await pollAccess(userKey);
    setPolling(false);
    setResult(found ? 'success' : 'timeout');
    if (found) onSuccess();
  }

  if (result === 'success') return null;

  return (
    <div style={{ marginTop: 12 }}>
      <button
        onClick={handlePolling}
        disabled={polling}
        style={{
          ...styles.secondaryBtn,
          opacity: polling ? 0.5 : 1,
          cursor:  polling ? 'not-allowed' : 'pointer',
        }}
      >
        {polling ? 'Checking payment…' : "I've completed my payment"}
      </button>
      {polling && (
        <p style={styles.hint}>Checking every 5 s — up to 60 s. Keep this tab open.</p>
      )}
      {result === 'timeout' && (
        <p style={styles.errorText}>
          Payment not detected yet. Webhooks may take a moment — try again shortly.
        </p>
      )}
    </div>
  );
}

// ── Main Checkout Page ────────────────────────────────────────────────────────

export default function CheckoutPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [orderId, setOrderId]   = useState(null);
  const [orderErr, setOrderErr] = useState('');
  const [success, setSuccess]   = useState(false);

  // Redirect to auth if not logged in
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/auth');
  }, [status, router]);

  // Redirect to dashboard if user already paid
  useEffect(() => {
    if (!session) return;
    const userKey = session.user?.discordId || session.user?.email;
    if (!userKey) return;
    fetch(`${API}/orders/access/${encodeURIComponent(userKey)}`)
      .then(r => r.json())
      .then(data => { if (data.hasAccess) router.replace('/lab/dashboard'); })
      .catch(() => {});
  }, [session]);

  // Create order on mount (once session is ready)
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

  const userKey      = session?.user?.discordId || session?.user?.email || '';
  const moonpayKey   = process.env.NEXT_PUBLIC_MOONPAY_KEY;
  const vrilWallet   = process.env.NEXT_PUBLIC_VRIL_ETH_WALLET || process.env.NEXT_PUBLIC_VRIL_WALLET_ADDRESS;
  const moonpayUrl   = orderId && moonpayKey && vrilWallet
    ? `https://buy.moonpay.com?apiKey=${moonpayKey}&walletAddress=${vrilWallet}&currencyCode=usdc&baseCurrencyAmount=99&externalTransactionId=${orderId}`
    : null;

  if (status === 'loading' || status === 'unauthenticated') {
    return (
      <div style={styles.loadingWrap}>
        <p style={styles.loadingText}>Loading…</p>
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

      <div style={styles.root}>
        <Navbar />

        <main style={styles.main}>

          <Link href="/lab/order" style={styles.back}>
            ← Back
          </Link>

          {/* ── Product summary ───────────────────────────── */}
          <div style={styles.productBox}>
            <p style={styles.productLabel}>Biomarker Testing</p>
            <h1 style={styles.productTitle}>Biohacker Biomarker Stack</h1>
            <div style={styles.priceRow}>
              <span style={styles.price}>$99</span>
              <span style={styles.priceSub}>one-time payment · ~32 markers</span>
            </div>
          </div>

          {orderErr && <p style={styles.errorText}>{orderErr}</p>}

          {/* ── Success state ─────────────────────────────── */}
          {success && (
            <div style={styles.successBox}>
              <p style={styles.successLabel}>Access Unlocked</p>
              <p style={styles.successTitle}>Payment confirmed.</p>
              <p style={styles.successDesc}>
                Your Biohacker Biomarker Stack is now active.
              </p>
              <Link href="/lab/dashboard" style={styles.successCta}>
                Go to Dashboard →
              </Link>
            </div>
          )}

          {/* ── Payment ───────────────────────────────────── */}
          {!success && orderId && (
            <div style={styles.payBox}>
              {moonpayUrl ? (
                <>
                  <a
                    href={moonpayUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={styles.payBtn}
                  >
                    Pay with MoonPay →
                  </a>
                  <p style={styles.hint}>
                    Pay $99 USDC with card or crypto via MoonPay. Opens in a new tab.
                  </p>
                  <PollSection
                    userKey={userKey}
                    onSuccess={() => setSuccess(true)}
                  />
                </>
              ) : (
                <p style={styles.hint}>Payment loading…</p>
              )}
            </div>
          )}

          {orderId && !success && (
            <p style={styles.orderId}>
              Order ref: <span style={{ fontFamily: 'monospace' }}>{orderId}</span>
            </p>
          )}

          <div style={styles.disclaimer}>
            <p style={styles.disclaimerText}>
              Biomarker testing is for informational and research purposes only.
              VRIL Labs is not a medical provider.
            </p>
          </div>

        </main>
      </div>
    </>
  );
}

// ── Inline styles ─────────────────────────────────────────────────────────────

const styles = {
  root: {
    minHeight: '100vh',
    background: '#000',
    color: '#fff',
    fontFamily: 'var(--f-sans, system-ui, sans-serif)',
  },
  main: {
    paddingTop: 128,
    paddingBottom: 112,
    paddingLeft: 32,
    paddingRight: 32,
    maxWidth: 560,
  },
  back: {
    display: 'inline-block',
    fontSize: 11,
    letterSpacing: '0.25em',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.25)',
    textDecoration: 'none',
    marginBottom: 40,
  },
  loadingWrap: {
    minHeight: '100vh',
    background: '#000',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: 'rgba(255,255,255,0.25)',
    fontSize: 13,
    letterSpacing: '0.15em',
  },
  productBox: {
    borderBottom: '1px solid rgba(255,255,255,0.08)',
    paddingBottom: 28,
    marginBottom: 40,
  },
  productLabel: {
    fontSize: 10,
    letterSpacing: '0.35em',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.25)',
    marginBottom: 10,
  },
  productTitle: {
    fontSize: 28,
    fontWeight: 700,
    letterSpacing: '-0.01em',
    color: '#fff',
    marginBottom: 14,
  },
  priceRow: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 12,
  },
  price: {
    fontSize: 36,
    fontWeight: 700,
    fontFamily: 'monospace',
    color: '#fff',
  },
  priceSub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.25)',
    letterSpacing: '0.05em',
  },
  payBox: {
    marginBottom: 32,
  },
  payBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: 12,
    letterSpacing: '0.2em',
    textTransform: 'uppercase',
    color: '#fff',
    background: 'transparent',
    border: '1px solid rgba(255,255,255,0.35)',
    padding: '10px 20px',
    cursor: 'pointer',
    textDecoration: 'none',
    fontFamily: 'inherit',
  },
  secondaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: 11,
    letterSpacing: '0.15em',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.4)',
    background: 'transparent',
    border: '1px solid rgba(255,255,255,0.15)',
    padding: '8px 16px',
    cursor: 'pointer',
    textDecoration: 'none',
    fontFamily: 'inherit',
    marginTop: 10,
  },
  hint: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.2)',
    marginTop: 8,
    lineHeight: 1.5,
  },
  errorText: {
    fontSize: 11,
    color: '#e05050',
    marginTop: 8,
    lineHeight: 1.5,
  },
  successBox: {
    border: '1px solid rgba(255,255,255,0.15)',
    background: 'rgba(255,255,255,0.03)',
    padding: '28px 32px',
    marginBottom: 32,
  },
  successLabel: {
    fontSize: 10,
    letterSpacing: '0.35em',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.3)',
    marginBottom: 10,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: 700,
    color: '#fff',
    marginBottom: 8,
  },
  successDesc: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.4)',
    marginBottom: 20,
    lineHeight: 1.6,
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
  orderId: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.15)',
    marginBottom: 24,
    wordBreak: 'break-all',
  },
  disclaimer: {
    borderLeft: '1px solid rgba(255,255,255,0.1)',
    paddingLeft: 16,
    marginTop: 48,
  },
  disclaimerText: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.2)',
    lineHeight: 1.6,
    maxWidth: 480,
  },
};
