import crypto from 'crypto';

export default function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { discordId } = req.body;
  if (!discordId) return res.status(400).json({ error: 'Missing discordId' });

  const apiKey   = process.env.MOONPAY_API_KEY;
  const secret   = process.env.MOONPAY_SECRET_KEY;
  const baseUrl  = process.env.MOONPAY_WIDGET_URL || 'https://buy.moonpay.com';

  if (!apiKey || !secret) {
    return res.status(503).json({ error: 'MoonPay not configured' });
  }

  // Build the unsigned checkout URL
  const params = new URLSearchParams({
    apiKey,
    currencyCode:          'usdc',           // default currency
    baseCurrencyAmount:    '199',
    baseCurrencyCode:      'usd',
    externalTransactionId: discordId,        // ties payment to Discord user
    redirectURL:           `${process.env.NEXTAUTH_URL}/lab/order/success`,
  });

  const unsignedUrl = `${baseUrl}?${params.toString()}`;

  // MoonPay requires the query string to be HMAC-SHA256 signed
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`?${params.toString()}`)
    .digest('base64');

  const signedUrl = `${unsignedUrl}&signature=${encodeURIComponent(signature)}`;

  return res.status(200).json({ url: signedUrl });
}
