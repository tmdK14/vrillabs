const path            = require('path');
const fs              = require('fs');
const os              = require('os');
const db              = require('../db');
const storage         = require('../services/storageService');
const { sendAnalysisReady } = require('../services/emailService'); // eslint-disable-line
const { analyzeBloodwork, analyzeBloodworkFromBuffer, extractBiomarkersFromBuffer, regeneratePeptideStack } = require('../services/analysisService');
const { normalizeBiohackerResult } = require('../utils/biohackerResult');
const ENGINE_DIST = path.join(__dirname, '..', '..', 'vendor', 'vril-biohacker-engine', 'dist');
const { analyzeBiohackerLab }  = require(path.join(ENGINE_DIST, 'index.js'));
const { generateActionPlanPDF } = require(path.join(ENGINE_DIST, 'pdf', 'generate.js'));
const { generateBloodworkPDF }  = require('../services/bloodworkPdf');

// ─── Follow-up interval helper ────────────────────────────────────────────────

/**
 * Derive required follow-up interval (months) from a prior analysis row.
 * Mirrors the client-side logic in dashboard.js.
 */
function getFollowUpMonths(priorRow) {
  const score  = priorRow.health_score ?? 100;
  const result = priorRow.result || {};
  const issues = result.monitoredIssues || [];

  const hasHigh   = issues.some(i => i.priority === 'high');
  const hasMedium = issues.some(i => i.priority === 'medium');

  if (hasHigh   || score < 55) return 3;
  if (hasMedium || score < 70) return 4;
  if (score < 82)              return 6;
  return 12;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getAuthIdentity(req) {
  return {
    discordId: req.auth?.discordId || null,
    email: req.auth?.email || null,
    userKey: req.auth?.discordId || req.auth?.email || null,
  };
}

function assertUuid(value, fieldName) {
  if (!value || !UUID_RE.test(value)) {
    const err = new Error(`Invalid ${fieldName}`);
    err.statusCode = 400;
    throw err;
  }
}

/**
 * Normalize patientContext from a request body. Multipart forms deliver it as a
 * stringified JSON field; JSON bodies deliver it as an object. Either way we
 * return { age, sex, goals[], priorPeptides } or null.
 */
function readPatientContext(body) {
  if (!body) return null;
  const raw = body.patientContext;
  if (!raw) return null;

  let ctx = raw;
  if (typeof raw === 'string') {
    try { ctx = JSON.parse(raw); }
    catch { return null; }
  }
  if (!ctx || typeof ctx !== 'object') return null;

  return {
    age:           ctx.age != null && ctx.age !== '' ? Number(ctx.age) || null : null,
    sex:           typeof ctx.sex === 'string' ? ctx.sex : null,
    goals:         Array.isArray(ctx.goals) ? ctx.goals.filter(Boolean) : [],
    priorPeptides: typeof ctx.priorPeptides === 'string' && ctx.priorPeptides.trim()
      ? ctx.priorPeptides.trim()
      : null,
  };
}

async function getOwnedBiohackerAnalysis(analysisId, auth, columns) {
  const { rows } = await db.query(
    `SELECT ${columns}
     FROM biohacker_analyses
     WHERE id = $1
       AND (($2::text IS NOT NULL AND discord_id = $2) OR ($3::text IS NOT NULL AND email = $3))
     LIMIT 1`,
    [analysisId, auth.discordId, auth.email]
  );

  return rows[0] || null;
}

async function getInitialBiohackerAnalysis(auth) {
  const { rows } = await db.query(
    `SELECT id
     FROM biohacker_analyses
     WHERE (($1::text IS NOT NULL AND discord_id = $1) OR ($2::text IS NOT NULL AND email = $2))
       AND prior_analysis_id IS NULL
     ORDER BY created_at DESC
     LIMIT 1`,
    [auth.discordId, auth.email]
  );

  return rows[0] || null;
}

async function buildBiohackerContext({ auth, patientContext, priorAnalysisId }) {
  if (!priorAnalysisId) {
    const initialAnalysis = await getInitialBiohackerAnalysis(auth);
    if (initialAnalysis) {
      const err = new Error('Initial biohacker test already completed. Start follow-up testing from your dashboard.');
      err.statusCode = 403;
      throw err;
    }

    return { patientContext, priorAnalysisId: null };
  }

  assertUuid(priorAnalysisId, 'priorAnalysisId');

  const prior = await getOwnedBiohackerAnalysis(
    priorAnalysisId,
    auth,
    'id, result, health_score, biological_age_estimate, created_at, completed_at'
  );

  if (!prior) {
    const err = new Error('Prior analysis not found.');
    err.statusCode = 404;
    throw err;
  }

  const followUpMonths = getFollowUpMonths(prior);
  const base = new Date(prior.completed_at || prior.created_at);
  const due = new Date(base);
  due.setMonth(due.getMonth() + followUpMonths);

  if (new Date() < due) {
    const daysLeft = Math.ceil((due - new Date()) / (1000 * 60 * 60 * 24));
    const err = new Error(
      `Follow-up not yet due. Available in ${daysLeft} day${daysLeft !== 1 ? 's' : ''} (${followUpMonths}-month interval).`
    );
    err.statusCode = 403;
    throw err;
  }

  const priorData = prior.result || {};

  return {
    priorAnalysisId,
    patientContext: {
      ...patientContext,
      followUp: {
        priorTestDate: prior.created_at,
        priorHealthScore: prior.health_score,
        priorBiologicalAge: prior.biological_age_estimate,
        priorIssues: (priorData.monitoredIssues || []).slice(0, 5).map((i) => i.issue || i.name || String(i)),
        priorProtocol: priorData.protocol || {},
        ...patientContext.followUp,
      },
    },
  };
}

// ─── Biohacker persistence helper ─────────────────────────────────────────────

/**
 * Persist a completed biohacker analysis to the DB and Supabase storage.
 * Best-effort: file/PDF upload failures are logged but do not throw.
 * @returns {string} analysisId (UUID)
 */
async function storeBiohackerAnalysis({ engineData, buffer, mimetype, patientContext, discord_id, email, priorAnalysisId }) {
  const normalizedEngineData = normalizeBiohackerResult(engineData);
  const healthScore = normalizedEngineData?.healthReport?.score ?? null;
  const rawBioAge   = normalizedEngineData?.healthReport?.biologicalAge;
  const bioAge      = rawBioAge?.estimate != null
    ? parseInt(rawBioAge.estimate, 10)
    : (rawBioAge != null ? parseInt(rawBioAge, 10) : null);

  const { rows } = await db.query(
    `INSERT INTO biohacker_analyses
       (discord_id, email, status, result, patient_context, health_score, biological_age_estimate, prior_analysis_id, completed_at)
     VALUES ($1, $2, 'complete', $3, $4, $5, $6, $7, NOW())
     RETURNING id`,
    [
      discord_id      || null,
      email           || null,
      JSON.stringify(normalizedEngineData),
      patientContext  ? JSON.stringify(patientContext) : null,
      healthScore,
      isNaN(bioAge)   ? null : bioAge,
      priorAnalysisId || null,
    ]
  );
  const analysisId = rows[0].id;

  let inputFilePath = null;
  let pdfFilePath   = null;

  // Upload input file (best-effort)
  if (buffer && mimetype) {
    try {
      const EXT_MAP = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };
      const ext = EXT_MAP[mimetype] || 'bin';
      inputFilePath = await storage.uploadRaw(
        `biohacker_uploads/${analysisId}/input.${ext}`,
        buffer,
        mimetype
      );
    } catch (err) {
      console.warn('[biohacker] Input file upload failed:', err.message);
    }
  }

  // Generate and upload PDF (best-effort)
  const tmpFile = path.join(os.tmpdir(), `biohacker-${analysisId}.pdf`);
  try {
    await generateActionPlanPDF(normalizedEngineData, {
      patientName: 'VRIL Member',
      date:        new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      outputPath:  tmpFile,
    });
    const pdfBuffer = await fs.promises.readFile(tmpFile);
    pdfFilePath = await storage.uploadRaw(
      `biohacker_uploads/${analysisId}/action-plan.pdf`,
      pdfBuffer,
      'application/pdf'
    );
    fs.unlink(tmpFile, () => {});
  } catch (err) {
    console.warn('[biohacker] PDF storage failed:', err.message);
    fs.unlink(tmpFile, () => {});
  }

  if (inputFilePath || pdfFilePath) {
    await db.query(
      `UPDATE biohacker_analyses SET input_file_path = $1, pdf_file_path = $2 WHERE id = $3`,
      [inputFilePath, pdfFilePath, analysisId]
    );
  }

  // Notify user that their analysis is ready (best-effort)
  const recipient = email || null;
  if (recipient) {
    sendAnalysisReady({ to: recipient })
      .catch(err => console.warn('[biohacker] Analysis-ready email failed:', err.message));
  }

  return analysisId;
}

/**
 * GET /analysis/:submissionId
 * Returns the analysis record for a submission.
 * Status: processing | complete | failed
 */
async function getAnalysis(req, res) {
  const { submissionId } = req.params;
  assertUuid(submissionId, 'submissionId');
  const auth = getAuthIdentity(req);

  const { rows } = await db.query(
    `SELECT id, submission_id, status, biomarkers, insights, peptide_stack,
            overall_score, biological_age, error_message, created_at, completed_at
     FROM bloodwork_analyses
     WHERE submission_id = $1
       AND (($2::text IS NOT NULL AND discord_id = $2) OR ($3::text IS NOT NULL AND email = $3))
     LIMIT 1`,
    [submissionId, auth.discordId, auth.email]
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'Analysis not found' });
  }

  const row = rows[0];
  console.log('[getAnalysis] status:', row.status,
    '| biomarkers type:', typeof row.biomarkers,
    '| is array:', Array.isArray(row.biomarkers),
    '| count:', Array.isArray(row.biomarkers) ? row.biomarkers.length : 'N/A',
    '| insights type:', typeof row.insights
  );

  return res.status(200).json(row);
}

/**
 * POST /analyze/:submissionId  (internal — called by upload flow)
 * Runs Claude analysis and stores results. Fire-and-forget safe.
 */
async function runAnalysis(submissionId) {
  // Fetch submission details
  const { rows: subRows } = await db.query(
    `SELECT id, discord_id, email, file_url, file_name, peptide_stack_interest
     FROM bloodwork_submissions WHERE id = $1`,
    [submissionId]
  );
  if (subRows.length === 0) throw new Error(`Submission ${submissionId} not found`);

  const sub = subRows[0];

  // Determine mimetype from file extension stored in file_name
  const ext = (sub.file_name || '').split('.').pop().toLowerCase();
  const MIME_MAP = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
  const mimetype = MIME_MAP[ext] || 'image/jpeg';

  // Create analysis record in processing state
  const { rows: anaRows } = await db.query(
    `INSERT INTO bloodwork_analyses (submission_id, discord_id, email, status)
     VALUES ($1, $2, $3, 'processing')
     RETURNING id`,
    [submissionId, sub.discord_id || null, sub.email || null]
  );
  const analysisId = anaRows[0].id;

  try {
    const result = await analyzeBloodwork({
      s3Key:        sub.file_url,
      mimetype,
      peptideStack: sub.peptide_stack_interest,
    });

    await db.query(
      `UPDATE bloodwork_analyses
       SET status = 'complete',
           biomarkers     = $1,
           insights       = $2,
           peptide_stack  = $3,
           overall_score  = $4,
           biological_age = $5,
           completed_at   = NOW()
       WHERE id = $6`,
      [
        JSON.stringify(result.biomarkers),
        JSON.stringify(result.insights),
        result.peptide_stack ? JSON.stringify(result.peptide_stack) : null,
        result.overall_score,
        result.biological_age,
        analysisId,
      ]
    );

    console.log(`[analysis] ✓ Completed for submission ${submissionId}`);
  } catch (err) {
    console.error(`[analysis] ✗ Failed for submission ${submissionId}:`, err.message);

    await db.query(
      `UPDATE bloodwork_analyses
       SET status = 'failed', error_message = $1, completed_at = NOW()
       WHERE id = $2`,
      [err.message, analysisId]
    );
  }
}

/**
 * GET /history/:discordId
 * Returns all completed analyses for a user, newest first.
 */
async function getHistory(req, res) {
  const auth = getAuthIdentity(req);

  const { rows } = await db.query(
    `SELECT a.id, a.submission_id, a.status, a.overall_score, a.biological_age,
            a.created_at, a.completed_at,
            s.file_name
     FROM bloodwork_analyses a
     LEFT JOIN bloodwork_submissions s ON s.id = a.submission_id
     WHERE (($1::text IS NOT NULL AND a.discord_id = $1) OR ($2::text IS NOT NULL AND a.email = $2))
     ORDER BY a.created_at DESC
     LIMIT 50`,
    [auth.discordId, auth.email]
  );

  return res.status(200).json(rows);
}

/**
 * POST /analysis/extract-and-run  (multipart/form-data)
 * Accepts a bloodwork file + optional patientContext JSON string.
 * Extracts biomarkers with Claude, then runs the biohacker engine.
 * Returns the engine result directly — nothing stored in the DB.
 */
async function extractAndRun(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'A bloodwork file is required' });
  }

  const auth = getAuthIdentity(req);
  let patientContext = {};
  if (req.body.patientContext) {
    try { patientContext = JSON.parse(req.body.patientContext); } catch {}
  }

  const priorAnalysisId = req.body.priorAnalysisId || null;
  const prepared = await buildBiohackerContext({ auth, patientContext, priorAnalysisId });
  patientContext = prepared.patientContext;

  // Step 1: extract biomarkers from the uploaded file
  const extracted = await extractBiomarkersFromBuffer({
    buffer:   req.file.buffer,
    mimetype: req.file.mimetype,
  });

  if (!extracted.biomarkers.length) {
    const reason = extracted.insights?.[0] || 'No biomarkers could be extracted from this file.';
    return res.status(422).json({ error: reason });
  }

  // Step 2: convert to key-value labData for the engine
  const labData = {};
  for (const b of extracted.biomarkers) {
    if (b.name && b.value != null) labData[b.name] = b.value;
  }

  // Step 3: run biohacker engine
  const result = await analyzeBiohackerLab({
    labData,
    patientContext,
    apiKey: process.env.ANTHROPIC_API_KEY,
  });

  if (!result.success) {
    return res.status(500).json({ error: result.error || 'Engine analysis failed' });
  }

  const normalizedData = normalizeBiohackerResult(result.data);

  // Step 4: persist to DB + Supabase (non-blocking — don't fail the response)
  const analysisId = await storeBiohackerAnalysis({
    engineData:     normalizedData,
    buffer:         req.file.buffer,
    mimetype:       req.file.mimetype,
    patientContext,
    discord_id:      auth.discordId,
    email:           auth.email,
    priorAnalysisId: prepared.priorAnalysisId,
  });

  return res.status(200).json({ ...result, data: normalizedData, analysisId });
}

/**
 * POST /analysis/engine
 * Accepts { labData, patientContext } and runs the biohacker engine.
 * labData: key-value pairs of biomarker name → numeric value
 * patientContext: { age, sex, goals }
 */
async function runEngineAnalysis(req, res) {
  const { labData, patientContext: rawContext, priorAnalysisId } = req.body;
  const auth = getAuthIdentity(req);

  if (!labData || typeof labData !== 'object' || Array.isArray(labData)) {
    return res.status(400).json({ error: 'labData must be a key-value object of biomarker results' });
  }

  let patientContext = rawContext || {};
  const prepared = await buildBiohackerContext({ auth, patientContext, priorAnalysisId });
  patientContext = prepared.patientContext;

  const result = await analyzeBiohackerLab({
    labData,
    patientContext,
    apiKey: process.env.ANTHROPIC_API_KEY,
  });

  if (!result.success) {
    return res.status(500).json({ error: result.error || 'Analysis failed' });
  }

  const normalizedData = normalizeBiohackerResult(result.data);

  const analysisId = await storeBiohackerAnalysis({
    engineData:     normalizedData,
    buffer:         null,
    mimetype:       null,
    patientContext,
    discord_id:     auth.discordId,
    email:          auth.email,
    priorAnalysisId: prepared.priorAnalysisId,
  });

  return res.status(200).json({ ...result, data: normalizedData, analysisId });
}

/**
 * POST /analysis/from-submission
 * Body: { submissionId, patientContext?, priorAnalysisId? }
 * Downloads the file from a prior bloodwork_submissions record, extracts
 * biomarkers, runs the engine, and returns the analysis result.
 * The submissionId must belong to the authenticated user.
 */
async function runFromSubmission(req, res) {
  const auth = getAuthIdentity(req);
  const { submissionId, patientContext: rawContext, priorAnalysisId } = req.body;

  assertUuid(submissionId, 'submissionId');

  // Verify submission belongs to this user
  const { rows: subRows } = await db.query(
    `SELECT id, file_url, file_name
     FROM bloodwork_submissions
     WHERE id = $1
       AND (($2::text IS NOT NULL AND discord_id = $2) OR ($3::text IS NOT NULL AND email = $3))`,
    [submissionId, auth.discordId, auth.email]
  );
  if (subRows.length === 0) {
    return res.status(404).json({ error: 'Submission not found or does not belong to your account.' });
  }
  const sub = subRows[0];

  let patientContext = rawContext || {};
  const prepared = await buildBiohackerContext({ auth, patientContext, priorAnalysisId: priorAnalysisId || null });
  patientContext = prepared.patientContext;

  // Download file from storage
  const buffer = await storage.downloadFile(sub.file_url);
  const ext    = (sub.file_name || '').split('.').pop().toLowerCase();
  const MIME_MAP = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
  const mimetype = MIME_MAP[ext] || 'application/pdf';

  // Extract biomarkers
  const extracted = await extractBiomarkersFromBuffer({ buffer, mimetype });
  if (!extracted.biomarkers || !extracted.biomarkers.length) {
    const reason = extracted.insights?.[0] || 'No biomarkers could be extracted from this file.';
    return res.status(422).json({ error: reason });
  }

  const labData = {};
  for (const b of extracted.biomarkers) {
    if (b.name && b.value != null) labData[b.name] = b.value;
  }

  // Run engine
  const result = await analyzeBiohackerLab({
    labData,
    patientContext,
    apiKey: process.env.ANTHROPIC_API_KEY,
  });

  if (!result.success) {
    return res.status(500).json({ error: result.error || 'Engine analysis failed' });
  }

  const normalizedData = normalizeBiohackerResult(result.data);

  const analysisId = await storeBiohackerAnalysis({
    engineData:      normalizedData,
    buffer,
    mimetype,
    patientContext,
    discord_id:      auth.discordId,
    email:           auth.email,
    priorAnalysisId: prepared.priorAnalysisId,
  });

  return res.status(200).json({ ...result, data: normalizedData, analysisId });
}

/**
 * POST /analysis/baseline-scan  (multipart/form-data)
 * Synchronous bloodwork analysis using the original Claude extraction pipeline
 * (biomarkers + insights + peptide stack). Does NOT use the biohacker engine.
 * Stores in bloodwork_submissions/bloodwork_analyses (Baseline Scans admin tab).
 * No initial-test gate — does not affect hasInitialTest / Deep Decode.
 */
async function baselineScan(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'A bloodwork file is required' });
  }

  const auth = getAuthIdentity(req);

  // Step 1: upload file + create bloodwork_submissions record for admin visibility
  const { v4: uuidv4 } = require('uuid');
  const submissionId = uuidv4();
  let s3Key = null;

  try {
    s3Key = await storage.uploadFile(
      submissionId,
      req.file.originalname,
      req.file.mimetype,
      req.file.buffer
    );
  } catch (err) {
    console.warn('[baselineScan] File storage failed (continuing):', err.message);
  }

  try {
    await db.query(
      `INSERT INTO bloodwork_submissions (id, discord_id, email, file_url, file_name, peptide_stack_interest)
       VALUES ($1, $2, $3, $4, $5, true)`,
      [submissionId, auth.discordId || null, auth.email || null, s3Key, req.file.originalname]
    );
  } catch (err) {
    console.warn('[baselineScan] Submission record failed (continuing):', err.message);
  }

  const patientContext = readPatientContext(req.body);

  // Step 2: run analysis synchronously from the buffer
  const result = await analyzeBloodworkFromBuffer({
    buffer:       req.file.buffer,
    mimetype:     req.file.mimetype,
    peptideStack: true,
    patientContext,
  });

  if (!result.biomarkers?.length) {
    const reason = result.insights?.[0] || 'No biomarkers could be extracted from this file.';
    return res.status(422).json({ error: reason });
  }

  // Step 3: persist analysis results to bloodwork_analyses
  try {
    await db.query(
      `INSERT INTO bloodwork_analyses
         (submission_id, discord_id, email, status, biomarkers, insights, peptide_stack, overall_score, biological_age, completed_at)
       VALUES ($1, $2, $3, 'complete', $4, $5, $6, $7, $8, NOW())`,
      [
        submissionId,
        auth.discordId || null,
        auth.email     || null,
        JSON.stringify(result.biomarkers),
        JSON.stringify(result.insights),
        result.peptide_stack ? JSON.stringify(result.peptide_stack) : null,
        result.overall_score  ?? null,
        result.biological_age ?? null,
      ]
    );
  } catch (err) {
    console.warn('[baselineScan] Analysis record failed (continuing):', err.message);
  }

  return res.status(200).json({ success: true, data: result, submissionId });
}

/**
 * POST /analysis/baseline-scan/from-submission
 * Body: { submissionId }
 * Re-runs (or returns cached) Baseline Scan results for a previously uploaded
 * bloodwork_submissions row. The submissionId must belong to the authenticated
 * user. If a completed analysis already exists for this submission, returns
 * the cached result instead of re-running.
 */
async function baselineScanFromSubmission(req, res) {
  const auth = getAuthIdentity(req);
  const { submissionId } = req.body;

  assertUuid(submissionId, 'submissionId');

  // Verify submission belongs to this user
  const { rows: subRows } = await db.query(
    `SELECT id, file_url, file_name
     FROM bloodwork_submissions
     WHERE id = $1
       AND (($2::text IS NOT NULL AND discord_id = $2) OR ($3::text IS NOT NULL AND email = $3))`,
    [submissionId, auth.discordId, auth.email]
  );
  if (subRows.length === 0) {
    return res.status(404).json({ error: 'Submission not found or does not belong to your account.' });
  }
  const sub = subRows[0];

  const patientContext = readPatientContext(req.body);
  const hasPatientContext = !!(
    patientContext && (
      (patientContext.goals && patientContext.goals.length) ||
      patientContext.priorPeptides ||
      patientContext.age ||
      patientContext.sex
    )
  );

  // Return cached analysis if one already exists AND the caller didn't send
  // fresh patient context. When context is supplied we rebuild the peptide
  // stack (cheap) using the cached biomarkers — no need to re-extract the PDF.
  const { rows: existing } = await db.query(
    `SELECT biomarkers, insights, peptide_stack, overall_score, biological_age
     FROM bloodwork_analyses
     WHERE submission_id = $1 AND status = 'complete'
     ORDER BY created_at DESC
     LIMIT 1`,
    [submissionId]
  );
  if (existing.length > 0) {
    const r = existing[0];
    if (!hasPatientContext) {
      return res.status(200).json({
        success: true,
        data: {
          biomarkers:     r.biomarkers    || [],
          insights:       r.insights      || [],
          peptide_stack:  r.peptide_stack || null,
          overall_score:  r.overall_score,
          biological_age: r.biological_age,
        },
        submissionId,
      });
    }

    if (Array.isArray(r.biomarkers) && r.biomarkers.length > 0) {
      const refreshed = await regeneratePeptideStack({
        biomarkers: r.biomarkers,
        patientContext,
      });
      try {
        await db.query(
          `UPDATE bloodwork_analyses SET peptide_stack = $1
           WHERE submission_id = $2 AND status = 'complete'`,
          [refreshed ? JSON.stringify(refreshed) : null, submissionId]
        );
      } catch (err) {
        console.warn('[baselineScanFromSubmission] peptide refresh persist failed:', err.message);
      }
      return res.status(200).json({
        success: true,
        data: {
          biomarkers:     r.biomarkers    || [],
          insights:       r.insights      || [],
          peptide_stack:  refreshed,
          overall_score:  r.overall_score,
          biological_age: r.biological_age,
        },
        submissionId,
      });
    }
  }

  // Download file from storage and run analysis
  const buffer = await storage.downloadFile(sub.file_url);
  const ext      = (sub.file_name || '').split('.').pop().toLowerCase();
  const MIME_MAP = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
  const mimetype = MIME_MAP[ext] || 'application/pdf';

  const result = await analyzeBloodworkFromBuffer({
    buffer,
    mimetype,
    peptideStack: true,
    patientContext,
  });

  if (!result.biomarkers?.length) {
    const reason = result.insights?.[0] || 'No biomarkers could be extracted from this file.';
    return res.status(422).json({ error: reason });
  }

  try {
    await db.query(
      `INSERT INTO bloodwork_analyses
         (submission_id, discord_id, email, status, biomarkers, insights, peptide_stack, overall_score, biological_age, completed_at)
       VALUES ($1, $2, $3, 'complete', $4, $5, $6, $7, $8, NOW())`,
      [
        submissionId,
        auth.discordId || null,
        auth.email     || null,
        JSON.stringify(result.biomarkers),
        JSON.stringify(result.insights),
        result.peptide_stack ? JSON.stringify(result.peptide_stack) : null,
        result.overall_score  ?? null,
        result.biological_age ?? null,
      ]
    );
  } catch (err) {
    console.warn('[baselineScanFromSubmission] analysis insert failed:', err.message);
  }

  return res.status(200).json({ success: true, data: result, submissionId });
}

/**
 * POST /analysis/action-plan-pdf
 * Body: { data: AnalysisResult.data, patientName?, date? }
 * Generates the VRIL action plan PDF and streams it back as a download.
 */
async function generatePDF(req, res) {
  const { data, patientName, date } = req.body;

  if (!data) {
    return res.status(400).json({ error: 'data is required' });
  }
  if (typeof data !== 'object' || Array.isArray(data)) {
    return res.status(400).json({ error: 'data must be an object' });
  }
  if (Buffer.byteLength(JSON.stringify(data), 'utf8') > 512 * 1024) {
    return res.status(413).json({ error: 'Analysis payload is too large to render as a PDF.' });
  }

  const tmpFile = path.join(os.tmpdir(), `vril-action-plan-${Date.now()}.pdf`);
  const normalizedData = normalizeBiohackerResult(data);

  // Sanitise every string field the PDF engine calls .trim() on so we never
  // get "Cannot read properties of undefined (reading 'trim')".
  function s(v) { return (v == null || v === false) ? '' : String(v); }

  function sanitiseIssue(issue) {
    return {
      ...issue,
      title:             s(issue.title),
      priority:          s(issue.priority) || 'medium',
      summary:           s(issue.summary),
      whatThisMeans:     s(issue.whatThisMeans),
      potentialCauses:   s(issue.potentialCauses),
      markers:           Array.isArray(issue.markers) ? issue.markers.map(m => ({
        ...m,
        name:   s(m.name),
        value:  s(m.value),
        status: s(m.status) || 'out-of-range',
      })) : [],
      recommendedActions: Array.isArray(issue.recommendedActions)
        ? issue.recommendedActions.map(a => ({ ...a, label: s(a.label), detail: s(a.detail) }))
        : [],
    };
  }

  function sanitisePeptide(p) {
    return {
      name:         s(p.name  || p.label  || p.compound),
      whatItIs:     s(p.whatItIs),
      whyItMatters: s(p.whyItMatters || p.rationale),
      howToUseIt:   s(p.howToUseIt  || p.howToTakeIt || p.dosing),
      monitoring:   s(p.monitoring),
    };
  }

  function sanitiseSupplement(s_) {
    return {
      name:         s(s_.name  || s_.label),
      whatItIs:     s(s_.whatItIs),
      whyItMatters: s(s_.whyItMatters),
      howToTakeIt:  s(s_.howToTakeIt),
    };
  }

  function sanitiseDiagnostic(t) {
    return {
      name:      s(t.name  || t.label),
      whatItIs:  s(t.whatItIs),
      whyTestIt: s(t.whyTestIt),
    };
  }

  function sanitiseNutrition(n) {
    return {
      ...n,
      title:          s(n.title),
      whatItLooksLike: s(n.whatItLooksLike),
      whyAdoptThis:   s(n.whyAdoptThis),
      examples:       Array.isArray(n.examples) ? n.examples.map(String) : [],
    };
  }

  const safeData = {
    ...normalizedData,
    monitoredIssues: (normalizedData.monitoredIssues || []).map(sanitiseIssue),
    protocol: {
      ...normalizedData.protocol,
      peptides:        (normalizedData.protocol?.peptides        || []).map(sanitisePeptide),
      supplements:     (normalizedData.protocol?.supplements     || []).map(sanitiseSupplement),
      diagnosticTests: (normalizedData.protocol?.diagnosticTests || []).map(sanitiseDiagnostic),
      nutrition:       (normalizedData.protocol?.nutrition       || []).map(sanitiseNutrition),
    },
    disclaimer: s(normalizedData.disclaimer) || 'For informational purposes only.',
  };

  try {
    await generateActionPlanPDF(safeData, {
      patientName: patientName || 'VRIL Member',
      date:        date        || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      outputPath:  tmpFile,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="vril-action-plan.pdf"`);

    const stream = fs.createReadStream(tmpFile);
    stream.pipe(res);
    stream.on('end', () => fs.unlink(tmpFile, () => {}));
    stream.on('error', () => fs.unlink(tmpFile, () => {}));
  } catch (err) {
    console.error('[generatePDF] crash — safeData snapshot:', JSON.stringify(safeData, null, 2).slice(0, 2000));
    console.error('[generatePDF] error:', err.message, err.stack);
    fs.unlink(tmpFile, () => {});
    throw err;
  }
}

/**
 * POST /analysis/baseline-pdf
 * Body: { data: { biomarkers, overall_score, biological_age, insights, peptide_stack }, patientName?, date? }
 * Generates a Baseline Scan PDF using the purpose-built bloodwork renderer.
 */
async function baselinePDF(req, res) {
  const { data, patientName, date } = req.body;
  if (!data) return res.status(400).json({ error: 'data is required' });

  const tmpFile = path.join(os.tmpdir(), `vril-baseline-${Date.now()}.pdf`);
  try {
    await generateBloodworkPDF(data, {
      patientName: patientName || 'VRIL Member',
      date:        date        || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      outputPath:  tmpFile,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="vril-baseline-scan.pdf"');

    const stream = fs.createReadStream(tmpFile);
    stream.pipe(res);
    stream.on('end',   () => fs.unlink(tmpFile, () => {}));
    stream.on('error', () => fs.unlink(tmpFile, () => {}));
  } catch (err) {
    console.error('[baselinePDF] error:', err.message, err.stack);
    fs.unlink(tmpFile, () => {});
    throw err;
  }
}

/**
 * GET /history/biohacker/:userKey
 * Returns all biohacker analyses for a user, newest first.
 */
async function getBiohackerHistory(req, res) {
  const auth = getAuthIdentity(req);

  const { rows } = await db.query(
    `SELECT id, discord_id, email, status, health_score, biological_age_estimate,
            patient_context, prior_analysis_id, created_at, completed_at,
            (input_file_path IS NOT NULL) AS has_input_file,
            (pdf_file_path   IS NOT NULL) AS has_pdf
     FROM biohacker_analyses
     WHERE (($1::text IS NOT NULL AND discord_id = $1) OR ($2::text IS NOT NULL AND email = $2))
     ORDER BY created_at DESC
     LIMIT 50`,
    [auth.discordId, auth.email]
  );

  return res.status(200).json(rows);
}

/**
 * GET /biohacker/:id
 * Returns a single biohacker analysis (including full result JSONB for PDF regeneration).
 */
async function getBiohackerAnalysis(req, res) {
  const { id } = req.params;
  assertUuid(id, 'analysis id');
  const auth = getAuthIdentity(req);

  const { rows } = await db.query(
    `SELECT id, discord_id, email, status, result, patient_context,
            health_score, biological_age_estimate, created_at, completed_at
     FROM biohacker_analyses
     WHERE id = $1
       AND (($2::text IS NOT NULL AND discord_id = $2) OR ($3::text IS NOT NULL AND email = $3))
     LIMIT 1`,
    [id, auth.discordId, auth.email]
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'Analysis not found' });
  }

  const row = rows[0];
  row.result = normalizeBiohackerResult(row.result);

  return res.status(200).json(row);
}

module.exports = { getAnalysis, runAnalysis, getHistory, runEngineAnalysis, extractAndRun, baselineScan, baselineScanFromSubmission, runFromSubmission, generatePDF, baselinePDF, getBiohackerHistory, getBiohackerAnalysis, storeBiohackerAnalysis };
