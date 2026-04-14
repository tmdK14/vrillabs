import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useState, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Navbar from '../../components/Navbar';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const ETH_WALLET = process.env.NEXT_PUBLIC_ETH_WALLET || '';
const SOL_WALLET = process.env.NEXT_PUBLIC_SOL_WALLET || '';

const CHAINS = {
  eth: {
    label:   'Ethereum',
    tokens:  ['USDC', 'USDT', 'ETH'],
    wallet:  ETH_WALLET,
    native:  'ETH',
    explorer: (tx) => `https://etherscan.io/tx/${tx}`,
    placeholder: '0x...',
  },
  sol: {
    label:   'Solana',
    tokens:  ['USDC', 'USDT', 'SOL'],
    wallet:  SOL_WALLET,
    native:  'SOL',
    explorer: (tx) => `https://solscan.io/tx/${tx}`,
    placeholder: 'Signature...',
  },
};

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

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }
  return (
    <button onClick={copy} style={s.copyBtn}>
      {copied ? '✓ Copied' : 'Copy'}
    </button>
  );
}

export default function CheckoutPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [chain, setChain]       = useState('eth');
  const [prices, setPrices]     = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [secsAgo, setSecsAgo]   = useState(0);
  const [txHash, setTxHash]     = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError]       = useState('');
  const [success, setSuccess]   = useState(false);

  const chainCfg = CHAINS[chain];

  // Auth gate
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/auth');
  }, [status, router]);

  // Already paid → dashboard
  useEffect(() => {
    if (!session) return;
    const userKey = session.user?.discordId || session.user?.email;
    if (!userKey) return;
    fetch(`${API}/payment/access/${encodeURIComponent(userKey)}`)
      .then(r => r.json())
      .then(data => { if (data.hasAccess) router.replace('/lab/dashboard'); })
      .catch(() => {});
  }, [session]);

  // Fetch live prices with 30-second refresh
  useEffect(() => {
    function fetchPrices() {
      fetch(`${API}/payment/prices`)
        .then(r => r.json())
        .then(data => { setPrices(data); setLastUpdated(Date.now()); })
        .catch(() => {});
    }
    fetchPrices();
    const interval = setInterval(fetchPrices, 30_000);
    return () => clearInterval(interval);
  }, []);

  // Tick "X s ago" counter every second
  useEffect(() => {
    if (!lastUpdated) return;
    setSecsAgo(0);
    const tick = setInterval(() => {
      setSecsAgo(Math.round((Date.now() - lastUpdated) / 1000));
    }, 1000);
    return () => clearInterval(tick);
  }, [lastUpdated]);

  async function handleVerify() {
    const hash = txHash.trim();
    if (!hash) { setError('Paste your transaction hash first.'); return; }
    setVerifying(true);
    setError('');

    try {
      const res = await fetch(`${API}/payment/verify`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          txHash:     hash,
          chain,
          discord_id: session?.user?.discordId || null,
          email:      session?.user?.email      || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Verification failed. Please try again.');
      } else {
        setSuccess(true);
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setVerifying(false);
    }
  }

  if (status === 'loading' || status === 'unauthenticated') {
    return (
      <div style={{ minHeight: '100vh', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'rgba(255,255,255,0.2)', fontSize: 12, letterSpacing: '0.2em' }}>Loading…</p>
      </div>
    );
  }

  // Native token amount at current price (only when price is available)
  const chainPrice = prices ? (chain === 'eth' ? prices.eth : prices.sol) : null;
  const nativeAmt  = chainPrice ? (49 / chainPrice).toFixed(4) : null;

  return (
    <>
      <Head>
        <title>Checkout — VRIL Labs</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/logo.png" />
        <style>{`
          @keyframes vril-pulse {
            0%   { opacity: 1; transform: scale(1.8); background: rgba(255,255,255,0.9); }
            100% { opacity: 0.55; transform: scale(1); background: rgba(255,255,255,0.35); }
          }
        `}</style>
      </Head>

      <div style={s.root}>
        <Navbar />

        <main style={s.main}>
          <Link href="/lab/order" style={s.back}>← Back</Link>

          {success ? (
            /* ── Success ──────────────────────────────────────────────── */
            <div style={s.successWrap}>
              <div style={s.successCard}>
                <p style={s.eyebrow}>Access Unlocked</p>
                <h2 style={s.successTitle}>Payment confirmed.</h2>
                <p style={s.successDesc}>
                  Your Biomarkers & Precision Medicine test is now active.
                </p>
                <Link href="/lab/order" style={s.successCta}>Begin Test →</Link>
              </div>
            </div>
          ) : (
            /* ── Two-column ───────────────────────────────────────────── */
            <div style={s.grid}>

              {/* ── Left: Order summary ───────────────────────────────── */}
              <div style={s.card}>
                <p style={s.label}>Order Summary</p>

                <div style={s.chipRow}>
                  {['Thyroid','Metabolic','Lipids','CBC','Hormones','Inflammation','Vitamins','Liver/Kidney'].map(c => (
                    <span key={c} style={s.chip}>{c}</span>
                  ))}
                </div>

                <div style={s.divider} />
                <p style={s.productName}>Biomarkers & Precision Medicine</p>
                <p style={s.productDesc}>
                  ~32 precision biomarkers across 8 panels. Comprehensive health report,
                  personalised optimisation protocol, plus 4 complimentary follow-ups over 12 months.
                </p>
                <div style={s.divider} />

                <div style={s.lineItem}>
                  <span style={s.lineLabel}>Biomarkers & Precision Medicine</span>
                  <span style={s.linePrice}>$49</span>
                </div>
                <div style={s.divider} />
                <div style={{ ...s.lineItem, marginBottom: 0 }}>
                  <span style={{ ...s.lineLabel, fontWeight: 700, color: '#fff' }}>Total</span>
                  <span style={{ ...s.linePrice, fontSize: 22, fontWeight: 700 }}>$49</span>
                </div>

                <div style={s.divider} />
                <p style={s.label}>What's included</p>
                <ul style={s.includesList}>
                  {INCLUDES.map(item => (
                    <li key={item.label} style={s.includesItem}>
                      <span style={s.dot} />
                      <span>
                        <span style={{ color: 'rgba(255,255,255,0.7)', fontWeight: 500 }}>{item.label}</span>
                        <span style={{ color: 'rgba(255,255,255,0.3)' }}> — {item.sub}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* ── Right: Payment ────────────────────────────────────── */}
              <div style={s.payColumn}>

                {/* Chain selector */}
                <div style={s.card}>
                  <p style={s.label}>Select Network</p>
                  <div style={s.chainRow}>
                    {Object.entries(CHAINS).map(([key, cfg]) => (
                      <button
                        key={key}
                        onClick={() => { setChain(key); setError(''); setTxHash(''); }}
                        style={{ ...s.chainBtn, ...(chain === key ? s.chainBtnActive : {}) }}
                      >
                        {cfg.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Send to */}
                <div style={s.card}>
                  <p style={s.label}>Send to this wallet</p>

                  {chainCfg.wallet ? (
                    <>
                      <div style={s.walletRow}>
                        <span style={s.walletAddr}>{chainCfg.wallet}</span>
                        <CopyButton text={chainCfg.wallet} />
                      </div>

                      <div style={s.divider} />
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                        <p style={{ ...s.label, marginBottom: 0 }}>Send exactly this amount</p>
                        {lastUpdated && (
                          <span style={s.priceAge}>
                            <span style={{
                              ...s.pulseDot,
                              animation: secsAgo < 3 ? 'vril-pulse 0.8s ease-out' : 'none',
                            }} />
                            {secsAgo < 5 ? 'just now' : `${secsAgo}s ago`}
                          </span>
                        )}
                      </div>
                      <div style={s.tokenGrid}>
                        {chainCfg.tokens.map(t => {
                          const isNative  = t === chainCfg.native;
                          const sendAmt   = isNative
                            ? (nativeAmt ? nativeAmt : null)
                            : '49.00';
                          const sendLabel = sendAmt ? `${sendAmt} ${t}` : '…';
                          return (
                            <div key={t} style={s.tokenCard}>
                              <div>
                                <span style={s.tokenName}>{t}</span>
                                {isNative && chainPrice && (
                                  <span style={{ ...s.tokenSub, marginLeft: 6 }}>
                                    1 {t} = ${chainPrice.toLocaleString()}
                                  </span>
                                )}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span style={s.tokenAmt}>{sendLabel}</span>
                                {sendAmt && (
                                  <CopyButton text={sendAmt} />
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div style={s.divider} />
                      <p style={{ ...s.hint, color: 'rgba(255,255,255,0.25)' }}>
                        Copy the exact amount, send to the wallet above, then paste
                        your transaction hash below. Payments under $46 will be rejected.
                      </p>
                    </>
                  ) : (
                    <p style={s.hint}>Wallet address not configured. Contact support.</p>
                  )}
                </div>

                {/* Verify tx */}
                <div style={s.card}>
                  <p style={s.label}>Confirm Payment</p>

                  <input
                    type="text"
                    value={txHash}
                    onChange={e => { setTxHash(e.target.value); setError(''); }}
                    placeholder={chainCfg.placeholder}
                    style={s.input}
                  />

                  {error && <p style={s.errText}>{error}</p>}

                  <button
                    onClick={handleVerify}
                    disabled={verifying || !txHash.trim()}
                    style={{ ...s.verifyBtn, opacity: (verifying || !txHash.trim()) ? 0.4 : 1 }}
                  >
                    {verifying ? 'Verifying on-chain…' : 'Verify Payment'}
                  </button>

                  {txHash.trim() && (
                    <a
                      href={chainCfg.explorer(txHash.trim())}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={s.explorerLink}
                    >
                      View on {chain === 'eth' ? 'Etherscan' : 'Solscan'} →
                    </a>
                  )}
                </div>

                <p style={s.disclaimer}>
                  Biomarker testing is for informational and research purposes only.
                  VRIL Labs is not a medical provider. Crypto payments are non-refundable.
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
  card: {
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'rgba(255,255,255,0.02)',
    padding: '24px 28px',
    marginBottom: 0,
  },
  label: {
    fontSize: 10,
    letterSpacing: '0.35em',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.3)',
    marginBottom: 16,
  },
  divider: {
    borderTop: '1px solid rgba(255,255,255,0.07)',
    margin: '20px 0',
  },
  chipRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 0,
  },
  chip: {
    fontSize: 10,
    padding: '4px 10px',
    border: '1px solid rgba(255,255,255,0.12)',
    color: 'rgba(255,255,255,0.45)',
    background: 'rgba(255,255,255,0.03)',
    letterSpacing: '0.06em',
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
  dot: {
    width: 4,
    height: 4,
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.2)',
    flexShrink: 0,
    marginTop: 6,
  },
  // ── Pay column ──
  payColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  chainRow: {
    display: 'flex',
    gap: 8,
  },
  chainBtn: {
    flex: 1,
    padding: '10px 0',
    fontSize: 12,
    letterSpacing: '0.15em',
    textTransform: 'uppercase',
    background: 'transparent',
    border: '1px solid rgba(255,255,255,0.12)',
    color: 'rgba(255,255,255,0.35)',
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all 0.15s',
  },
  chainBtnActive: {
    background: '#fff',
    color: '#000',
    border: '1px solid #fff',
    fontWeight: 600,
  },
  walletRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.08)',
    padding: '10px 14px',
  },
  walletAddr: {
    flex: 1,
    fontSize: 11,
    fontFamily: 'monospace',
    color: 'rgba(255,255,255,0.7)',
    wordBreak: 'break-all',
    letterSpacing: '0.04em',
  },
  copyBtn: {
    flexShrink: 0,
    fontSize: 10,
    letterSpacing: '0.15em',
    textTransform: 'uppercase',
    padding: '5px 12px',
    background: 'transparent',
    border: '1px solid rgba(255,255,255,0.15)',
    color: 'rgba(255,255,255,0.4)',
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  tokenGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  tokenCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 14px',
    border: '1px solid rgba(255,255,255,0.07)',
    background: 'rgba(255,255,255,0.02)',
  },
  tokenName: {
    fontSize: 12,
    fontWeight: 600,
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: '0.08em',
  },
  tokenAmt: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#fff',
  },
  tokenSub: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.3)',
  },
  input: {
    width: '100%',
    padding: '11px 14px',
    fontSize: 12,
    fontFamily: 'monospace',
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.12)',
    color: '#fff',
    outline: 'none',
    boxSizing: 'border-box',
    marginBottom: 12,
    letterSpacing: '0.04em',
  },
  verifyBtn: {
    display: 'block',
    width: '100%',
    padding: '13px 0',
    fontSize: 12,
    letterSpacing: '0.2em',
    textTransform: 'uppercase',
    color: '#000',
    background: '#fff',
    border: 'none',
    cursor: 'pointer',
    fontFamily: 'inherit',
    fontWeight: 600,
    transition: 'opacity 0.15s',
  },
  explorerLink: {
    display: 'inline-block',
    marginTop: 12,
    fontSize: 11,
    color: 'rgba(255,255,255,0.3)',
    textDecoration: 'underline',
    letterSpacing: '0.1em',
  },
  hint: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.2)',
    lineHeight: 1.6,
  },
  errText: {
    fontSize: 12,
    color: '#e05050',
    marginBottom: 12,
    lineHeight: 1.5,
  },
  disclaimer: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.15)',
    lineHeight: 1.6,
    borderLeft: '1px solid rgba(255,255,255,0.08)',
    paddingLeft: 14,
  },
  // ── Price freshness indicator ──
  priceAge: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 10,
    letterSpacing: '0.1em',
    color: 'rgba(255,255,255,0.2)',
    fontFamily: 'monospace',
  },
  pulseDot: {
    display: 'inline-block',
    width: 5,
    height: 5,
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.35)',
    flexShrink: 0,
  },
  // ── Success ──
  successWrap: { maxWidth: 480 },
  successCard: {
    border: '1px solid rgba(255,255,255,0.12)',
    background: 'rgba(255,255,255,0.02)',
    padding: '36px 32px',
  },
  eyebrow: {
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
