/**
 * POST /api/auth/send-otp
 * Body: { email }
 *
 * Generates a 6-digit OTP, stores it in the DB via the Express API,
 * and sends it to the user's email via Resend.
 */

import crypto from 'crypto';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);
const API    = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

function generateOTP() {
  return String(crypto.randomInt(100000, 1000000));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!process.env.INTERNAL_API_SECRET || !process.env.RESEND_API_KEY) {
    return res.status(500).json({ error: 'OTP service is not configured.' });
  }

  const email = (req.body?.email || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Valid email is required.' });
  }

  const otp = generateOTP();

  // Store OTP in DB (10-minute expiry)
  try {
    const r = await fetch(`${API}/auth/otp`, {
      method:  'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-api-secret': process.env.INTERNAL_API_SECRET || '',
      },
      body:    JSON.stringify({ email, otp }),
    });
    if (!r.ok) throw new Error('DB store failed');
  } catch (err) {
    console.error('[send-otp] DB error:', err.message);
    return res.status(500).json({ error: 'Failed to generate code. Try again.' });
  }

  // Send email via Resend
  try {
    await resend.emails.send({
      from:    'VRIL Labs <support@vrillabs.com>',
      to:      email,
      subject: `${otp} — Your VRIL Labs access code`,
      html: `
        <div style="background:#000;color:#fff;font-family:monospace;padding:40px;max-width:480px;margin:0 auto">
          <p style="font-size:11px;letter-spacing:0.3em;text-transform:uppercase;color:rgba(255,255,255,0.35);margin:0 0 24px">
            VRIL Labs
          </p>
          <p style="font-size:14px;color:rgba(255,255,255,0.5);margin:0 0 32px;line-height:1.6">
            Your one-time access code for the lab:
          </p>
          <p style="font-size:48px;font-weight:bold;letter-spacing:0.15em;color:#fff;margin:0 0 32px">
            ${otp}
          </p>
          <p style="font-size:12px;color:rgba(255,255,255,0.25);margin:0 0 8px">
            This code expires in 10 minutes.
          </p>
          <p style="font-size:11px;color:rgba(255,255,255,0.15);margin:0">
            If you didn't request this, ignore this email.
          </p>
        </div>
      `,
    });
  } catch (err) {
    console.error('[send-otp] Resend error:', err.message);
    return res.status(500).json({ error: 'Failed to send email. Try again.' });
  }

  return res.status(200).json({ ok: true });
}
