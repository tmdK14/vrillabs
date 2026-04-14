'use strict';

const https      = require('https');
const crypto     = require('crypto');
const db         = require('../db');
const { pool }   = db;
let solanaWeb3 = null;

function getSolanaWeb3() {
  if (solanaWeb3) return solanaWeb3;

  try {
    solanaWeb3 = require('@solana/web3.js');
    return solanaWeb3;
  } catch (error) {
    error.statusCode = 503;
    error.message = 'Solana transaction building is temporarily unavailable';
    throw error;
  }
}

// ─── Solana program IDs ───────────────────────────────────────────────────────
const TOKEN_PROGRAM_ID_STR = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const ASSOC_TOKEN_PROG_STR = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJe1bea';

// Reverse-lookup by symbol → mint address
const SPL_MINTS = {
  usdc: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  usdt: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
};

// Derive associated token address without @solana/spl-token
function getATA(PublicKey, mint, owner) {
  const tokenProgramId = new PublicKey(TOKEN_PROGRAM_ID_STR);
  const assocTokenProgramId = new PublicKey(ASSOC_TOKEN_PROG_STR);
  const [address] = PublicKey.findProgramAddressSync(
    [owner.toBuffer(), tokenProgramId.toBuffer(), mint.toBuffer()],
    assocTokenProgramId,
  );
  return address;
}

// ─── HTTP helper ──────────────────────────────────────────────────────────────

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'vrillabs/1.0' } }, (res) => {
      let raw = '';
      res.on('data', chunk => { raw += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(raw)); }
        catch { reject(new Error('Invalid JSON')); }
      });
    }).on('error', reject);
  });
}

// ─── Constants ─────────────────────────────────────────────────────────────────

const REQUIRED_USD   = 49;
const TOLERANCE_USD  = 3;   // allow $3 under to cover minor fee fluctuations
const MIN_USD        = REQUIRED_USD - TOLERANCE_USD;
const PRICE_TTL_MS   = 60_000;

// ERC-20 token contracts (Ethereum mainnet, lowercase)
const ETH_TOKENS = {
  '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48': { symbol: 'USDC', decimals: 6 },
  '0xdac17f958d2ee523a2206206994597c13d831ec7': { symbol: 'USDT', decimals: 6 },
};
const ERC20_TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

// SPL token mints (Solana mainnet)
const SOL_TOKENS = {
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v': { symbol: 'USDC', decimals: 6 },
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB': { symbol: 'USDT', decimals: 6 },
};

// ─── Price cache ──────────────────────────────────────────────────────────────

const _priceCache = {};

function cachePrice(asset, price, ts = Date.now()) {
  _priceCache[asset] = { price, ts };
  return _priceCache[asset];
}

async function getUsdPriceData(asset, { allowStale = false } = {}) {
  const now = Date.now();
  if (_priceCache[asset]?.ts && now - _priceCache[asset].ts < PRICE_TTL_MS) {
    return { ..._priceCache[asset], stale: false };
  }

  // 1. Binance
  try {
    const sym  = asset === 'ethereum' ? 'ETHUSDT' : 'SOLUSDT';
    const data = await httpsGet(`https://api.binance.com/api/v3/ticker/price?symbol=${sym}`);
    const p    = parseFloat(data.price);
    if (p > 0) return { ...cachePrice(asset, p, now), stale: false };
  } catch {}

  // 2. Kraken
  try {
    const pair = asset === 'ethereum' ? 'ETHUSD' : 'SOLUSD';
    const data = await httpsGet(`https://api.kraken.com/0/public/Ticker?pair=${pair}`);
    const result = data?.result;
    const keys = result ? Object.keys(result) : [];
    const key  = keys.find((entry) => entry.toUpperCase().includes(pair)) || keys.at(0);
    const p    = key ? parseFloat(result[key]?.c?.[0]) : 0;
    if (p > 0) return { ...cachePrice(asset, p, now), stale: false };
  } catch {}

  // 3. CoinPaprika
  try {
    const id   = asset === 'ethereum' ? 'eth-ethereum' : 'sol-solana';
    const data = await httpsGet(`https://api.coinpaprika.com/v1/tickers/${id}?quotes=USD`);
    const p    = data?.quotes?.USD?.price;
    if (p > 0) return { ...cachePrice(asset, p, now), stale: false };
  } catch {}

  if (allowStale && _priceCache[asset]?.price) {
    return { ..._priceCache[asset], stale: true };
  }

  throw new Error(`Could not fetch ${asset} price`);
}

// ─── Ethereum JSON-RPC helpers ────────────────────────────────────────────────
// Primary: Etherscan proxy (API key set on Railway).
// Fallbacks: three public JSON-RPC nodes in case Etherscan is unreachable.

const ETH_RPC_FALLBACKS = [
  'https://eth.llamarpc.com',
  'https://cloudflare-eth.com',
  'https://rpc.ankr.com/eth',
];

async function ethJsonRpc(endpoint, method, params) {
  const r = await fetch(endpoint, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!r.ok) throw new Error('RPC_ERROR');
  const { result, error } = await r.json();
  if (error) throw new Error('RPC_ERROR');
  return result ?? null;
}

async function ethRpcCall(method, params) {
  // 1. Try Etherscan proxy first (authenticated, higher limits)
  const key = process.env.ETHERSCAN_API_KEY;
  if (key) {
    try {
      const etherscanMethod = method === 'eth_getTransactionByHash'
        ? 'eth_getTransactionByHash'
        : 'eth_getTransactionReceipt';
      const url = new URL('https://api.etherscan.io/api');
      url.searchParams.set('module',  'proxy');
      url.searchParams.set('action',  etherscanMethod);
      url.searchParams.set('txhash',  params[0]);
      url.searchParams.set('apikey',  key);
      const r = await fetch(url.toString());
      if (r.ok) {
        const data = await r.json();
        // Proxy responses are JSON-RPC style (result field), not status/message
        if (data.result !== undefined) return data.result ?? null;
      }
    } catch {}
  }

  // 2. Fall back to public JSON-RPC nodes
  for (const endpoint of ETH_RPC_FALLBACKS) {
    try {
      return await ethJsonRpc(endpoint, method, params);
    } catch {}
  }
  throw new Error('Ethereum verification is temporarily unavailable');
}

// ─── ETH chain verification ────────────────────────────────────────────────────

async function verifyEthTx(txHash, ourWallet) {
  const wallet = ourWallet.toLowerCase();

  // ETH transactions can take minutes to mine.
  // Poll via direct JSON-RPC (no API key / no Etherscan rate limits).
  // Retry up to 10 times with 6 s gaps (60 s total).
  const MAX_ATTEMPTS = 10;
  const DELAY_MS     = 6_000;

  let tx = null, receipt = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      [tx, receipt] = await Promise.all([
        ethRpcCall('eth_getTransactionByHash',  [txHash]),
        ethRpcCall('eth_getTransactionReceipt', [txHash]),
      ]);
    } catch (err) {
      // All RPC endpoints failed — surface immediately, no point retrying
      throw new Error('Ethereum verification is temporarily unavailable');
    }

    if (tx?.hash && receipt) break;

    if (attempt < MAX_ATTEMPTS) await new Promise(res => setTimeout(res, DELAY_MS));
  }

  if (!tx || !tx.hash) throw new Error('Transaction not found on Ethereum — please wait for it to be mined and try again');
  if (!receipt)         throw new Error('Transaction not yet confirmed — please wait a moment and try again');
  if (receipt.status !== '0x1') throw new Error('Transaction failed or was reverted');

  // ── Native ETH transfer ──────────────────────────────────────────────────────
  if (tx.to?.toLowerCase() === wallet) {
    const ethAmount = parseInt(tx.value, 16) / 1e18;
    if (ethAmount > 0) {
      const { price: ethPrice } = await getUsdPriceData('ethereum');
      const amountUsd  = ethAmount * ethPrice;
      if (amountUsd < MIN_USD) {
        throw new Error(`Amount too low: sent $${amountUsd.toFixed(2)} — minimum is $${REQUIRED_USD}`);
      }
      return { chain: 'eth', token: 'eth', amount: ethAmount, amountUsd };
    }
  }

  // ── ERC-20 token transfer ─────────────────────────────────────────────────────
  for (const log of (receipt.logs || [])) {
    if (log.topics[0]?.toLowerCase() !== ERC20_TRANSFER_TOPIC) continue;
    const tokenInfo = ETH_TOKENS[log.address?.toLowerCase()];
    if (!tokenInfo) continue;
    if (!Array.isArray(log.topics) || typeof log.topics[2] !== 'string' || log.topics[2].length < 66) continue;

    // topics[2] is the `to` address left-padded to 32 bytes → extract last 40 hex chars
    const toAddr = '0x' + log.topics[2].slice(26).toLowerCase();
    if (toAddr !== wallet) continue;

    const amount    = parseInt(log.data, 16) / Math.pow(10, tokenInfo.decimals);
    const amountUsd = amount; // USDC/USDT are $1 pegged

    if (amountUsd < MIN_USD) {
      throw new Error(`Amount too low: sent ${amount.toFixed(2)} ${tokenInfo.symbol} — minimum is $${REQUIRED_USD}`);
    }
    return { chain: 'eth', token: tokenInfo.symbol.toLowerCase(), amount, amountUsd };
  }

  throw new Error(`No valid payment found in this transaction. Make sure you sent USDC, USDT, or ETH to the VRIL wallet.`);
}

// ─── SOL chain verification ───────────────────────────────────────────────────

async function verifySolTx(signature, ourWallet) {
  const rpc = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';

  // The wallet resolves the signature as soon as the tx hits `confirmed`.
  // Without an explicit commitment Solana defaults to `finalized` (32 more
  // slots, 30-60 s) and returns null in the interim — hence "not found".
  // We retry up to 8 times with 4 s gaps (32 s total) so transient indexing
  // lag is also covered.
  let result = null;
  const MAX_ATTEMPTS = 8;
  const DELAY_MS     = 4_000;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const r = await fetch(rpc, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getTransaction',
        params: [
          signature,
          {
            encoding:                       'jsonParsed',
            commitment:                     'confirmed',
            maxSupportedTransactionVersion: 0,
          },
        ],
      }),
    });

    if (!r.ok) throw new Error('Solana verification is temporarily unavailable');
    const body = await r.json();
    if (body.error) throw new Error('Solana verification is temporarily unavailable');

    if (body.result) { result = body.result; break; }

    // Not indexed yet — wait before retrying (skip wait on last attempt)
    if (attempt < MAX_ATTEMPTS) await new Promise(res => setTimeout(res, DELAY_MS));
  }

  if (!result) throw new Error('Transaction not found on Solana — please wait a moment and try again');
  if (result.meta?.err) throw new Error('Transaction failed on Solana');

  const meta     = result.meta;
  const message  = result.transaction?.message;
  // Account keys can be strings (legacy) or objects with .pubkey (versioned)
  const accounts = (message?.accountKeys || []).map(k => (typeof k === 'string' ? k : k.pubkey));

  // ── Native SOL transfer ───────────────────────────────────────────────────────
  const ourIdx = accounts.indexOf(ourWallet);
  if (ourIdx !== -1) {
    const pre       = meta.preBalances[ourIdx]  ?? 0;
    const post      = meta.postBalances[ourIdx] ?? 0;
    const lamports  = post - pre;
    if (lamports > 0) {
      const solAmount  = lamports / 1e9;
      const { price: solPrice } = await getUsdPriceData('solana');
      const amountUsd  = solAmount * solPrice;
      if (amountUsd >= MIN_USD) {
        return { chain: 'sol', token: 'sol', amount: solAmount, amountUsd };
      }
      // Don't throw yet — maybe there's also a token transfer; fall through
    }
  }

  // ── SPL token transfer ────────────────────────────────────────────────────────
  for (const post of (meta.postTokenBalances || [])) {
    const tokenInfo = SOL_TOKENS[post.mint];
    if (!tokenInfo) continue;
    if (post.owner !== ourWallet) continue;

    const pre      = meta.preTokenBalances?.find(p => p.accountIndex === post.accountIndex);
    const preAmt   = pre?.uiTokenAmount?.uiAmount ?? 0;
    const postAmt  = post.uiTokenAmount?.uiAmount ?? 0;
    const received = postAmt - preAmt;

    if (received <= 0) continue;

    const amountUsd = received; // USDC/USDT $1 peg
    if (amountUsd < MIN_USD) {
      throw new Error(`Amount too low: sent ${received.toFixed(2)} ${tokenInfo.symbol} — minimum is $${REQUIRED_USD}`);
    }
    return { chain: 'sol', token: tokenInfo.symbol.toLowerCase(), amount: received, amountUsd };
  }

  throw new Error(`No valid payment found in this transaction. Make sure you sent USDC, USDT, or SOL to the VRIL wallet.`);
}

// ─── Route handlers ───────────────────────────────────────────────────────────

/**
 * GET /payment/prices
 * Returns current ETH and SOL prices for frontend amount display.
 */
async function getPrices(req, res) {
  const [eth, sol] = await Promise.allSettled([
    getUsdPriceData('ethereum', { allowStale: true }),
    getUsdPriceData('solana', { allowStale: true }),
  ]);
  res.json({
    eth:         eth.status === 'fulfilled'  ? eth.value.price : null,
    ethStale:    eth.status === 'fulfilled'  ? eth.value.stale : true,
    sol:         sol.status === 'fulfilled'  ? sol.value.price : null,
    solStale:    sol.status === 'fulfilled'  ? sol.value.stale : true,
    requiredUsd: REQUIRED_USD,
  });
}

/**
 * GET /payment/access/:userKey
 * Returns { hasAccess, hasInitialTest } — mirrors the old orders/access endpoint.
 */
async function checkAccess(req, res) {
  const discordId = req.auth?.discordId || null;
  const email = req.auth?.email || null;

  const { rows: payRows } = await db.query(
    `SELECT id FROM crypto_payments
     WHERE (($1::text IS NOT NULL AND discord_id = $1) OR ($2::text IS NOT NULL AND email = $2))
       AND status = 'confirmed'
     LIMIT 1`,
    [discordId, email]
  );
  const hasAccess = payRows.length > 0;

  let hasInitialTest = false;
  if (hasAccess) {
    const { rows: testRows } = await db.query(
      `SELECT id FROM biohacker_analyses
       WHERE (($1::text IS NOT NULL AND discord_id = $1) OR ($2::text IS NOT NULL AND email = $2))
         AND prior_analysis_id IS NULL
       LIMIT 1`,
      [discordId, email]
    );
    hasInitialTest = testRows.length > 0;
  }

  res.json({ hasAccess, hasInitialTest });
}

/**
 * POST /payment/verify  (requires authenticated user token)
 * Body: { txHash, chain: 'eth'|'sol' }
 * Identity is taken from the verified JWT — never from the request body.
 * Verifies the on-chain transaction and records payment.
 */
async function verifyPayment(req, res) {
  const txHash = String(req.body?.txHash || '').trim();
  const chain = req.body?.chain;
  const discordId = req.auth?.discordId || null;
  const email = req.auth?.email || null;

  if (!txHash || !chain) {
    return res.status(400).json({ error: 'txHash and chain are required' });
  }
  if (!['eth', 'sol'].includes(chain)) {
    return res.status(400).json({ error: 'chain must be "eth" or "sol"' });
  }
  // ── Reject already-used tx hashes (prevents replay / double-spend) ──────────
  const ourWallet = chain === 'eth'
    ? process.env.ETH_WALLET
    : process.env.SOL_WALLET;

  if (!ourWallet) {
    return res.status(500).json({ error: `${chain.toUpperCase()}_WALLET not configured` });
  }

  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock(hashtext($1))', [txHash]);

    const { rows: existing } = await client.query(
      'SELECT id FROM crypto_payments WHERE tx_hash = $1',
      [txHash]
    );
    if (existing.length > 0) {
      return res.status(409).json({ error: 'This transaction has already been used.' });
    }

    const payment = chain === 'eth'
      ? await verifyEthTx(txHash, ourWallet)
      : await verifySolTx(txHash, ourWallet);

    await client.query(
      `INSERT INTO crypto_payments
         (discord_id, email, chain, token, tx_hash, amount, amount_usd, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'confirmed')`,
      [
        discordId,
        email,
        payment.chain,
        payment.token,
        txHash,
        payment.amount,
        payment.amountUsd,
      ]
    );

    return res.status(200).json({
      ok:        true,
      chain:     payment.chain,
      token:     payment.token,
      amount:    payment.amount,
      amountUsd: payment.amountUsd,
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'This transaction has already been used.' });
    }
    const message = err?.message || 'Payment verification failed';
    return res.status(/temporarily unavailable/i.test(message) ? 503 : 400).json({ error: message });
  } finally {
    try {
      await client.query('SELECT pg_advisory_unlock(hashtext($1))', [txHash]);
    } catch {}
    client.release();
  }
}

/**
 * POST /payment/build-sol-tx  (requires authenticated user token)
 * Body: { token: 'sol'|'usdc'|'usdt', userPubkey: string }
 *
 * Builds a Solana transaction on the server (recipient & amount are server-
 * controlled) and returns the base64-serialised, unsigned transaction so the
 * frontend wallet (Phantom) can sign & send it without any user-supplied
 * amount or address.  Security: backend still independently verifies the
 * resulting on-chain transaction via /payment/verify before granting access.
 */
async function buildSolTx(req, res) {
  const { token, userPubkey } = req.body;
  const tokenLower = (token || '').toLowerCase();

  if (!['sol', 'usdc', 'usdt'].includes(tokenLower)) {
    return res.status(400).json({ error: 'token must be sol, usdc, or usdt' });
  }
  if (!userPubkey || typeof userPubkey !== 'string') {
    return res.status(400).json({ error: 'userPubkey is required' });
  }

  const ourWallet = process.env.SOL_WALLET;
  if (!ourWallet) {
    return res.status(500).json({ error: 'SOL_WALLET not configured' });
  }

  let Connection;
  let PublicKey;
  let SystemProgram;
  let Transaction;
  let TransactionInstruction;
  let LAMPORTS_PER_SOL;
  try {
    ({
      Connection,
      PublicKey,
      SystemProgram,
      Transaction,
      TransactionInstruction,
      LAMPORTS_PER_SOL,
    } = getSolanaWeb3());
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message || 'Solana transaction building is temporarily unavailable' });
  }
  const TOKEN_PROGRAM_ID = new PublicKey(TOKEN_PROGRAM_ID_STR);
  const ASSOC_TOKEN_PROG = new PublicKey(ASSOC_TOKEN_PROG_STR);

  let payer, recipient;
  try {
    payer     = new PublicKey(userPubkey);
    recipient = new PublicKey(ourWallet);
  } catch {
    return res.status(400).json({ error: 'Invalid userPubkey' });
  }

  const rpc        = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
  const connection = new Connection(rpc, 'confirmed');

  const { blockhash, lastValidBlockHeight } =
    await connection.getLatestBlockhash('confirmed');

  const tx = new Transaction({ recentBlockhash: blockhash, feePayer: payer });

  if (tokenLower === 'sol') {
    // Native SOL: amount derived server-side from live price
    const { price: solPrice } = await getUsdPriceData('solana', { allowStale: true });
    const lamports = Math.ceil((REQUIRED_USD / solPrice) * LAMPORTS_PER_SOL);
    tx.add(
      SystemProgram.transfer({ fromPubkey: payer, toPubkey: recipient, lamports }),
    );
  } else {
    // SPL token (USDC / USDT): exactly $49 in atomic units (6 decimals)
    const mint   = new PublicKey(SPL_MINTS[tokenLower]);
    const amount = BigInt(REQUIRED_USD * 1_000_000); // 49_000_000

    const fromATA = getATA(PublicKey, mint, payer);
    const toATA   = getATA(PublicKey, mint, recipient);

    // If recipient ATA doesn't exist yet, include a create instruction so
    // the user's wallet funds the rent (~0.002 SOL, standard practice).
    const toATAInfo = await connection.getAccountInfo(toATA);
    if (!toATAInfo) {
      tx.add(new TransactionInstruction({
        keys: [
          { pubkey: payer,                                                          isSigner: true,  isWritable: true  },
          { pubkey: toATA,                                                          isSigner: false, isWritable: true  },
          { pubkey: recipient,                                                      isSigner: false, isWritable: false },
          { pubkey: mint,                                                           isSigner: false, isWritable: false },
          { pubkey: new PublicKey('11111111111111111111111111111111'),               isSigner: false, isWritable: false },
          { pubkey: TOKEN_PROGRAM_ID,                                               isSigner: false, isWritable: false },
        ],
        programId: ASSOC_TOKEN_PROG,
        data: Buffer.alloc(0),
      }));
    }

    // Raw SPL Transfer (instruction index 3 + u64 LE amount)
    const ixData = Buffer.alloc(9);
    ixData.writeUInt8(3, 0);
    ixData.writeBigUInt64LE(amount, 1);

    tx.add(new TransactionInstruction({
      keys: [
        { pubkey: fromATA, isSigner: false, isWritable: true  },
        { pubkey: toATA,   isSigner: false, isWritable: true  },
        { pubkey: payer,   isSigner: true,  isWritable: false },
      ],
      programId: TOKEN_PROGRAM_ID,
      data: ixData,
    }));
  }

  const serialized = tx.serialize({ requireAllSignatures: false });
  return res.json({
    tx:                   serialized.toString('base64'),
    lastValidBlockHeight,
  });
}

/**
 * GET /admin/payments
 * Lists all confirmed crypto payments (admin only).
 */
async function listPayments(req, res) {
  const { rows } = await db.query(
    `SELECT * FROM crypto_payments ORDER BY created_at DESC LIMIT 200`
  );
  res.json(rows);
}

/**
 * POST /admin/grant-access
 * Body: { email }
 * Manually grants paid access to a user by email without requiring a crypto tx.
 */
async function grantAccess(req, res) {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email is required' });
  }

  // Check if already has access
  const { rows: existing } = await db.query(
    `SELECT id FROM crypto_payments WHERE email = $1 AND status = 'confirmed' LIMIT 1`,
    [email],
  );
  if (existing.length > 0) {
    return res.status(409).json({ error: 'User already has access' });
  }

  const { rows } = await db.query(
    `INSERT INTO crypto_payments
       (email, chain, token, tx_hash, amount, amount_usd, status)
     VALUES ($1, 'manual', 'manual', $2, 0, 0, 'confirmed')
     RETURNING *`,
    [email, `admin_grant_${crypto.randomUUID()}`],
  );

  return res.status(201).json({ ok: true, payment: rows[0] });
}

/**
 * DELETE /admin/revoke-access
 * Body: { id }
 * Revokes a manually-granted access row (manual grants only — crypto txs are immutable).
 */
async function revokeAccess(req, res) {
  const id = String(req.body?.id || '').trim();
  if (!id) return res.status(400).json({ error: 'id is required' });

  const { rowCount } = await db.query(
    `DELETE FROM crypto_payments WHERE id = $1 AND chain = 'manual'`,
    [id],
  );
  if (rowCount === 0) {
    return res.status(404).json({ error: 'Manual grant not found (crypto payments cannot be deleted)' });
  }
  return res.json({ ok: true });
}

module.exports = { getPrices, checkAccess, verifyPayment, buildSolTx, listPayments, grantAccess, revokeAccess };
