const db             = require('../db');
const storage        = require('../services/storageService');
const { assignRole } = require('../services/discordService');
const { auditLog }   = require('../middleware/auditLog');
const archiver       = require('archiver');
const { createClient } = require('@supabase/supabase-js');

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'bloodwork-uploads';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateId(id, res) {
  if (!UUID_RE.test(id)) {
    res.status(400).json({ error: 'Invalid submission ID format' });
    return false;
  }
  return true;
}

/**
 * GET /admin/submissions
 */
async function listSubmissions(req, res) {
  const { rows } = await db.query(
    `SELECT id, discord_id, file_name, status, created_at, reviewed_at
     FROM bloodwork_submissions
     ORDER BY created_at DESC`
  );
  await auditLog('admin_list_submissions', null, { ip: req.ip, count: rows.length });
  return res.json(rows);
}

/**
 * GET /admin/submission/:id/view-url
 */
async function getViewUrl(req, res) {
  const { id } = req.params;
  if (!validateId(id, res)) return;

  const { rows } = await db.query(
    `SELECT file_url, discord_id FROM bloodwork_submissions WHERE id = $1`,
    [id]
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'Submission not found' });
  }

  try {
    const url = await storage.getSignedViewUrl(rows[0].file_url);
    await auditLog('admin_view_url', rows[0].discord_id, { submission_id: id, ip: req.ip });
    return res.json({ url });
  } catch (err) {
    console.error('[getViewUrl] Storage error');
    return res.status(500).json({ error: 'Could not generate view URL' });
  }
}

/**
 * POST /admin/approve/:id
 */
async function approveSubmission(req, res) {
  const { id } = req.params;
  if (!validateId(id, res)) return;

  const { rows } = await db.query(
    `UPDATE bloodwork_submissions
     SET status = 'approved', reviewed_at = NOW()
     WHERE id = $1 AND status = 'pending'
     RETURNING id, discord_id, status, reviewed_at`,
    [id]
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'Submission not found or already reviewed' });
  }

  const submission = rows[0];
  await auditLog('admin_approve', submission.discord_id, { submission_id: id, ip: req.ip });

  try {
    await assignRole(submission.discord_id);
  } catch (err) {
    console.error('[approveSubmission] Discord role assignment failed');
    return res.json({
      ...submission,
      discord_warning: 'Role assignment failed. Please assign manually.',
    });
  }

  return res.json(submission);
}

/**
 * POST /admin/reject/:id
 */
async function rejectSubmission(req, res) {
  const { id } = req.params;
  if (!validateId(id, res)) return;

  const { rows } = await db.query(
    `UPDATE bloodwork_submissions
     SET status = 'rejected', reviewed_at = NOW()
     WHERE id = $1 AND status = 'pending'
     RETURNING id, discord_id, status, reviewed_at`,
    [id]
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'Submission not found or already reviewed' });
  }

  await auditLog('admin_reject', rows[0].discord_id, { submission_id: id, ip: req.ip });
  return res.json(rows[0]);
}

/**
 * GET /admin/download-all
 * Streams a ZIP archive containing every bloodwork file in the bucket.
 */
async function downloadAll(req, res) {
  const { rows } = await db.query(
    `SELECT id, file_url, file_name, discord_id, created_at
     FROM bloodwork_submissions
     ORDER BY created_at DESC`
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'No submissions found.' });
  }

  const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  const date = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="vril-bloodwork-${date}.zip"`);

  const archive = archiver('zip', { zlib: { level: 6 } });
  archive.on('error', (err) => {
    console.error('[downloadAll] Archive error:', err.message);
    if (!res.headersSent) res.status(500).end();
  });
  archive.pipe(res);

  // Download files in parallel (bounded concurrency) so the zip streams
  // continuously; serial downloads were taking ~1-2s per file and hitting
  // proxy idle timeouts on large buckets.
  const CONCURRENCY = 8;
  let cursor = 0;

  async function worker() {
    while (cursor < rows.length) {
      const sub = rows[cursor++];
      try {
        const { data, error } = await supabase.storage.from(BUCKET).download(sub.file_url);
        if (error || !data) { console.warn('[downloadAll] Skipping', sub.id, error?.message); continue; }

        const ext      = (sub.file_url || '').split('.').pop() || 'bin';
        const safeName = sub.file_name
          ? sub.file_name.replace(/[^a-zA-Z0-9._-]/g, '_')
          : `${sub.id}.${ext}`;
        const entryName = `${sub.id.slice(0, 8)}_${safeName}`;

        const buf = Buffer.from(await data.arrayBuffer());
        archive.append(buf, { name: entryName });
      } catch (err) {
        console.warn('[downloadAll] Failed to fetch', sub.id, err.message);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  await auditLog('admin_download_all', null, { ip: req.ip, count: rows.length });
  archive.finalize();
}

/**
 * POST /admin/delete
 * Body: { ids: string[] }
 * Deletes submissions (DB rows + Supabase files) by ID.
 */
async function deleteSubmissions(req, res) {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
  if (ids.length === 0) return res.status(400).json({ error: 'No IDs provided.' });
  if (!ids.every(id => UUID_RE.test(id))) return res.status(400).json({ error: 'Invalid ID format.' });

  // Fetch file paths before deleting rows
  const placeholders = ids.map((_, i) => `$${i + 1}`).join(', ');
  const { rows } = await db.query(
    `SELECT id, file_url, discord_id FROM bloodwork_submissions WHERE id IN (${placeholders})`,
    ids
  );

  if (rows.length === 0) return res.status(404).json({ error: 'No matching submissions found.' });

  const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  // Delete storage files (best-effort — don't fail if missing)
  const paths = rows.map(r => r.file_url).filter(Boolean);
  if (paths.length) {
    const { error } = await supabase.storage.from(BUCKET).remove(paths);
    if (error) console.warn('[deleteSubmissions] Storage removal partial error:', error.message);
  }

  // Delete DB rows (cascade removes analyses too)
  await db.query(
    `DELETE FROM bloodwork_submissions WHERE id IN (${placeholders})`,
    ids
  );

  await auditLog('admin_delete', null, { ip: req.ip, ids, count: rows.length });
  return res.json({ deleted: rows.length });
}

// ─── Biohacker admin ──────────────────────────────────────────────────────────

/**
 * GET /admin/biohacker
 */
async function listBiohackerAnalyses(req, res) {
  const { rows } = await db.query(
    `SELECT id, discord_id, email, status, health_score, biological_age_estimate,
            input_file_path, pdf_file_path, created_at, completed_at
     FROM biohacker_analyses
     ORDER BY created_at DESC`
  );
  await auditLog('admin_list_biohacker', null, { ip: req.ip, count: rows.length });
  return res.json(rows);
}

/**
 * GET /admin/biohacker/:id/input-url
 */
async function getBiohackerInputUrl(req, res) {
  const { id } = req.params;
  if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid ID format' });

  const { rows } = await db.query(
    `SELECT input_file_path FROM biohacker_analyses WHERE id = $1`,
    [id]
  );
  if (rows.length === 0 || !rows[0].input_file_path) {
    return res.status(404).json({ error: 'Input file not found' });
  }

  try {
    const url = await storage.getSignedViewUrl(rows[0].input_file_path);
    await auditLog('admin_biohacker_input_url', null, { analysis_id: id, ip: req.ip });
    return res.json({ url });
  } catch (err) {
    return res.status(500).json({ error: 'Could not generate URL' });
  }
}

/**
 * GET /admin/biohacker/:id/pdf-url
 */
async function getBiohackerPdfUrl(req, res) {
  const { id } = req.params;
  if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid ID format' });

  const { rows } = await db.query(
    `SELECT pdf_file_path FROM biohacker_analyses WHERE id = $1`,
    [id]
  );
  if (rows.length === 0 || !rows[0].pdf_file_path) {
    return res.status(404).json({ error: 'PDF not found' });
  }

  try {
    const url = await storage.getSignedViewUrl(rows[0].pdf_file_path, 3600);
    await auditLog('admin_biohacker_pdf_url', null, { analysis_id: id, ip: req.ip });
    return res.json({ url });
  } catch (err) {
    return res.status(500).json({ error: 'Could not generate URL' });
  }
}

/**
 * POST /admin/biohacker/delete
 * Body: { ids: string[] }
 */
async function deleteBiohackerAnalyses(req, res) {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
  if (ids.length === 0) return res.status(400).json({ error: 'No IDs provided.' });
  if (!ids.every(id => UUID_RE.test(id))) return res.status(400).json({ error: 'Invalid ID format.' });

  const placeholders = ids.map((_, i) => `$${i + 1}`).join(', ');
  const { rows } = await db.query(
    `SELECT id, input_file_path, pdf_file_path FROM biohacker_analyses WHERE id IN (${placeholders})`,
    ids
  );

  if (rows.length === 0) return res.status(404).json({ error: 'No matching analyses found.' });

  const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  // Delete storage files (best-effort)
  const paths = rows.flatMap(r => [r.input_file_path, r.pdf_file_path]).filter(Boolean);
  if (paths.length) {
    const { error } = await supabase.storage.from(BUCKET).remove(paths);
    if (error) console.warn('[deleteBiohacker] Storage partial error:', error.message);
  }

  await db.query(
    `DELETE FROM biohacker_analyses WHERE id IN (${placeholders})`,
    ids
  );

  await auditLog('admin_biohacker_delete', null, { ip: req.ip, ids, count: rows.length });
  return res.json({ deleted: rows.length });
}

module.exports = {
  listSubmissions, getViewUrl, approveSubmission, rejectSubmission, downloadAll, deleteSubmissions,
  listBiohackerAnalyses, getBiohackerInputUrl, getBiohackerPdfUrl, deleteBiohackerAnalyses,
};
