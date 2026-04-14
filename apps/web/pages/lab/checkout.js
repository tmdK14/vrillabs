import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Navbar from '../../components/Navbar';
import { apiFetch } from '../../lib/apiClient';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const ETH_WALLET = process.env.NEXT_PUBLIC_ETH_WALLET || '';
const SOL_WALLET = process.env.NEXT_PUBLIC_SOL_WALLET || '';

const CHAINS = {
  eth: {
    label:       'Ethereum',
    sublabel:    'ERC-20',
    tokens:      ['USDC', 'USDT', 'ETH'],
    wallet:      ETH_WALLET,
    native:      'ETH',
    explorer:    (tx) => `https://etherscan.io/tx/${tx}`,
    placeholder: '0x...',
    explorerName:'Etherscan',
  },
  sol: {
    label:       'Solana',
    sublabel:    'SPL',
    tokens:      ['USDC', 'USDT', 'SOL'],
    wallet:      SOL_WALLET,
    native:      'SOL',
    explorer:    (tx) => `https://solscan.io/tx/${tx}`,
    placeholder: 'Transaction signature…',
    explorerName:'Solscan',
  },
};

const PREVIEW_PLACEHOLDERS = [
  {
    title: 'Dashboard preview',
    copy: 'Replace this block with a screenshot of the dashboard or report overview.',
    image: '/checkout-preview-dashboard.svg',
  },
  {
    title: 'Insights preview',
    copy: 'Use this slot for biomarker trends, flagged markers, or recommendation cards.',
    image: '/checkout-preview-insights.svg',
  },
  {
    title: 'Protocol preview',
    copy: 'Drop in a screenshot of the optimisation plan, follow-up flow, or action steps.',
    image: '/checkout-preview-protocol.svg',
  },
];

// ─── Token / chain icons (drop real files into /public/tokens/) ───────────────
// Expected files: eth.svg  sol.svg  usdc.svg  usdt.svg

const TOKEN_ICON = {
  ETH:  '/tokens/eth.svg',
  SOL:  '/tokens/sol.svg',
  USDC: '/tokens/usdc.svg',
  USDT: '/tokens/usdt.svg',
};

// Network logo shown inside the coloured circle on the chain selector card
function ChainLogo({ chainKey, size = 22 }) {
  const src = chainKey === 'eth' ? TOKEN_ICON.ETH : TOKEN_ICON.SOL;
  return (
    <img src={src} alt={chainKey} width={size} height={size}
      style={{ objectFit: 'contain', display: 'block' }} />
  );
}

// Token icon shown in the send-amount rows
function TokenIcon({ symbol, size = 28 }) {
  const src = TOKEN_ICON[symbol];
  return (
    <img src={src} alt={symbol} width={size} height={size}
      style={{ objectFit: 'contain', flexShrink: 0, display: 'block' }} />
  );
}

// ─── Copy button ──────────────────────────────────────────────────────────────

function CopyButton({ text, compact = false }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }
  return (
    <button onClick={copy} style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      flexShrink: 0,
      fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase',
      padding: compact ? '4px 10px' : '6px 14px',
      background: copied ? 'rgba(255,255,255,0.08)' : 'transparent',
      border: `1px solid ${copied ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.12)'}`,
      color: copied ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.35)',
      cursor: 'pointer', fontFamily: 'inherit',
      transition: 'all 0.15s',
      borderRadius: 3,
    }}>
      {copied ? (
        <>
          <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
            <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Copied
        </>
      ) : (
        <>
          <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
            <rect x="1" y="3" width="7" height="8" rx="1" stroke="currentColor" strokeWidth="1.3"/>
            <path d="M4 3V2a1 1 0 011-1h5a1 1 0 011 1v7a1 1 0 01-1 1H9" stroke="currentColor" strokeWidth="1.3"/>
          </svg>
          Copy
        </>
      )}
    </button>
  );
}

// ─── Step badge ───────────────────────────────────────────────────────────────

function Step({ n, label, active }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{
        width: 24, height: 24, borderRadius: '50%',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 11, fontWeight: 700,
        background: active ? '#fff' : 'rgba(255,255,255,0.07)',
        color: active ? '#000' : 'rgba(255,255,255,0.3)',
        flexShrink: 0,
      }}>{n}</span>
      <span style={{
        fontSize: 11, letterSpacing: '0.15em', textTransform: 'uppercase',
        color: active ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.25)',
      }}>{label}</span>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CheckoutPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [chain, setChain]               = useState('eth');
  const [selectedToken, setSelectedToken] = useState('USDC');
  const [prices, setPrices]             = useState(null);
  const [lastUpdated, setLastUpdated]   = useState(null);
  const [secsAgo, setSecsAgo]           = useState(0);
  const [txHash, setTxHash]             = useState('');
  const [verifying, setVerifying]       = useState(false);
  const [error, setError]               = useState('');
  const [success, setSuccess]           = useState(false);
  const [walletStatus, setWalletStatus] = useState('idle'); // 'idle'|'connecting'|'sending'|'waiting'
  const [walletError, setWalletError]   = useState('');

  const chainCfg   = CHAINS[chain];
  const chainPrice = prices ? (chain === 'eth' ? prices.eth : prices.sol) : null;
  const nativeAmt  = chainPrice ? (49 / chainPrice).toFixed(4) : null;

  // Reset selected token when chain changes (both support USDC)
  useEffect(() => { setSelectedToken('USDC'); setWalletError(''); }, [chain]);

  // Auth gate
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/lab/login');
  }, [status, router]);

  // Already paid → redirect away
  useEffect(() => {
    if (!session) return;
    apiFetch('/payment/access/me')
      .then(async (r) => (r.ok ? r.json() : Promise.reject()))
      .then(data => { if (data.hasAccess) router.replace('/lab/dashboard'); })
      .catch(() => {});
  }, [session]);

  // Live price fetch every 60 s
  useEffect(() => {
    function fetchPrices() {
      fetch(`${API}/payment/prices`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then(data => { setPrices(data); setLastUpdated(Date.now()); })
        .catch(() => {});
    }
    fetchPrices();
    const iv = setInterval(fetchPrices, 60_000);
    return () => clearInterval(iv);
  }, []);

  // "Xs ago" ticker
  useEffect(() => {
    if (!lastUpdated) return;
    setSecsAgo(0);
    const t = setInterval(() => setSecsAgo(Math.round((Date.now() - lastUpdated) / 1000)), 1000);
    return () => clearInterval(t);
  }, [lastUpdated]);

  // hashOverride is used by wallet pay functions so we don't rely on state timing
  async function handleVerify(hashOverride) {
    const hash = (hashOverride !== undefined ? hashOverride : txHash).trim();
    if (!hash) { setError('Paste your transaction hash or signature first.'); return; }
    setVerifying(true);
    setError('');
    try {
      const res  = await apiFetch('/payment/verify', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ txHash: hash, chain }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || 'Verification failed. Please try again.');
      else         setSuccess(true);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setVerifying(false);
      setWalletStatus('idle');
    }
  }

  // ── ETH wallet payment (MetaMask / window.ethereum) ─────────────────────────
  async function payWithEth(token) {
    if (typeof window === 'undefined' || !window.ethereum) {
      setWalletError('MetaMask not detected. Install MetaMask or paste your tx hash below.');
      return;
    }
    setWalletStatus('connecting');
    setWalletError('');
    setError('');
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      const from = accounts[0];
      const to   = ETH_WALLET;
      if (!to) throw new Error('Recipient wallet not configured — contact support.');

      setWalletStatus('sending');
      let hash;

      if (token === 'ETH') {
        // Native ETH — amount derived from live price
        const ethPrice  = prices?.eth;
        if (!ethPrice) throw new Error('Price unavailable — please wait for price to load.');
        const weiAmount = Math.ceil((49 / ethPrice) * 1e18);
        const valueHex  = '0x' + weiAmount.toString(16);
        hash = await window.ethereum.request({
          method: 'eth_sendTransaction',
          params: [{ from, to, value: valueHex }],
        });
      } else {
        // ERC-20 (USDC or USDT) — exactly $49.00 = 49_000_000 atomic units
        const CONTRACT = token === 'USDC'
          ? '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
          : '0xdAC17F958D2ee523a2206206994597C13D831ec7';
        // ABI-encode transfer(address,uint256)
        const paddedTo  = to.replace('0x', '').toLowerCase().padStart(64, '0');
        const paddedAmt = (49_000_000).toString(16).padStart(64, '0');
        const data      = '0xa9059cbb' + paddedTo + paddedAmt;
        hash = await window.ethereum.request({
          method: 'eth_sendTransaction',
          params: [{ from, to: CONTRACT, data }],
        });
      }

      setWalletStatus('waiting');
      setTxHash(hash);
      await handleVerify(hash);
    } catch (err) {
      const msg = err?.code === 4001 ? 'Transaction cancelled.' : (err?.message || 'Wallet error — please try again.');
      setWalletError(msg);
      setWalletStatus('idle');
    }
  }

  // ── SOL wallet payment (Phantom / window.solana) ──────────────────────────
  async function payWithSol(token) {
    if (typeof window === 'undefined' || !window.solana) {
      setWalletError('Phantom not detected. Install Phantom or paste your tx signature below.');
      return;
    }
    setWalletStatus('connecting');
    setWalletError('');
    setError('');
    try {
      const { publicKey } = await window.solana.connect();
      const userPubkey    = publicKey.toString();

      // Backend builds the transaction with server-controlled recipient & amount
      setWalletStatus('sending');
      const buildRes = await apiFetch('/payment/build-sol-tx', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ token: token.toLowerCase(), userPubkey }),
      });
      if (!buildRes.ok) {
        const d = await buildRes.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to build transaction');
      }
      const { tx: txBase64 } = await buildRes.json();

      // Deserialise and send via Phantom
      const { Transaction } = await import('@solana/web3.js');
      const txBytes    = Buffer.from(txBase64, 'base64');
      const transaction = Transaction.from(txBytes);
      const { signature } = await window.solana.signAndSendTransaction(transaction);

      setWalletStatus('waiting');
      setTxHash(signature);
      await handleVerify(signature);
    } catch (err) {
      const cancelled = err?.code === 4001 || /rejected|cancelled|cancel/i.test(err?.message || '');
      const msg = cancelled ? 'Transaction cancelled.' : (err?.message || 'Wallet error — please try again.');
      setWalletError(msg);
      setWalletStatus('idle');
    }
  }

  function handleWalletPay() {
    if (chain === 'eth') payWithEth(selectedToken);
    else                  payWithSol(selectedToken);
  }

  if (status === 'loading' || status === 'unauthenticated') {
    return (
      <div style={{ minHeight: '100vh', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'rgba(255,255,255,0.2)', fontSize: 12, letterSpacing: '0.2em' }}>Loading…</p>
      </div>
    );
  }

  // ── Success screen ──────────────────────────────────────────────────────────
  if (success) {
    return (
      <>
        <Head>
          <title>Payment Confirmed — VRIL Labs</title>
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <link rel="icon" type="image/png" href="/logo.png" />
        </Head>
        <div style={{ minHeight: '100vh', background: '#000', color: '#fff', fontFamily: 'var(--f-sans, system-ui, sans-serif)' }}>
          <Navbar />
          <main style={{ paddingTop: 140, paddingBottom: 96, paddingLeft: 32, paddingRight: 32, maxWidth: 520, margin: '0 auto' }}>
            <div style={{
              border: '1px solid rgba(255,255,255,0.12)',
              background: 'rgba(255,255,255,0.025)',
              padding: '48px 40px',
              borderRadius: 2,
            }}>
              {/* Check mark */}
              <div style={{
                width: 52, height: 52, borderRadius: '50%',
                border: '1.5px solid rgba(255,255,255,0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                marginBottom: 28,
              }}>
                <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                  <path d="M4 11l5 5 9-9" stroke="rgba(255,255,255,0.8)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <p style={{ fontSize: 10, letterSpacing: '0.35em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)', marginBottom: 10 }}>
                Payment Verified
              </p>
              <h2 style={{ fontSize: 28, fontWeight: 700, color: '#fff', marginBottom: 12, letterSpacing: '-0.02em' }}>
                Access unlocked.
              </h2>
              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', lineHeight: 1.7, marginBottom: 32 }}>
                Your Biomarkers & Precision Medicine test is now active. Begin your initial test whenever you're ready.
              </p>
              <Link href="/lab/order" style={{
                display: 'inline-flex', alignItems: 'center', gap: 10,
                fontSize: 12, letterSpacing: '0.2em', textTransform: 'uppercase',
                color: '#000', background: '#fff',
                padding: '13px 28px',
                textDecoration: 'none', fontWeight: 600,
              }}>
                Begin Test
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                  <path d="M2 6h8M6 2l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </Link>
            </div>
          </main>
        </div>
      </>
    );
  }

  // ── Main checkout ───────────────────────────────────────────────────────────
  return (
    <>
      <Head>
        <title>Checkout — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
        <style>{`
          @keyframes vril-pulse {
            0%   { opacity:1; transform:scale(1.9); background:rgba(255,255,255,0.85); }
            100% { opacity:.5; transform:scale(1);   background:rgba(255,255,255,0.3); }
          }
          .chain-card:hover   { border-color: rgba(255,255,255,0.22) !important; background: rgba(255,255,255,0.04) !important; }
          .token-row:hover    { background: rgba(255,255,255,0.04) !important; }
          .token-row-sel:hover { background: rgba(255,255,255,0.06) !important; }
          .verify-btn:hover:not(:disabled)  { opacity: 0.88 !important; }
          .wallet-btn:hover:not(:disabled)  { opacity: 0.88 !important; }
        `}</style>
      </Head>

      <div style={{ minHeight: '100vh', background: '#000', color: '#fff', fontFamily: 'var(--f-sans, system-ui, sans-serif)' }}>
        <Navbar />

        <main style={{ paddingTop: 108, paddingBottom: 96, paddingLeft: 32, paddingRight: 32, maxWidth: 1080, margin: '0 auto' }}>

          {/* Back */}
          <Link href="/lab/order" style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase',
            color: 'rgba(255,255,255,0.22)', textDecoration: 'none', marginBottom: 44,
          }}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M8 2L4 6l4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Back
          </Link>

          {/* Page title */}
          <div style={{ marginBottom: 40 }}>
            <p style={{ fontSize: 10, letterSpacing: '0.35em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)', marginBottom: 8 }}>
              Checkout
            </p>
            <h1 style={{ fontSize: 30, fontWeight: 700, color: '#fff', letterSpacing: '-0.02em', marginBottom: 0 }}>
              Biomarkers & Precision Medicine
            </h1>
          </div>

          {/* Two-column grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,420px)', gap: 32, alignItems: 'start' }}>

            {/* ── Left: order summary ──────────────────────────────────── */}
            <div>
              {/* What's included */}
              <div style={card}>
                <p style={eyebrow}>What's included</p>
                <p style={{ fontSize: 20, fontWeight: 700, color: '#fff', letterSpacing: '-0.02em', marginBottom: 6 }}>
                  ~32 precision biomarkers
                </p>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', lineHeight: 1.7, marginBottom: 24 }}>
                  Comprehensive health report, personalised optimisation protocol, plus 4 complimentary follow-ups over 12 months.
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 24 }}>
                  {['Thyroid','Metabolic','Lipids','CBC','Hormones','Inflammation','Vitamins','Liver/Kidney'].map(c => (
                    <span key={c} style={{
                      fontSize: 10, padding: '4px 10px',
                      border: '1px solid rgba(255,255,255,0.1)',
                      color: 'rgba(255,255,255,0.4)',
                      background: 'rgba(255,255,255,0.02)',
                      letterSpacing: '0.07em', borderRadius: 2,
                    }}>{c}</span>
                  ))}
                </div>

                <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: 20 }}>
                  <div style={{
                    border: '1px solid rgba(255,255,255,0.09)',
                    background: 'linear-gradient(180deg, rgba(255,255,255,0.035), rgba(255,255,255,0.015))',
                    padding: 16,
                    borderRadius: 4,
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginBottom: 14 }}>
                      <div>
                        <p style={{ fontSize: 10, letterSpacing: '0.24em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.24)', marginBottom: 6 }}>
                          Preview
                        </p>
                        <p style={{ fontSize: 14, fontWeight: 600, color: '#fff', margin: 0 }}>
                          What buyers will unlock
                        </p>
                      </div>
                      <span style={{
                        fontSize: 10,
                        letterSpacing: '0.14em',
                        textTransform: 'uppercase',
                        color: 'rgba(255,255,255,0.28)',
                        padding: '4px 8px',
                        border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: 999,
                      }}>
                        Screenshot placeholders
                      </span>
                    </div>

                    <div style={{ display: 'grid', gap: 12 }}>
                      {PREVIEW_PLACEHOLDERS.map((item, index) => (
                        <div key={item.title} style={{
                          border: '1px dashed rgba(255,255,255,0.16)',
                          background: 'rgba(255,255,255,0.02)',
                          borderRadius: 4,
                          padding: 12,
                        }}>
                          <div style={{
                            aspectRatio: '16 / 10',
                            borderRadius: 3,
                            border: '1px solid rgba(255,255,255,0.08)',
                            background: 'radial-gradient(circle at top left, rgba(255,255,255,0.08), rgba(255,255,255,0.02) 48%, rgba(255,255,255,0.01) 100%)',
                            marginBottom: 10,
                            position: 'relative',
                            overflow: 'hidden',
                          }}>
                            <img
                              src={item.image}
                              alt={item.title}
                              style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                display: 'block',
                              }}
                            />
                            <div style={{
                              position: 'absolute',
                              inset: 0,
                              background: 'linear-gradient(180deg, rgba(0,0,0,0.06), rgba(0,0,0,0.42))',
                            }} />
                            <div style={{
                              position: 'absolute',
                              inset: 10,
                              border: '1px dashed rgba(255,255,255,0.12)',
                              borderRadius: 2,
                              pointerEvents: 'none',
                            }} />
                            <div style={{
                              position: 'absolute',
                              left: 12,
                              bottom: 12,
                              right: 12,
                            }}>
                              <p style={{ fontSize: 10, letterSpacing: '0.24em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.72)', marginBottom: 6 }}>
                                Screenshot {index + 1}
                              </p>
                              <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.88)', margin: 0 }}>
                                Replace this file with your real preview image
                              </p>
                            </div>
                          </div>

                          <p style={{ fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.78)', marginBottom: 4 }}>
                            {item.title}
                          </p>
                          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.32)', lineHeight: 1.65, margin: 0 }}>
                            {item.copy}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Price summary */}
              <div style={{ ...card, marginTop: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>Biomarkers & Precision Medicine</span>
                  <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', fontFamily: 'monospace' }}>$49</span>
                </div>
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>Total</span>
                  <span style={{ fontSize: 24, fontWeight: 700, color: '#fff', letterSpacing: '-0.02em' }}>$49</span>
                </div>
              </div>

              {/* Trust strip */}
              <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { icon: '🔗', text: 'Every payment verified on-chain — no intermediaries' },
                  { icon: '🔒', text: 'Your transaction hash is checked for authenticity before access is granted' },
                  { icon: '🛡️', text: 'Each transaction hash can only be used once' },
                ].map(({ icon, text }) => (
                  <div key={text} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <span style={{ fontSize: 14, lineHeight: 1, marginTop: 1 }}>{icon}</span>
                    <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', lineHeight: 1.6 }}>{text}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Right: payment flow ──────────────────────────────────── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

              {/* Steps header */}
              <div style={{ display: 'flex', gap: 24, paddingBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                <Step n="1" label="Network"  active={true} />
                <Step n="2" label="Send"     active={!!chainCfg.wallet} />
                <Step n="3" label="Confirm"  active={!!txHash.trim()} />
              </div>

              {/* Step 1 — Network selector */}
              <div style={card}>
                <p style={eyebrow}>Step 1 — Select network</p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {Object.entries(CHAINS).map(([key, cfg]) => {
                    const active = chain === key;
                    return (
                      <button
                        key={key}
                        className="chain-card"
                        onClick={() => { setChain(key); setError(''); setTxHash(''); }}
                        style={{
                          position: 'relative', overflow: 'hidden',
                          padding: 0, height: 100,
                          border: `1.5px solid ${active ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.08)'}`,
                          background: active ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.01)',
                          cursor: 'pointer',
                          transition: 'all 0.15s',
                          borderRadius: 4,
                        }}
                      >
                        <img
                          src={key === 'eth' ? TOKEN_ICON.ETH : TOKEN_ICON.SOL}
                          alt={cfg.label}
                          style={{
                            width: '100%', height: '100%',
                            objectFit: 'contain',
                            padding: 18,
                            boxSizing: 'border-box',
                            opacity: active ? 1 : 0.45,
                            transition: 'opacity 0.15s',
                            display: 'block',
                          }}
                        />
                        {active && (
                          <span style={{
                            position: 'absolute', top: 8, right: 8,
                            width: 6, height: 6, borderRadius: '50%',
                            background: '#fff',
                          }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2 — Send */}
              <div style={card}>
                <p style={eyebrow}>Step 2 — Send payment</p>

                {chainCfg.wallet ? (
                  <>
                    {/* Wallet address */}
                    <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginBottom: 8 }}>
                      Send to this {chainCfg.label} address:
                    </p>
                    <div style={{
                      background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 4, padding: '12px 16px',
                      display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20,
                    }}>
                      <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'rgba(255,255,255,0.75)', flex: 1, wordBreak: 'break-all', lineHeight: 1.5 }}>
                        {chainCfg.wallet}
                      </span>
                      <CopyButton text={chainCfg.wallet} />
                    </div>

                    {/* Amount rows */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                      <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)' }}>Choose a token and send exactly:</p>
                      {lastUpdated && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>
                          <span style={{
                            display: 'inline-block', width: 5, height: 5, borderRadius: '50%',
                            background: 'rgba(255,255,255,0.3)', flexShrink: 0,
                            animation: secsAgo < 3 ? 'vril-pulse 0.8s ease-out' : 'none',
                          }} />
                          {secsAgo < 5 ? 'live' : `${secsAgo}s ago`}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {chainCfg.tokens.map(t => {
                        const isNative  = t === chainCfg.native;
                        const sendAmt   = isNative ? nativeAmt : '49.00';
                        const isSel     = selectedToken === t;
                        return (
                          <button
                            key={t}
                            className={isSel ? 'token-row-sel' : 'token-row'}
                            onClick={() => { setSelectedToken(t); setWalletError(''); }}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 12,
                              padding: '11px 14px',
                              border: `1px solid ${isSel ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.08)'}`,
                              background: isSel ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)',
                              borderRadius: 4,
                              transition: 'all 0.12s',
                              cursor: 'pointer',
                              textAlign: 'left',
                              width: '100%',
                              fontFamily: 'inherit',
                            }}
                          >
                            <TokenIcon symbol={t} size={28} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p style={{ fontSize: 13, fontWeight: 600, color: 'rgba(255,255,255,0.85)', margin: 0 }}>{t}</p>
                              {isNative && chainPrice && (
                                <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.28)', margin: '2px 0 0', fontFamily: 'monospace' }}>
                                  1 {t} = ${chainPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                </p>
                              )}
                            </div>
                            <span style={{ fontSize: 13, fontFamily: 'monospace', fontWeight: 600, color: sendAmt ? '#fff' : 'rgba(255,255,255,0.3)', marginRight: 8 }}>
                              {sendAmt ? `${sendAmt} ${t}` : '…'}
                            </span>
                            {isSel && (
                              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff', flexShrink: 0 }} />
                            )}
                            {!isSel && sendAmt && <CopyButton text={sendAmt} compact />}
                          </button>
                        );
                      })}
                    </div>
                    <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.22)', marginTop: 10 }}>
                      Tap a token to select it, then click <strong style={{ color: 'rgba(255,255,255,0.4)' }}>Pay with Wallet</strong> below.
                    </p>

                    <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.2)', lineHeight: 1.65, marginTop: 14, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                      Send the exact amount shown. Payments below $46 will be rejected. USDC and USDT amounts are fixed; native token amounts update with market price.
                    </p>
                  </>
                ) : (
                  <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>Wallet not configured — contact support.</p>
                )}
              </div>

              {/* Step 3 — Confirm */}
              <div style={card}>
                <p style={eyebrow}>Step 3 — Confirm payment</p>

                {/* ── Wallet pay (primary) ─────────────────────────────── */}
                <div style={{ marginBottom: 20 }}>
                  <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginBottom: 12 }}>
                    Pay {selectedToken} via your connected wallet — no copy-paste required.
                  </p>

                  {/* Wallet pay button */}
                  <button
                    className="wallet-btn"
                    onClick={handleWalletPay}
                    disabled={walletStatus !== 'idle' || verifying}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                      width: '100%', padding: '15px 0',
                      fontSize: 12, letterSpacing: '0.18em', textTransform: 'uppercase',
                      color: '#000', background: '#fff',
                      border: 'none',
                      cursor: walletStatus !== 'idle' || verifying ? 'not-allowed' : 'pointer',
                      fontFamily: 'inherit', fontWeight: 700,
                      opacity: walletStatus !== 'idle' || verifying ? 0.4 : 1,
                      transition: 'opacity 0.15s',
                      borderRadius: 3,
                    }}
                  >
                    {walletStatus === 'connecting' ? (
                      <>
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ animation: 'spin 0.9s linear infinite' }}>
                          <circle cx="7" cy="7" r="5.5" stroke="rgba(0,0,0,0.3)" strokeWidth="1.5"/>
                          <path d="M7 1.5A5.5 5.5 0 0112.5 7" stroke="#000" strokeWidth="1.5" strokeLinecap="round"/>
                        </svg>
                        Connecting wallet…
                      </>
                    ) : walletStatus === 'sending' ? (
                      <>
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ animation: 'spin 0.9s linear infinite' }}>
                          <circle cx="7" cy="7" r="5.5" stroke="rgba(0,0,0,0.3)" strokeWidth="1.5"/>
                          <path d="M7 1.5A5.5 5.5 0 0112.5 7" stroke="#000" strokeWidth="1.5" strokeLinecap="round"/>
                        </svg>
                        Confirm in wallet…
                      </>
                    ) : walletStatus === 'waiting' || verifying ? (
                      <>
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ animation: 'spin 0.9s linear infinite' }}>
                          <circle cx="7" cy="7" r="5.5" stroke="rgba(0,0,0,0.3)" strokeWidth="1.5"/>
                          <path d="M7 1.5A5.5 5.5 0 0112.5 7" stroke="#000" strokeWidth="1.5" strokeLinecap="round"/>
                        </svg>
                        Verifying on-chain…
                      </>
                    ) : (
                      <>
                        <img
                          src={chain === 'eth' ? TOKEN_ICON.ETH : TOKEN_ICON.SOL}
                          alt={chain} width={16} height={16}
                          style={{ objectFit: 'contain', display: 'block' }}
                        />
                        Pay {selectedToken} with {chain === 'eth' ? 'MetaMask' : 'Phantom'}
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                          <path d="M2 6h8M6 2l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </>
                    )}
                  </button>

                  {/* Wallet-specific error */}
                  {walletError && (
                    <div style={{
                      display: 'flex', alignItems: 'flex-start', gap: 8,
                      padding: '9px 12px', marginTop: 10,
                      background: 'rgba(220,60,60,0.07)', border: '1px solid rgba(220,60,60,0.18)',
                      borderRadius: 3,
                    }}>
                      <svg width="13" height="13" viewBox="0 0 14 14" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
                        <circle cx="7" cy="7" r="6" stroke="rgba(220,80,80,0.7)" strokeWidth="1.3"/>
                        <path d="M7 4v3.5M7 9.5v.5" stroke="rgba(220,80,80,0.8)" strokeWidth="1.3" strokeLinecap="round"/>
                      </svg>
                      <p style={{ fontSize: 11, color: 'rgba(220,100,100,0.9)', lineHeight: 1.55, margin: 0 }}>{walletError}</p>
                    </div>
                  )}

                  {/* Explorer link when tx is in-flight */}
                  {txHash.trim() && (walletStatus === 'waiting' || verifying) && (
                    <a
                      href={chainCfg.explorer(txHash.trim())}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 5,
                        marginTop: 10, fontSize: 11, color: 'rgba(255,255,255,0.28)',
                        textDecoration: 'none', letterSpacing: '0.08em',
                      }}
                    >
                      <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                        <path d="M5 2H2a1 1 0 00-1 1v7a1 1 0 001 1h7a1 1 0 001-1V7M8 1h3m0 0v3m0-3L5 7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                      Tracking on {chainCfg.explorerName}…
                    </a>
                  )}
                </div>

                {/* ── Divider ───────────────────────────────────────────── */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
                  <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.07)' }} />
                  <span style={{ fontSize: 10, letterSpacing: '0.2em', color: 'rgba(255,255,255,0.2)', textTransform: 'uppercase' }}>
                    or paste manually
                  </span>
                  <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.07)' }} />
                </div>

                {/* ── Manual hash input (fallback) ─────────────────────── */}
                <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.28)', marginBottom: 10 }}>
                  Already sent? Paste your transaction {chain === 'eth' ? 'hash' : 'signature'} below:
                </p>

                <input
                  type="text"
                  value={txHash}
                  onChange={e => { setTxHash(e.target.value); setError(''); }}
                  placeholder={chainCfg.placeholder}
                  style={{
                    width: '100%', boxSizing: 'border-box',
                    padding: '12px 14px', marginBottom: 12,
                    fontSize: 12, fontFamily: 'monospace', letterSpacing: '0.03em',
                    background: 'rgba(255,255,255,0.04)',
                    border: `1px solid ${error ? 'rgba(220,80,80,0.5)' : 'rgba(255,255,255,0.12)'}`,
                    color: '#fff', outline: 'none', borderRadius: 3,
                  }}
                />

                {error && (
                  <div style={{
                    display: 'flex', alignItems: 'flex-start', gap: 8,
                    padding: '10px 14px', marginBottom: 12,
                    background: 'rgba(220,60,60,0.08)', border: '1px solid rgba(220,60,60,0.2)',
                    borderRadius: 3,
                  }}>
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
                      <circle cx="7" cy="7" r="6" stroke="rgba(220,80,80,0.7)" strokeWidth="1.3"/>
                      <path d="M7 4v3.5M7 9.5v.5" stroke="rgba(220,80,80,0.8)" strokeWidth="1.3" strokeLinecap="round"/>
                    </svg>
                    <p style={{ fontSize: 12, color: 'rgba(220,100,100,0.9)', lineHeight: 1.55, margin: 0 }}>{error}</p>
                  </div>
                )}

                <button
                  className="verify-btn"
                  onClick={() => handleVerify()}
                  disabled={verifying || walletStatus !== 'idle' || !txHash.trim()}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    width: '100%', padding: '13px 0',
                    fontSize: 12, letterSpacing: '0.2em', textTransform: 'uppercase',
                    color: '#fff', background: 'transparent',
                    border: '1px solid rgba(255,255,255,0.2)',
                    cursor: verifying || walletStatus !== 'idle' || !txHash.trim() ? 'not-allowed' : 'pointer',
                    fontFamily: 'inherit', fontWeight: 600,
                    opacity: verifying || walletStatus !== 'idle' || !txHash.trim() ? 0.3 : 1,
                    transition: 'opacity 0.15s',
                    borderRadius: 3,
                  }}
                >
                  {verifying && walletStatus === 'idle' ? (
                    <>
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ animation: 'spin 0.9s linear infinite' }}>
                        <circle cx="7" cy="7" r="5.5" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5"/>
                        <path d="M7 1.5A5.5 5.5 0 0112.5 7" stroke="#fff" strokeWidth="1.5" strokeLinecap="round"/>
                      </svg>
                      Verifying on-chain…
                    </>
                  ) : (
                    <>
                      Verify Payment
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                        <path d="M2 6h8M6 2l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </>
                  )}
                </button>

                {txHash.trim() && walletStatus === 'idle' && (
                  <a
                    href={chainCfg.explorer(txHash.trim())}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 5,
                      marginTop: 12, fontSize: 11, color: 'rgba(255,255,255,0.28)',
                      textDecoration: 'none', letterSpacing: '0.08em',
                    }}
                  >
                    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                      <path d="M5 2H2a1 1 0 00-1 1v7a1 1 0 001 1h7a1 1 0 001-1V7M8 1h3m0 0v3m0-3L5 7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    View on {chainCfg.explorerName}
                  </a>
                )}
              </div>

              {/* Disclaimer */}
              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.15)', lineHeight: 1.65, paddingLeft: 14, borderLeft: '1px solid rgba(255,255,255,0.07)' }}>
                Biomarker testing is for informational and research purposes only. VRIL Labs is not a medical provider. Crypto payments are non-refundable once confirmed on-chain.
              </p>

            </div>
          </div>
        </main>

        <style>{`
          @keyframes spin { to { transform: rotate(360deg); } }
        `}</style>
      </div>
    </>
  );
}

const card = {
  border: '1px solid rgba(255,255,255,0.09)',
  background: 'rgba(255,255,255,0.02)',
  padding: '24px 26px',
  borderRadius: 4,
};

const eyebrow = {
  fontSize: 10,
  letterSpacing: '0.35em',
  textTransform: 'uppercase',
  color: 'rgba(255,255,255,0.28)',
  marginBottom: 16,
};
