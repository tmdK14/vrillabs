/**
 * analysisService.js
 *
 * Uses Claude to extract biomarkers from a bloodwork file, generate health
 * insights, and optionally produce a personalized peptide stack.
 *
 * Supports PDF (via Anthropic document beta) and images (JPEG/PNG).
 */

const Anthropic = require('@anthropic-ai/sdk');
const storage   = require('./storageService');
const {
  findInCatalog,
  buildCartUrl,
  catalogForPrompt,
} = require('../data/peptideCatalog');

let _client = null;
function getClient() {
  if (!_client) _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return _client;
}

// ─── Prompts ──────────────────────────────────────────────────────────────────

const EXTRACT_SYSTEM = `You are a clinical laboratory data extraction specialist.
Your job is to read a bloodwork document and return ONLY a valid JSON object — no markdown, no prose.

Return this exact shape:
{
  "biomarkers": [
    {
      "name": "Testosterone",
      "value": 620,
      "unit": "ng/dL",
      "reference_min": 300,
      "reference_max": 1000,
      "status": "normal",
      "category": "hormones"
    }
  ],
  "overall_score": 74,
  "biological_age": 31,
  "insights": [
    "Your testosterone is optimal for anabolic activity.",
    "LDL is borderline — consider reducing saturated fat intake."
  ]
}

Rules:
- status must be one of: "low", "normal", "high", "critical"
- category must be one of: "hormones", "lipids", "cbc", "metabolic", "inflammation", "liver", "kidney", "other"
- overall_score: integer 0–100 reflecting overall panel health (100 = all optimal)
- biological_age: estimate based on biomarker panel, or null if insufficient data
- insights: 3–6 concise, actionable, plain-English observations
- If a reference range is not shown in the document, use standard clinical ranges
- Only include biomarkers that are explicitly present in the document
- Return null for biological_age if fewer than 10 biomarkers are found`;

const PEPTIDE_SYSTEM = `You are a peptide and performance optimization specialist with deep knowledge of research peptides.

Your job: produce a personalized peptide stack driven — in strict priority order — by:
  1. The patient's stated GOALS (primary driver). The stack must be obviously aligned with these goals.
  2. The patient's BIOMARKER RESULTS (corroborating signal and safety check).
  3. AGE and SEX (dose considerations, hormonal baseline).
  4. PRIOR PEPTIDE USAGE (avoid positioning compounds they've already run as "starter"; consider rotation, synergy, or advanced adjuncts).

You will be given a list of peptides carried by the partner shop. PREFER those compounds when goal/biomarker fit is roughly equal to an off-catalog alternative. If an off-catalog peptide is clearly the best fit for the patient's goals and biomarkers, you may include it — we'll flag it as not carried downstream.

Return ONLY valid JSON — no markdown, no prose.

Return this exact shape:
{
  "stack": [
    {
      "compound": "BPC-157 + TB-500",
      "rationale": "Patient's Recovery goal plus elevated CRP (2.1 mg/L) indicates systemic inflammation and connective-tissue strain — this blend accelerates tissue repair and reduces inflammatory signalling.",
      "dosing": "250–500mcg of each daily, subcutaneous, 4-week cycle",
      "priority": "high",
      "goal_alignment": ["Recovery", "Performance"]
    }
  ],
  "summary": "Goals: Recovery + Performance. Your panel shows elevated inflammation and suboptimal testosterone — this stack targets both directly. Research use only."
}

Rules:
- priority must be: "high", "medium", or "low"
- Include 3–6 compounds maximum
- goal_alignment must be a non-empty array drawn from the patient's stated goals (use exact goal labels from the input); if no goals were provided, use []
- EVERY rationale must cite either (a) a specific biomarker value from the results OR (b) an explicit stated goal. Generic "supports recovery" statements are not acceptable.
- If the patient has prior peptide experience, acknowledge it in rationale where relevant (e.g., "building on your prior BPC-157 cycle…")
- Always add a disclaimer note in the summary that this is for research purposes only
- Focus on research peptides with established safety profiles
- When the catalog has a product that clearly matches (e.g., user needs GH-axis support → CJC-1295 + Ipamorelin blend), use the catalog's exact canonical name so downstream matching works`;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseJSON(text) {
  // Strip any accidental markdown code fences Claude might add
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    // Claude returned prose instead of JSON — surface a clean error
    const preview = cleaned.slice(0, 120);
    const err = new Error(`Could not parse analysis response. Please ensure the file is a valid bloodwork document. (Raw: ${preview})`);
    err.statusCode = 422;
    throw err;
  }
}

/**
 * Build the user message for the peptide-stack prompt. Combines biomarker results,
 * patient context (goals/age/sex/prior usage), and the shop catalog.
 */
function buildPeptideUserMessage({ biomarkers, patientContext }) {
  const ctx = patientContext || {};
  const age       = ctx.age != null && ctx.age !== '' ? String(ctx.age)       : 'not provided';
  const sex       = ctx.sex                                ? String(ctx.sex)       : 'not provided';
  const goals     = Array.isArray(ctx.goals) && ctx.goals.length
    ? ctx.goals.join(', ')
    : 'none specified — use biomarkers only';
  const priorPep  = ctx.priorPeptides && String(ctx.priorPeptides).trim()
    ? String(ctx.priorPeptides).trim()
    : 'none';

  const biomarkerSummary = (biomarkers || [])
    .map(b => `${b.name}: ${b.value} ${b.unit} (${b.status})`)
    .join('\n');

  return [
    'Patient context:',
    `- Age: ${age}`,
    `- Sex: ${sex}`,
    `- Goals (primary drivers): ${goals}`,
    `- Prior peptide usage: ${priorPep}`,
    '',
    'Biomarker results:',
    biomarkerSummary || '(no biomarkers extracted)',
    '',
    'Available peptides at partner shop (prefer these when goal/biomarker fit is equal):',
    catalogForPrompt(),
    '',
    'Generate the personalized peptide stack.',
  ].join('\n');
}

/**
 * Enrich a raw peptide-stack response from Claude by matching each item against
 * the shop catalog and building a pre-filled cart URL for the available items.
 */
function enrichPeptideStack(raw) {
  if (!raw || !Array.isArray(raw.stack)) return raw;

  const stack = raw.stack.map(item => {
    const match = findInCatalog(item?.compound);
    return {
      ...item,
      goal_alignment: Array.isArray(item?.goal_alignment) ? item.goal_alignment : [],
      available:      !!match,
      product_slug:   match ? match.slug : null,
      product_url:    match ? match.url  : null,
    };
  });

  const availableSlugs = [];
  const seen = new Set();
  for (const s of stack) {
    if (s.available && s.product_slug && !seen.has(s.product_slug)) {
      availableSlugs.push(s.product_slug);
      seen.add(s.product_slug);
    }
  }

  return {
    ...raw,
    stack,
    cart_url: buildCartUrl(availableSlugs),
  };
}

async function downloadFileAsBase64(s3Key) {
  const { createClient } = require('@supabase/supabase-js');
  const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'bloodwork-uploads';

  const { data, error } = await supabase.storage.from(BUCKET).download(s3Key);
  if (error) throw new Error(`Storage download failed: ${error.message}`);

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer).toString('base64');
}

// ─── Main export ──────────────────────────────────────────────────────────────

/**
 * Run full analysis on a bloodwork submission.
 * @param {object} opts
 * @param {string} opts.s3Key           - Supabase storage path
 * @param {string} opts.mimetype        - application/pdf | image/jpeg | image/png
 * @param {boolean} opts.peptideStack   - whether to generate peptide recommendations
 * @param {object=} opts.patientContext - { age, sex, goals[], priorPeptides }
 * @returns {object} { biomarkers, overall_score, biological_age, insights, peptide_stack }
 */
async function analyzeBloodwork({ s3Key, mimetype, peptideStack, patientContext }) {
  const client = getClient();

  // Download file from Supabase and encode as base64
  const base64Data = await downloadFileAsBase64(s3Key);

  // Build the file content block for Claude
  let fileBlock;
  if (mimetype === 'application/pdf') {
    fileBlock = {
      type: 'document',
      source: { type: 'base64', media_type: 'application/pdf', data: base64Data },
    };
  } else {
    // image/jpeg or image/png
    fileBlock = {
      type: 'image',
      source: { type: 'base64', media_type: mimetype, data: base64Data },
    };
  }

  // Step 1: Extract biomarkers + insights
  const extractResponse = await client.messages.create({
    model:      'claude-opus-4-5',
    max_tokens: 8192,
    system:     EXTRACT_SYSTEM,
    messages: [{
      role:    'user',
      content: [
        fileBlock,
        { type: 'text', text: 'Extract all biomarkers from this bloodwork document and return the JSON.' },
      ],
    }],
  });

  let extractText = extractResponse.content.find(b => b.type === 'text')?.text || '';
  console.log('[analysis] Claude raw response (first 500 chars):', extractText.slice(0, 500));

  let extracted = parseJSON(extractText);
  console.log('[analysis] Parsed biomarkers count:', extracted.biomarkers?.length ?? 0);

  // If zero biomarkers on the first pass, retry with an explicit image-scan hint.
  // This helps with password-unlocked PDFs that lost their text layer and are
  // now image-only — Claude sometimes needs the nudge to use vision instead.
  if (!extracted.biomarkers?.length) {
    console.log('[analysis] Zero biomarkers on first pass — retrying with image-scan hint');
    const retryResponse = await client.messages.create({
      model:      'claude-opus-4-5',
      max_tokens: 8192,
      system:     EXTRACT_SYSTEM,
      messages: [{
        role:    'user',
        content: [
          fileBlock,
          { type: 'text', text: 'This document may be a scanned image. Carefully examine every visible value, test name, and reference range in the image and extract all biomarkers as JSON.' },
        ],
      }],
    });
    const retryText = retryResponse.content.find(b => b.type === 'text')?.text || '';
    console.log('[analysis] Retry response (first 500 chars):', retryText.slice(0, 500));
    extracted = parseJSON(retryText);
    console.log('[analysis] Retry biomarkers count:', extracted.biomarkers?.length ?? 0);
  }

  let peptideResult = null;

  // Step 2: Generate peptide stack if requested
  if (peptideStack && extracted.biomarkers?.length > 0) {
    const peptideResponse = await client.messages.create({
      model:      'claude-opus-4-5',
      max_tokens: 2048,
      system:     PEPTIDE_SYSTEM,
      messages: [{
        role:    'user',
        content: buildPeptideUserMessage({ biomarkers: extracted.biomarkers, patientContext }),
      }],
    });

    const peptideText = peptideResponse.content.find(b => b.type === 'text')?.text || '';
    peptideResult     = enrichPeptideStack(parseJSON(peptideText));
  }

  return {
    biomarkers:     extracted.biomarkers     || [],
    overall_score:  extracted.overall_score  ?? null,
    biological_age: extracted.biological_age ?? null,
    insights:       extracted.insights       || [],
    peptide_stack:  peptideResult,
  };
}

/**
 * Extract biomarkers directly from a file buffer (no Supabase involved).
 * Used by the biomarker test flow.
 * @param {object} opts
 * @param {Buffer} opts.buffer   - raw file bytes
 * @param {string} opts.mimetype - application/pdf | image/jpeg | image/png
 * @returns {{ biomarkers, overall_score, biological_age, insights }}
 */
async function extractBiomarkersFromBuffer({ buffer, mimetype }) {
  const client = getClient();
  const base64Data = buffer.toString('base64');

  let fileBlock;
  if (mimetype === 'application/pdf') {
    fileBlock = {
      type: 'document',
      source: { type: 'base64', media_type: 'application/pdf', data: base64Data },
    };
  } else {
    fileBlock = {
      type: 'image',
      source: { type: 'base64', media_type: mimetype, data: base64Data },
    };
  }

  const response = await client.messages.create({
    model:      'claude-opus-4-5',
    max_tokens: 8192,
    system:     EXTRACT_SYSTEM,
    messages: [{
      role:    'user',
      content: [
        fileBlock,
        { type: 'text', text: 'Extract all biomarkers from this bloodwork document and return the JSON.' },
      ],
    }],
  });

  const text = response.content.find(b => b.type === 'text')?.text || '';
  console.log('[extract] stop_reason:', response.stop_reason, '| response length:', text.length);
  let extracted = parseJSON(text);

  if (!extracted.biomarkers?.length) {
    console.log('[extract] Zero biomarkers on first pass — retrying with image-scan hint');
    const retryResponse = await client.messages.create({
      model:      'claude-opus-4-5',
      max_tokens: 8192,
      system:     EXTRACT_SYSTEM,
      messages: [{
        role:    'user',
        content: [
          fileBlock,
          { type: 'text', text: 'This document may be a scanned image. Carefully examine every visible value, test name, and reference range in the image and extract all biomarkers as JSON.' },
        ],
      }],
    });
    const retryText = retryResponse.content.find(b => b.type === 'text')?.text || '';
    console.log('[extract] Retry response (first 500 chars):', retryText.slice(0, 500));
    extracted = parseJSON(retryText);
    console.log('[extract] Retry biomarkers count:', extracted.biomarkers?.length ?? 0);
  }

  return {
    biomarkers:     extracted.biomarkers     || [],
    overall_score:  extracted.overall_score  ?? null,
    biological_age: extracted.biological_age ?? null,
    insights:       extracted.insights       || [],
  };
}

/**
 * Run the full bloodwork analysis directly from a file buffer.
 * Same output as analyzeBloodwork but doesn't need a storage key —
 * used by the synchronous Baseline Scan endpoint.
 * @param {object} opts
 * @param {Buffer}  opts.buffer      - raw file bytes
 * @param {string}  opts.mimetype    - application/pdf | image/jpeg | image/png
 * @param {boolean} opts.peptideStack - whether to generate peptide recommendations
 * @param {object=} opts.patientContext - { age, sex, goals[], priorPeptides }
 * @returns {object} { biomarkers, overall_score, biological_age, insights, peptide_stack }
 */
async function analyzeBloodworkFromBuffer({ buffer, mimetype, peptideStack, patientContext }) {
  const client = getClient();
  const base64Data = buffer.toString('base64');

  let fileBlock;
  if (mimetype === 'application/pdf') {
    fileBlock = { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: base64Data } };
  } else {
    fileBlock = { type: 'image', source: { type: 'base64', media_type: mimetype, data: base64Data } };
  }

  // Step 1: Extract biomarkers + insights + score
  const extractResponse = await client.messages.create({
    model:      'claude-opus-4-5',
    max_tokens: 8192,
    system:     EXTRACT_SYSTEM,
    messages: [{ role: 'user', content: [fileBlock, { type: 'text', text: 'Extract all biomarkers from this bloodwork document and return the JSON.' }] }],
  });

  const extractText = extractResponse.content.find(b => b.type === 'text')?.text || '';
  let extracted     = parseJSON(extractText);

  // If zero biomarkers on first pass, retry with an explicit image-scan hint
  if (!extracted.biomarkers?.length) {
    console.log('[analyzeBuffer] Zero biomarkers on first pass — retrying with image-scan hint');
    const retryResponse = await client.messages.create({
      model:      'claude-opus-4-5',
      max_tokens: 8192,
      system:     EXTRACT_SYSTEM,
      messages: [{ role: 'user', content: [fileBlock, { type: 'text', text: 'This document may be a scanned image. Carefully examine every visible value, test name, and reference range in the image and extract all biomarkers as JSON.' }] }],
    });
    const retryText = retryResponse.content.find(b => b.type === 'text')?.text || '';
    console.log('[analyzeBuffer] Retry response (first 500 chars):', retryText.slice(0, 500));
    extracted = parseJSON(retryText);
    console.log('[analyzeBuffer] Retry biomarkers count:', extracted.biomarkers?.length ?? 0);
  }

  let peptideResult = null;

  // Step 2: Peptide stack (if requested and we have biomarkers)
  if (peptideStack && extracted.biomarkers?.length > 0) {
    const peptideResponse = await client.messages.create({
      model:      'claude-opus-4-5',
      max_tokens: 2048,
      system:     PEPTIDE_SYSTEM,
      messages: [{
        role:    'user',
        content: buildPeptideUserMessage({ biomarkers: extracted.biomarkers, patientContext }),
      }],
    });

    const peptideText = peptideResponse.content.find(b => b.type === 'text')?.text || '';
    peptideResult     = enrichPeptideStack(parseJSON(peptideText));
  }

  return {
    biomarkers:     extracted.biomarkers     || [],
    overall_score:  extracted.overall_score  ?? null,
    biological_age: extracted.biological_age ?? null,
    insights:       extracted.insights       || [],
    peptide_stack:  peptideResult,
  };
}

/**
 * Regenerate just the peptide-stack portion for an already-extracted set of
 * biomarkers. Used when we have cached biomarkers but the patient context has
 * changed (e.g., new goals) and we want a refreshed stack without re-parsing
 * the PDF.
 * @param {object} opts
 * @param {Array}  opts.biomarkers      - previously extracted biomarkers
 * @param {object=} opts.patientContext - { age, sex, goals[], priorPeptides }
 * @returns {object|null} enriched peptide_stack or null
 */
async function regeneratePeptideStack({ biomarkers, patientContext }) {
  if (!Array.isArray(biomarkers) || biomarkers.length === 0) return null;
  const client = getClient();

  const peptideResponse = await client.messages.create({
    model:      'claude-opus-4-5',
    max_tokens: 2048,
    system:     PEPTIDE_SYSTEM,
    messages: [{
      role:    'user',
      content: buildPeptideUserMessage({ biomarkers, patientContext }),
    }],
  });

  const peptideText = peptideResponse.content.find(b => b.type === 'text')?.text || '';
  return enrichPeptideStack(parseJSON(peptideText));
}

module.exports = {
  analyzeBloodwork,
  analyzeBloodworkFromBuffer,
  extractBiomarkersFromBuffer,
  regeneratePeptideStack,
};
