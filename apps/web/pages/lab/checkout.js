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

// ── @solana/web3.js loader ────────────────────────────────────────────────────
// Instead of relying on webpack to bundle @solana/web3.js (which breaks in
// monorepo builds on Vercel), we serve the official IIFE build from /public
// and inject it as a plain <script> tag on first use. Zero webpack involvement.
let _solanaWeb3Promise = null;
function loadSolanaWeb3() {
  if (typeof window === 'undefined') return Promise.reject(new Error('SSR'));
  if (window.solanaWeb3) return Promise.resolve(window.solanaWeb3);
  if (_solanaWeb3Promise) return _solanaWeb3Promise;
  _solanaWeb3Promise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/solana-web3.js';
    script.async = true;
    script.onload  = () => resolve(window.solanaWeb3);
    script.onerror = () => reject(new Error('Failed to load Solana SDK'));
    document.head.appendChild(script);
  });
  return _solanaWeb3Promise;
}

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
  const [previewSlide, setPreviewSlide] = useState(0);
  const PREVIEW_COUNT = 2;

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

  // Auto-scroll carousel
  useEffect(() => {
    const t = setInterval(() => setPreviewSlide(s => (s + 1) % PREVIEW_COUNT), 4000);
    return () => clearInterval(t);
  }, []);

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

  // ── Wallet helpers ────────────────────────────────────────────────────────
  // Race any wallet promise against a timeout so the spinner never gets stuck
  function withTimeout(promise, ms, msg) {
    return Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error(msg)), ms)),
    ]);
  }

  // When multiple wallets are installed (e.g. MetaMask + Phantom), the browser
  // exposes window.ethereum.providers[]. Phantom overrides window.ethereum with
  // its own EVM provider which triggers evmAsk and errors out. Pick MetaMask
  // (isMetaMask && !isPhantom) explicitly; fall back gracefully if not found.
  function getEthProvider() {
    if (typeof window === 'undefined') return null;
    const providers = window.ethereum?.providers;
    if (Array.isArray(providers) && providers.length) {
      return providers.find(p => p.isMetaMask && !p.isPhantom)
          ?? providers.find(p => p.isMetaMask)
          ?? providers[0];
    }
    return window.ethereum ?? null;
  }

  // ── ETH wallet payment (MetaMask) ─────────────────────────────────────────
  async function payWithEth(token) {
    const provider = getEthProvider();
    if (!provider) {
      setWalletError('MetaMask not detected. Install MetaMask or paste your tx hash below.');
      return;
    }
    setWalletStatus('connecting');
    setWalletError('');
    setError('');
    try {
      const accounts = await withTimeout(
        provider.request({ method: 'eth_requestAccounts' }),
        30_000,
        'Wallet connection timed out — make sure MetaMask is unlocked and try again.',
      );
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
        hash = await withTimeout(
          provider.request({ method: 'eth_sendTransaction', params: [{ from, to, value: valueHex }] }),
          120_000, 'Transaction request timed out.',
        );
      } else {
        // ERC-20 (USDC or USDT) — exactly $49.00 = 49_000_000 atomic units
        const CONTRACT = token === 'USDC'
          ? '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
          : '0xdAC17F958D2ee523a2206206994597C13D831ec7';
        // ABI-encode transfer(address,uint256)
        const paddedTo  = to.replace('0x', '').toLowerCase().padStart(64, '0');
        const paddedAmt = (49_000_000).toString(16).padStart(64, '0');
        const data      = '0xa9059cbb' + paddedTo + paddedAmt;
        hash = await withTimeout(
          provider.request({ method: 'eth_sendTransaction', params: [{ from, to: CONTRACT, data }] }),
          120_000, 'Transaction request timed out.',
        );
      }

      setWalletStatus('waiting');
      setTxHash(hash);
      await handleVerify(hash);
    } catch (err) {
      const isPhantomBug = /unexpected error/i.test(err?.message || '');
      const msg = err?.code === 4001
        ? 'Transaction cancelled.'
        : isPhantomBug
          ? 'MetaMask connection failed — Phantom may be intercepting it. Open MetaMask directly and approve the connection, then try again.'
          : (err?.message || 'Wallet error — please try again.');
      setWalletError(msg);
      setWalletStatus('idle');
    }
  }

  // ── SOL wallet payment (Phantom) ─────────────────────────────────────────
  async function payWithSol(token) {
    const solProvider = typeof window !== 'undefined'
      ? (window.phantom?.solana?.isPhantom ? window.phantom.solana : window.solana)
      : null;

    if (!solProvider) {
      setWalletError('Phantom not detected. Install Phantom or paste your tx signature below.');
      return;
    }
    setWalletStatus('connecting');
    setWalletError('');
    setError('');
    try {
      // ── Connect ─────────────────────────────────────────────────────────────
      // Phantom's Universal Account feature can cause connect() to trigger an
      // EVM chain-selection dialog (evmAsk) that errors out. Strategy:
      //   1. If already connected, reuse the existing publicKey silently.
      //   2. Try onlyIfTrusted (no popup) — works if the site was connected before.
      //   3. Fall back to full connect() with popup.
      let publicKey = solProvider.publicKey ?? null;

      if (!publicKey) {
        try {
          // Silent reconnect — fails fast if not pre-authorized (no dialog shown)
          const resp = await withTimeout(
            solProvider.connect({ onlyIfTrusted: true }),
            5_000,
            'not_trusted',
          );
          publicKey = resp.publicKey;
        } catch {
          // Not pre-authorized — show the full connect popup
          const resp = await withTimeout(
            solProvider.connect(),
            30_000,
            'Wallet connection timed out — make sure Phantom is unlocked and try again.',
          );
          publicKey = resp.publicKey;
        }
      }

      const userPubkey = publicKey.toString();

      // Build the transaction on the frontend — @solana/web3.js is already
      // bundled in the web package and working. The backend /payment/verify
      // independently checks the on-chain tx so security is unchanged.
      setWalletStatus('sending');

      const {
        Connection, PublicKey, SystemProgram, Transaction,
        TransactionInstruction, LAMPORTS_PER_SOL,
      } = await loadSolanaWeb3();

      if (!SOL_WALLET) throw new Error('Recipient wallet not configured — contact support.');

      const rpc         = `${window.location.origin}/api/solana-rpc`; // proxy avoids browser CORS/403 on mainnet-beta
      const connection  = new Connection(rpc, 'confirmed');
      const payer       = new PublicKey(userPubkey);
      const recipient   = new PublicKey(SOL_WALLET);

      const { blockhash } = await withTimeout(
        connection.getLatestBlockhash('confirmed'),
        15_000,
        'Could not reach Solana RPC — check your connection and try again.',
      );

      const tx = new Transaction({ recentBlockhash: blockhash, feePayer: payer });

      if (token === 'SOL') {
        const solPrice = prices?.sol;
        if (!solPrice) throw new Error('SOL price unavailable — wait for price to load.');
        const lamports = Math.ceil((49 / solPrice) * LAMPORTS_PER_SOL);
        tx.add(SystemProgram.transfer({ fromPubkey: payer, toPubkey: recipient, lamports }));
      } else {
        // USDC / USDT — SPL token transfer
        const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
        const ASSOC_TOKEN_PROG = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJe1bea');
        const SPL_MINTS        = {
          USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
          USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
        };

        const mint = new PublicKey(SPL_MINTS[token]);

        const getATA = (mintPk, ownerPk) => {
          const [addr] = PublicKey.findProgramAddressSync(
            [ownerPk.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mintPk.toBuffer()],
            ASSOC_TOKEN_PROG,
          );
          return addr;
        };

        const fromATA = getATA(mint, payer);
        const toATA   = getATA(mint, recipient);

        // Create recipient ATA if it doesn't exist yet
        const toATAInfo = await connection.getAccountInfo(toATA);
        if (!toATAInfo) {
          tx.add(new TransactionInstruction({
            keys: [
              { pubkey: payer,                                                     isSigner: true,  isWritable: true  },
              { pubkey: toATA,                                                     isSigner: false, isWritable: true  },
              { pubkey: recipient,                                                 isSigner: false, isWritable: false },
              { pubkey: mint,                                                      isSigner: false, isWritable: false },
              { pubkey: new PublicKey('11111111111111111111111111111111'),          isSigner: false, isWritable: false },
              { pubkey: TOKEN_PROGRAM_ID,                                          isSigner: false, isWritable: false },
            ],
            programId: ASSOC_TOKEN_PROG,
            data: Buffer.alloc(0),
          }));
        }

        // Raw SPL Transfer: instruction index 3 + u64 LE amount (49_000_000)
        // writeBigUInt64LE is Node-only — encode manually as two 32-bit LE words
        const ixData = Buffer.alloc(9);
        ixData.writeUInt8(3, 0);
        const splAmount = 49_000_000; // $49 USDC/USDT (6 decimals)
        ixData.writeUInt32LE(splAmount >>> 0, 1); // low 32 bits
        ixData.writeUInt32LE(0,               5); // high 32 bits (fits in u32)
        tx.add(new TransactionInstruction({
          keys: [
            { pubkey: fromATA,  isSigner: false, isWritable: true  },
            { pubkey: toATA,    isSigner: false, isWritable: true  },
            { pubkey: payer,    isSigner: true,  isWritable: false },
          ],
          programId: TOKEN_PROGRAM_ID,
          data: ixData,
        }));
      }

      const { signature } = await withTimeout(
        solProvider.signAndSendTransaction(tx),
        120_000,
        'Transaction request timed out.',
      );

      setWalletStatus('waiting');
      setTxHash(signature);
      await handleVerify(signature);
    } catch (err) {
      const cancelled = err?.code === 4001 || /rejected|cancelled|cancel/i.test(err?.message || '');
      // Phantom throws a generic "Unexpected error" when its multi-chain
      // Universal Account dialog (evmAsk) fails. Give the user actionable steps.
      const isPhantomBug = /unexpected error/i.test(err?.message || '');
      const msg = cancelled
        ? 'Transaction cancelled.'
        : isPhantomBug
          ? 'Phantom connection failed. Open Phantom, make sure it\'s on Solana Mainnet, then try again — or paste your tx signature below.'
          : (err?.message || 'Wallet error — please try again.');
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
              <Link href="/lab/test" style={{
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

          /* ── Layout classes (desktop defaults) ── */
          .co-main      { padding: 108px 32px 96px; }
          .co-back      { margin-bottom: 44px; }
          .co-titlewrap { margin-bottom: 40px; }
          .co-h1        { font-size: 30px; }
          .co-grid      { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,420px); gap: 32px; }

          /* ── Mobile ≤ 640px ── */
          @media (max-width: 640px) {
            .co-main      { padding: 76px 16px 60px; }
            .co-back      { margin-bottom: 20px; }
            .co-titlewrap { margin-bottom: 20px; }
            .co-h1        { font-size: 22px; }
            .co-grid      { grid-template-columns: 1fr; gap: 20px; }
            .chain-card   { height: 80px !important; }
          }
        `}</style>
      </Head>

      <div style={{ minHeight: '100vh', background: '#000', color: '#fff', fontFamily: 'var(--f-sans, system-ui, sans-serif)' }}>
        <Navbar />

        <main className="co-main" style={{ maxWidth: 1080, margin: '0 auto' }}>

          {/* Back */}
          <Link href="/lab" className="co-back" style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase',
            color: 'rgba(255,255,255,0.22)', textDecoration: 'none',
          }}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M8 2L4 6l4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Back
          </Link>

          {/* Page title */}
          <div className="co-titlewrap">
            <p style={{ fontSize: 10, letterSpacing: '0.35em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)', marginBottom: 8 }}>
              Checkout
            </p>
            <h1 className="co-h1" style={{ fontWeight: 700, color: '#fff', letterSpacing: '-0.02em', marginBottom: 0 }}>
              Biomarkers & Precision Medicine
            </h1>
          </div>

          {/* Two-column grid */}
          <div className="co-grid" style={{ alignItems: 'start' }}>

            {/* ── Left: order summary ──────────────────────────────────── */}
            <div>
              {/* What's included + preview */}
              <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
                {/* Text section */}
                <div style={{ padding: '24px 26px 0' }}>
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

                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: 22 }}>
                    <p style={{ fontSize: 10, letterSpacing: '0.28em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.22)', marginBottom: 6 }}>
                      Preview
                    </p>
                    <p style={{ fontSize: 14, fontWeight: 600, color: '#fff', marginBottom: 20 }}>
                      What you'll unlock
                    </p>
                  </div>
                </div>

                {/* ── Preview carousel ─────────────────────────────────── */}
                  <div style={{ padding: '0 16px 16px' }}>
                  <div style={{ position: 'relative' }}>

                    {/* Slide window — crossfade between slides */}
                    <div style={{ border: '2px solid rgba(255,255,255,0.22)', borderRadius: 6, overflow: 'hidden', background: '#0a0a0d', position: 'relative' }}>
                      {[
                        { src: '/preview1.png', alt: 'Dashboard preview' },
                        { src: '/preview2.png', alt: 'Insights preview'  },
                      ].map(({ src, alt }, i) => (
                        <img
                          key={src}
                          src={src}
                          alt={alt}
                          style={{
                            width: '100%', height: 'auto', display: 'block',
                            opacity: previewSlide === i ? 1 : 0,
                            transition: 'opacity 0.6s ease',
                            ...(i === 0 ? {} : { position: 'absolute', top: 0, left: 0 }),
                          }}
                        />
                      ))}
                    </div>

                    {/* Prev arrow */}
                    {previewSlide > 0 && (
                      <button
                        onClick={() => setPreviewSlide(s => s - 1)}
                        style={{
                          position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)',
                          background: 'rgba(0,0,0,0.55)', border: '1px solid rgba(255,255,255,0.12)',
                          borderRadius: '50%', width: 30, height: 30, cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 14,
                        }}
                      >‹</button>
                    )}

                    {/* Next arrow */}
                    {previewSlide < PREVIEW_COUNT - 1 && (
                      <button
                        onClick={() => setPreviewSlide(s => s + 1)}
                        style={{
                          position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
                          background: 'rgba(0,0,0,0.55)', border: '1px solid rgba(255,255,255,0.12)',
                          borderRadius: '50%', width: 30, height: 30, cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 14,
                        }}
                      >›</button>
                    )}

                    {/* Dot indicators */}
                    <div style={{ position: 'absolute', bottom: 10, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 6 }}>
                      {Array.from({ length: PREVIEW_COUNT }, (_, i) => (
                        <button
                          key={i}
                          onClick={() => setPreviewSlide(i)}
                          style={{
                            width: previewSlide === i ? 18 : 6, height: 6,
                            borderRadius: 3, border: 'none', cursor: 'pointer', padding: 0,
                            background: previewSlide === i ? '#34c759' : 'rgba(255,255,255,0.25)',
                            transition: 'width 0.2s, background 0.2s',
                          }}
                        />
                      ))}
                    </div>

                    {/* DEAD CODE BELOW — tablet mockup kept for reference */}
                    {false && <div style={{
                      position: 'relative', zIndex: 1,
                      background: 'linear-gradient(155deg, #2e2e30 0%, #18181a 100%)',
                      borderRadius: 20,
                      padding: '9px 9px 13px',
                      boxShadow: '0 28px 64px rgba(0,0,0,0.72), 0 0 0 1px rgba(255,255,255,0.045), inset 0 1px 0 rgba(255,255,255,0.08)',
                      transform: 'perspective(1000px) rotateX(2deg)',
                    }}>
                      {/* Camera dot */}
                      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 7 }}>
                        <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#0a0a0c', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)' }} />
                      </div>

                      {/* Screen */}
                      <div style={{
                        borderRadius: 11,
                        overflow: 'hidden',
                        aspectRatio: '16/9.6',
                        display: 'flex',
                        flexDirection: 'column',
                        background: '#f2f2f0',
                        userSelect: 'none',
                      }}>
                        {/* Top bar */}
                        <div style={{
                          background: '#0d0d14',
                          padding: '5px 10px',
                          display: 'flex', alignItems: 'center', gap: 6,
                          flexShrink: 0,
                        }}>
                          <span style={{ fontSize: 6.5, fontWeight: 800, color: '#fff', letterSpacing: '0.12em' }}>VRIL</span>
                          <span style={{ fontSize: 5, color: 'rgba(255,255,255,0.28)', marginLeft: 1 }}>Labs</span>
                          <div style={{ flex: 1 }} />
                          {['Overview', 'Bloodwork', 'Protocol', 'Reports'].map((t, i) => (
                            <span key={t} style={{
                              fontSize: 5, color: i === 0 ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.28)',
                              padding: '2px 5px',
                              background: i === 0 ? 'rgba(255,255,255,0.07)' : 'transparent',
                              borderRadius: 3,
                            }}>{t}</span>
                          ))}
                          <div style={{ marginLeft: 6, display: 'flex', alignItems: 'center', gap: 2, padding: '2px 6px', borderRadius: 8, background: 'rgba(52,199,89,0.15)' }}>
                            <div style={{ width: 4, height: 4, borderRadius: '50%', background: '#34c759' }} />
                            <span style={{ fontSize: 4.5, color: '#34c759', fontWeight: 600 }}>Active</span>
                          </div>
                        </div>

                        {/* Body */}
                        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

                          {/* Sidebar */}
                          <div style={{
                            width: 48, background: '#0d0d14', flexShrink: 0,
                            display: 'flex', flexDirection: 'column', paddingTop: 5,
                          }}>
                            {[
                              ['Dashboard', false],
                              ['Heart',     true ],
                              ['Hormones',  false],
                              ['Metabolic', false],
                              ['Thyroid',   false],
                              ['Vitamins',  false],
                              ['Liver',     false],
                            ].map(([label, active]) => (
                              <div key={label} style={{
                                padding: '5px 6px 5px 8px',
                                display: 'flex', alignItems: 'center', gap: 4,
                                background: active ? 'rgba(52,199,89,0.09)' : 'transparent',
                                borderLeft: `2px solid ${active ? '#34c759' : 'transparent'}`,
                              }}>
                                <div style={{
                                  width: 4, height: 4, borderRadius: 1, flexShrink: 0,
                                  background: active ? '#34c759' : 'rgba(255,255,255,0.1)',
                                }} />
                                <span style={{
                                  fontSize: 4.5, whiteSpace: 'nowrap',
                                  color: active ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.22)',
                                }}>{label}</span>
                              </div>
                            ))}
                          </div>

                          {/* Center — body silhouette */}
                          <div style={{ flex: 1, background: '#f7f7f5', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                            {/* Panel header */}
                            <div style={{
                              padding: '6px 10px 5px', flexShrink: 0,
                              borderBottom: '1px solid rgba(0,0,0,0.07)',
                              background: '#fff',
                              display: 'flex', alignItems: 'center',
                            }}>
                              <div>
                                <p style={{ fontSize: 4.5, color: '#bbb', margin: 0, textTransform: 'uppercase', letterSpacing: '0.12em' }}>Heart Health</p>
                                <p style={{ fontSize: 8, fontWeight: 700, color: '#111', margin: 0, letterSpacing: '-0.02em' }}>Cardiovascular</p>
                              </div>
                              <div style={{ marginLeft: 'auto', padding: '2px 7px', borderRadius: 8, background: 'rgba(52,199,89,0.1)', border: '1px solid rgba(52,199,89,0.22)' }}>
                                <span style={{ fontSize: 6, fontWeight: 800, color: '#34c759' }}>A</span>
                                <span style={{ fontSize: 4.5, color: '#34c759', marginLeft: 2 }}>Optimal</span>
                              </div>
                            </div>

                            {/* Silhouette */}
                            <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', position: 'relative' }}>
                              <svg viewBox="0 0 80 150" width={52} height={104}>
                                {/* Head */}
                                <ellipse cx="40" cy="13" rx="10" ry="11" fill="none" stroke="rgba(0,0,0,0.11)" strokeWidth="1.6"/>
                                {/* Neck */}
                                <rect x="36.5" y="23" width="7" height="5" rx="1" fill="none" stroke="rgba(0,0,0,0.1)" strokeWidth="1.3"/>
                                {/* Torso */}
                                <path d="M26 28 C23 31 19 40 18 56 C18 67 20 76 21 80 L59 80 C60 76 62 67 62 56 C61 40 57 31 54 28 Z" fill="none" stroke="rgba(0,0,0,0.11)" strokeWidth="1.5"/>
                                {/* Left arm */}
                                <path d="M26 28 L15 36 L13 58 L18 58 L20 44" fill="none" stroke="rgba(0,0,0,0.1)" strokeWidth="1.3"/>
                                {/* Right arm */}
                                <path d="M54 28 L65 36 L67 58 L62 58 L60 44" fill="none" stroke="rgba(0,0,0,0.1)" strokeWidth="1.3"/>
                                {/* Left leg */}
                                <path d="M21 80 L19 112 L23 112 L29 93 L35 80" fill="none" stroke="rgba(0,0,0,0.1)" strokeWidth="1.3"/>
                                {/* Right leg */}
                                <path d="M59 80 L61 112 L57 112 L51 93 L45 80" fill="none" stroke="rgba(0,0,0,0.1)" strokeWidth="1.3"/>
                                {/* Feet */}
                                <path d="M19 112 L16 118 L27 118 L23 112" fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="1.2"/>
                                <path d="M61 112 L64 118 L53 118 L57 112" fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="1.2"/>
                              </svg>

                              {/* Heart glow */}
                              <div style={{
                                position: 'absolute',
                                top: '34%', left: '50%',
                                transform: 'translate(-50%,-50%)',
                              }}>
                                <div style={{
                                  width: 9, height: 9, borderRadius: '50%',
                                  background: '#34c759',
                                  boxShadow: '0 0 0 4px rgba(52,199,89,0.18), 0 0 14px 5px rgba(52,199,89,0.32)',
                                }} />
                              </div>
                              {/* Secondary markers */}
                              <div style={{ position: 'absolute', top: '50%', left: '46%', width: 5, height: 5, borderRadius: '50%', background: 'rgba(52,199,89,0.35)' }} />
                              <div style={{ position: 'absolute', top: '56%', left: '54%', width: 3, height: 3, borderRadius: '50%', background: 'rgba(52,199,89,0.25)' }} />
                            </div>
                          </div>

                          {/* Right panel — biomarker cards */}
                          <div style={{
                            width: 92, flexShrink: 0,
                            background: '#fff', borderLeft: '1px solid rgba(0,0,0,0.07)',
                            display: 'flex', flexDirection: 'column',
                          }}>
                            <div style={{ padding: '6px 7px 4px', borderBottom: '1px solid rgba(0,0,0,0.06)', flexShrink: 0 }}>
                              <p style={{ fontSize: 4.5, textTransform: 'uppercase', letterSpacing: '0.15em', color: '#bbb', margin: 0 }}>Biomarkers</p>
                            </div>
                            {[
                              { label: 'Biological Age',    val: '28',  unit: 'yrs',   delta: '−4 yrs', trend: [9,7,7,5,5,4,3] },
                              { label: 'Heart Rate',        val: '62',  unit: 'bpm',   delta: 'Optimal', trend: [6,7,5,6,5,5,5] },
                              { label: 'Heart Rate Var.',   val: '71',  unit: 'ms',    delta: '+8 ms',  trend: [3,4,4,5,6,6,8] },
                              { label: 'Testosterone',      val: '742', unit: 'ng/dL', delta: '+62',    trend: [4,4,5,5,6,7,8] },
                              { label: 'Cholesterol Total', val: '168', unit: 'mg/dL', delta: '−12',   trend: [9,8,7,7,6,5,5] },
                            ].map((m, i) => {
                              const pts = m.trend.map((v, x) => `${(x / 6) * 46},${9 - v}`).join(' ');
                              return (
                                <div key={m.label} style={{
                                  padding: '5px 7px',
                                  borderBottom: '1px solid rgba(0,0,0,0.05)',
                                  background: i % 2 === 0 ? '#fff' : '#fbfbfb',
                                }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 1 }}>
                                    <span style={{ fontSize: 4.5, color: '#aaa', letterSpacing: '0.04em' }}>{m.label}</span>
                                    <span style={{ fontSize: 4.5, color: '#34c759', fontWeight: 600 }}>{m.delta}</span>
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                                    <span style={{ fontSize: 9.5, fontWeight: 700, color: '#111', letterSpacing: '-0.02em' }}>{m.val}</span>
                                    <span style={{ fontSize: 4, color: '#ccc', marginLeft: 2, marginBottom: 1 }}>{m.unit}</span>
                                    <svg viewBox={`0 0 46 9`} width={46} height={9} style={{ marginLeft: 'auto', flexShrink: 0 }}>
                                      <polyline points={pts} fill="none" stroke="#34c759" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round"/>
                                    </svg>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Home bar */}
                      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 7 }}>
                        <div style={{ width: 34, height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.16)' }} />
                      </div>
                    </div>}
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
