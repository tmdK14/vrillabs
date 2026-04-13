import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useState, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Navbar from '../../components/Navbar';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

// ── USDC transfer calldata encoding ──────────────────────────────────────────

function encodeUSDCTransfer(toAddress, amount) {
  const selector    = 'a9059cbb';
  const paddedTo    = toAddress.toLowerCase().replace('0x', '').padStart(64, '0');
  const paddedAmount = BigInt(amount).toString(16).padStart(64, '0');
  return '0x' + selector + paddedTo + paddedAmount;
}

// ── Access polling ────────────────────────────────────────────────────────────

async function pollAccess(userKey, maxAttempts = 12, intervalMs = 5000) {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const res  = await fetch(`${API}/orders/access/${encodeURIComponent(userKey)}`);
      const data = await res.json();
      if (data.hasAccess) return true;
    } catch (_) {
      // swallow network errors — keep polling
    }
    if (i < maxAttempts - 1) {
      await new Promise(r => setTimeout(r, intervalMs));
    }
  }
  return false;
}

// ── PrivyPaySection ───────────────────────────────────────────────────────────

function PrivyPaySection({ orderId, sessionEmail, onSuccess, onError }) {
  const appId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;
  const [privy, setPrivy]       = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [chain, setChain]       = useState('eth'); // 'eth' | 'sol'

  useEffect(() => {
    if (!appId) return;
    import('@privy-io/react-auth')
      .then(mod => setPrivy({
        Provider:              mod.PrivyProvider,
        usePrivy:              mod.usePrivy,
        useSendTransaction:    mod.useSendTransaction,
        useSolanaWallets:      mod.useSolanaWallets,
      }))
      .catch(() => setLoadError(true));
  }, [appId]);

  if (!appId || loadError) {
    return (
      <div style={styles.methodComingSoon}>
        <p style={styles.methodComingSoonText}>Crypto wallet payment — coming soon</p>
      </div>
    );
  }

  if (!privy) return <p style={styles.hint}>Loading wallet…</p>;

  const { Provider, usePrivy, useSendTransaction, useSolanaWallets } = privy;
  const ethWallet = process.env.NEXT_PUBLIC_VRIL_ETH_WALLET || process.env.NEXT_PUBLIC_VRIL_WALLET_ADDRESS;
  const solWallet = process.env.NEXT_PUBLIC_VRIL_SOL_WALLET;

  return (
    <div>
      {/* Chain selector */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {[
          { key: 'eth', label: 'Ethereum (USDC)', available: !!ethWallet },
          { key: 'sol', label: 'Solana (USDC)',   available: !!solWallet },
        ].map(({ key, label, available }) => (
          <button
            key={key}
            type="button"
            onClick={() => available && setChain(key)}
            style={{
              fontSize: 11, letterSpacing: '0.15em', textTransform: 'uppercase',
              padding: '6px 14px',
              borderBottom: `2px solid ${chain === key ? '#fff' : 'rgba(255,255,255,0.1)'}`,
              color: chain === key ? '#fff' : available ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.15)',
              cursor: available ? 'pointer' : 'not-allowed',
              background: 'transparent', border: 'none',
              borderBottom: `2px solid ${chain === key ? '#fff' : 'rgba(255,255,255,0.1)'}`,
            }}
          >
            {label}{!available ? ' — soon' : ''}
          </button>
        ))}
      </div>

      <Provider appId={appId} config={{ loginMethods: ['wallet', 'email'] }}>
        <PrivyPayInner
          orderId={orderId}
          chain={chain}
          sessionEmail={sessionEmail}
          ethWallet={ethWallet}
          solWallet={solWallet}
          usePrivy={usePrivy}
          useSendTransaction={useSendTransaction}
          useSolanaWallets={useSolanaWallets}
          onSuccess={onSuccess}
          onError={onError}
        />
      </Provider>
    </div>
  );
}

function PrivyPayInner({ orderId, chain, sessionEmail, ethWallet, solWallet, usePrivy, useSendTransaction, useSolanaWallets, onSuccess, onError }) {
  const { ready, authenticated, login, logout, getAccessToken, user } = usePrivy();

  // If Privy session belongs to a different account, clear it
  useEffect(() => {
    if (!authenticated) return;
    const privyEmail = user?.email?.address;
    if (sessionEmail && privyEmail && privyEmail !== sessionEmail) {
      logout();
    }
  }, [authenticated, user]); // eslint-disable-line react-hooks/exhaustive-deps
  const { sendTransaction }    = useSendTransaction();
  const { wallets: solWallets } = useSolanaWallets();

  const [step, setStep]    = useState('idle');
  const [errorMsg, setErr] = useState('');

  const usdcAmount = 99_000_000; // 99 USDC, 6 decimals

  async function confirmOrder(txHash) {
    const privyToken = await getAccessToken().catch(() => null);
    const res = await fetch(`${API}/orders/${orderId}/confirm-privy`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ txHash, ...(privyToken && { privyToken }) }),
    });
    if (!res.ok) throw new Error('Failed to confirm order.');
  }

  async function payEth() {
    if (!ethWallet) { setErr('ETH wallet not configured.'); return; }
    const calldata = encodeUSDCTransfer(ethWallet, usdcAmount);
    const txResult = await sendTransaction({
      to:   '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // USDC mainnet
      data: calldata,
    });
    const txHash = txResult?.hash || txResult?.transactionHash || txResult;
    if (!txHash) throw new Error('No transaction hash returned.');
    return txHash;
  }

  async function paySol() {
    if (!solWallet) { setErr('SOL wallet not configured.'); return; }
    const wallet = solWallets?.[0];
    if (!wallet) throw new Error('No Solana wallet connected. Please connect a Solana wallet.');

    // Dynamically load Solana libs
    const [web3, spl] = await Promise.all([
      import('@solana/web3.js'),
      import('@solana/spl-token'),
    ]);

    const connection   = new web3.Connection(
      process.env.NEXT_PUBLIC_SOLANA_RPC || web3.clusterApiUrl('mainnet-beta'),
      'confirmed'
    );
    const USDC_MINT    = new web3.PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
    const senderPubkey = new web3.PublicKey(wallet.address);
    const receiverPubkey = new web3.PublicKey(solWallet);

    const senderATA   = await spl.getAssociatedTokenAddress(USDC_MINT, senderPubkey);
    const receiverATA = await spl.getAssociatedTokenAddress(USDC_MINT, receiverPubkey);

    const tx = new web3.Transaction().add(
      spl.createTransferInstruction(senderATA, receiverATA, senderPubkey, usdcAmount)
    );
    tx.feePayer = senderPubkey;
    tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

    const { signature } = await wallet.sendTransaction(tx, connection);
    return signature;
  }

  async function handlePay() {
    setErr('');
    if (!authenticated) {
      setStep('connecting');
      try { await login(); } catch (_) {}
      setStep('idle'); // re-enable button; user clicks Pay once more after login
      return;
    }
    try {
      setStep('sending');
      const txHash = chain === 'sol' ? await paySol() : await payEth();
      setStep('confirming');
      await confirmOrder(txHash);
      setStep('done');
      onSuccess();
    } catch (err) {
      setErr(err.message || 'Payment failed.');
      setStep('idle');
      onError(err.message);
    }
  }

  const labels = {
    idle:        `Pay 99 USDC (${chain === 'sol' ? 'Solana' : 'Ethereum'})`,
    connecting:  'Connecting wallet…',
    sending:     'Confirm in wallet…',
    confirming:  'Recording payment…',
    done:        'Payment confirmed',
  };

  return (
    <div>
      <button
        onClick={handlePay}
        disabled={step !== 'idle' || !ready}
        style={{
          ...styles.payBtn,
          opacity: (step !== 'idle' || !ready) ? 0.5 : 1,
          cursor:  (step !== 'idle' || !ready) ? 'not-allowed' : 'pointer',
        }}
      >
        {labels[step] || labels.idle}
      </button>
      {authenticated && step === 'idle' && (
        <p style={styles.hint}>Logged in — click Pay to send payment.</p>
      )}
      {!authenticated && step === 'idle' && (
        <p style={styles.hint}>You'll be prompted to log in first, then confirm payment.</p>
      )}
      {errorMsg && <p style={styles.errorText}>{errorMsg}</p>}
    </div>
  );
}

// ── PollSection ───────────────────────────────────────────────────────────────

function PollSection({ orderId, userKey, onSuccess }) {
  const [polling, setPolling] = useState(false);
  const [result, setResult]   = useState(null); // null | 'success' | 'timeout'

  async function handlePolling() {
    setPolling(true);
    setResult(null);
    const found = await pollAccess(userKey);
    setPolling(false);
    setResult(found ? 'success' : 'timeout');
    if (found) onSuccess();
  }

  if (result === 'success') return null; // parent will show success panel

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
    if (status === 'unauthenticated') {
      router.replace('/auth');
    }
  }, [status, router]);

  // Redirect to dashboard if user already paid — they can't buy again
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

    const discordId = session.user?.discordId || null;
    const email     = session.user?.email     || null;

    fetch(`${API}/orders/create`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ discord_id: discordId, email }),
    })
      .then(r => r.json())
      .then(data => {
        if (data.id) setOrderId(data.id);
        else setOrderErr('Failed to create order. Please refresh.');
      })
      .catch(() => setOrderErr('Network error. Please refresh.'));
  }, [session]);

  const userKey = session?.user?.discordId || session?.user?.email || '';

  const moonpayKey   = process.env.NEXT_PUBLIC_MOONPAY_KEY;
  const vrilWallet   = process.env.NEXT_PUBLIC_VRIL_WALLET_ADDRESS;
  const paydropUrl   = process.env.NEXT_PUBLIC_PAYDROP_URL;

  const moonpayWidgetUrl = orderId && moonpayKey && vrilWallet
    ? `https://buy.moonpay.com?apiKey=${moonpayKey}&walletAddress=${vrilWallet}&currencyCode=usdc&baseCurrencyAmount=99&externalTransactionId=${orderId}`
    : null;

  const paydropRedirectUrl = orderId && paydropUrl
    ? `${paydropUrl}?orderId=${orderId}&amount=99&currency=USD`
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

          {/* ── Error state ───────────────────────────────── */}
          {orderErr && (
            <p style={styles.errorText}>{orderErr}</p>
          )}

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

          {/* ── Payment methods ───────────────────────────── */}
          {!success && orderId && (
            <div style={styles.methods}>

              {/* Method 1 — Privy crypto wallet */}
              <div style={styles.methodCard}>
                <div style={styles.methodHeader}>
                  <span style={styles.methodNum}>01</span>
                  <div>
                    <p style={styles.methodTitle}>Crypto Wallet</p>
                    <p style={styles.methodDesc}>Pay 99 USDC via your connected wallet (Privy)</p>
                  </div>
                </div>
                <div style={styles.methodBody}>
                  <PrivyPaySection
                    orderId={orderId}
                    sessionEmail={session?.user?.email || ''}
                    onSuccess={() => setSuccess(true)}
                    onError={() => {}}
                  />
                </div>
              </div>

              {/* Method 2 — MoonPay */}
              <div style={styles.methodCard}>
                <div style={styles.methodHeader}>
                  <span style={styles.methodNum}>02</span>
                  <div>
                    <p style={styles.methodTitle}>Card → Crypto (MoonPay)</p>
                    <p style={styles.methodDesc}>Buy USDC with your debit / credit card</p>
                  </div>
                </div>
                <div style={styles.methodBody}>
                  {moonpayWidgetUrl ? (
                    <>
                      <a
                        href={moonpayWidgetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={styles.payBtn}
                      >
                        Pay with MoonPay →
                      </a>
                      <PollSection
                        orderId={orderId}
                        userKey={userKey}
                        onSuccess={() => setSuccess(true)}
                      />
                    </>
                  ) : (
                    <div style={styles.methodComingSoon}>
                      <p style={styles.methodComingSoonText}>MoonPay — coming soon</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Method 3 — PayDrop */}
              <div style={styles.methodCard}>
                <div style={styles.methodHeader}>
                  <span style={styles.methodNum}>03</span>
                  <div>
                    <p style={styles.methodTitle}>PayDrop</p>
                    <p style={styles.methodDesc}>Pay via PayDrop checkout</p>
                  </div>
                </div>
                <div style={styles.methodBody}>
                  {paydropRedirectUrl ? (
                    <>
                      <a
                        href={paydropRedirectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={styles.payBtn}
                      >
                        Pay with PayDrop →
                      </a>
                      <PollSection
                        orderId={orderId}
                        userKey={userKey}
                        onSuccess={() => setSuccess(true)}
                      />
                    </>
                  ) : (
                    <div style={styles.methodComingSoon}>
                      <p style={styles.methodComingSoonText}>PayDrop — coming soon</p>
                    </div>
                  )}
                </div>
              </div>

            </div>
          )}

          {/* Order ID reference */}
          {orderId && !success && (
            <p style={styles.orderId}>
              Order ref: <span style={{ fontFamily: 'monospace' }}>{orderId}</span>
            </p>
          )}

          {/* Disclaimer */}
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

// ── Inline styles (VRIL aesthetic) ────────────────────────────────────────────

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
    maxWidth: 640,
  },
  back: {
    display: 'inline-block',
    fontSize: 11,
    letterSpacing: '0.25em',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.25)',
    textDecoration: 'none',
    marginBottom: 40,
    transition: 'color 0.2s',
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
  methods: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    marginBottom: 32,
  },
  methodCard: {
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'rgba(255,255,255,0.02)',
    padding: '20px 24px',
  },
  methodHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 16,
    marginBottom: 16,
  },
  methodNum: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: 'rgba(255,255,255,0.2)',
    letterSpacing: '0.1em',
    paddingTop: 2,
    flexShrink: 0,
  },
  methodTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 3,
  },
  methodDesc: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.3)',
    lineHeight: 1.5,
  },
  methodBody: {
    paddingLeft: 32,
  },
  methodComingSoon: {
    padding: '10px 0',
  },
  methodComingSoonText: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.2)',
    letterSpacing: '0.15em',
    textTransform: 'uppercase',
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
    transition: 'border-color 0.2s, background 0.2s',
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
    transition: 'border-color 0.2s',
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
    transition: 'border-color 0.2s',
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
