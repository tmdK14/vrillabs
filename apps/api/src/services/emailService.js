'use strict';

const https = require('https');

/**
 * Send an email via Resend REST API.
 * Uses Node's built-in https — no extra package required.
 *
 * @param {{ to: string, subject: string, html: string }} opts
 * @returns {Promise<void>}
 */
function sendEmail({ to, subject, html }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn('[email] RESEND_API_KEY not set — skipping email to', to);
    return Promise.resolve();
  }

  const body = JSON.stringify({
    from:    'VRIL Labs <support@vrillabs.com>',
    to,
    subject,
    html,
  });

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: 'api.resend.com',
        path:     '/emails',
        method:   'POST',
        headers: {
          'Authorization': `Bearer ${key}`,
          'Content-Type':  'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        res.resume(); // drain
        if (res.statusCode >= 400) {
          reject(new Error(`Resend returned ${res.statusCode}`));
        } else {
          resolve();
        }
      }
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

/**
 * Send a payment confirmation email.
 */
function sendPaymentConfirmation({ to }) {
  return sendEmail({
    to,
    subject: 'Payment confirmed — VRIL Labs',
    html: `
      <div style="background:#000;color:#fff;font-family:monospace;padding:40px;max-width:480px;margin:0 auto">
        <p style="font-size:11px;letter-spacing:0.3em;text-transform:uppercase;color:rgba(255,255,255,0.35);margin:0 0 24px">
          VRIL Labs
        </p>
        <h2 style="font-size:22px;font-weight:bold;color:#fff;margin:0 0 16px;letter-spacing:-0.02em">
          Payment confirmed.
        </h2>
        <p style="font-size:14px;color:rgba(255,255,255,0.5);margin:0 0 24px;line-height:1.6">
          Your order for the <strong style="color:#fff">Biomarkers &amp; Precision Medicine</strong> test has been received.
          Head to the lab to begin your test.
        </p>
        <a href="https://vrillabs.com/lab/order"
           style="display:inline-block;padding:12px 24px;background:#fff;color:#000;font-size:12px;letter-spacing:0.2em;text-transform:uppercase;text-decoration:none;font-weight:bold">
          Begin Test
        </a>
        <p style="font-size:11px;color:rgba(255,255,255,0.2);margin:32px 0 0;line-height:1.6">
          VRIL Labs does not provide medical advice. All analyses are for informational
          and research purposes only. Consult a licensed physician before making any health decisions.
        </p>
      </div>
    `,
  });
}

/**
 * Send an analysis-ready notification email.
 */
function sendAnalysisReady({ to }) {
  return sendEmail({
    to,
    subject: 'Your analysis is ready — VRIL Labs',
    html: `
      <div style="background:#000;color:#fff;font-family:monospace;padding:40px;max-width:480px;margin:0 auto">
        <p style="font-size:11px;letter-spacing:0.3em;text-transform:uppercase;color:rgba(255,255,255,0.35);margin:0 0 24px">
          VRIL Labs
        </p>
        <h2 style="font-size:22px;font-weight:bold;color:#fff;margin:0 0 16px;letter-spacing:-0.02em">
          Your analysis is ready.
        </h2>
        <p style="font-size:14px;color:rgba(255,255,255,0.5);margin:0 0 24px;line-height:1.6">
          Your biomarker analysis has been completed. View your health report and personalised
          optimisation protocol in the lab.
        </p>
        <a href="https://vrillabs.com/lab/dashboard"
           style="display:inline-block;padding:12px 24px;background:#fff;color:#000;font-size:12px;letter-spacing:0.2em;text-transform:uppercase;text-decoration:none;font-weight:bold">
          View Results
        </a>
        <p style="font-size:11px;color:rgba(255,255,255,0.2);margin:32px 0 0;line-height:1.6">
          VRIL Labs does not provide medical advice. All analyses are for informational
          and research purposes only. Consult a licensed physician before making any health decisions.
        </p>
      </div>
    `,
  });
}

module.exports = { sendPaymentConfirmation, sendAnalysisReady };
