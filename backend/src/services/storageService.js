const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'bloodwork-uploads';

// Allowed MIME types
const ALLOWED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const MAX_BYTES      = 10 * 1024 * 1024; // 10 MB

/**
 * Validate a file before uploading.
 * @param {{ mimetype: string, size: number }} file
 */
function validateFile(file) {
  if (!ALLOWED_TYPES.has(file.mimetype)) {
    const err = new Error('Invalid file type. Only PDF, JPG, and PNG are accepted.');
    err.statusCode = 400;
    throw err;
  }
  if (file.size > MAX_BYTES) {
    const err = new Error('File exceeds the 10 MB size limit.');
    err.statusCode = 400;
    throw err;
  }
}

/**
 * Upload a buffer to Supabase Storage at the canonical path.
 * @param {string} submissionId
 * @param {string} originalName
 * @param {string} mimetype
 * @param {Buffer} buffer
 * @returns {Promise<string>} Storage path (used as file_url in DB)
 */
async function uploadFile(submissionId, originalName, mimetype, buffer) {
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path     = `bloodwork_uploads/${submissionId}/${safeName}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, buffer, { contentType: mimetype, upsert: false });

  if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });

  return path;
}

/**
 * Generate a short-lived signed URL for viewing a private object.
 * @param {string} path  Storage path stored as file_url in DB
 * @param {number} ttl   Seconds until expiry (default 15 min)
 * @returns {Promise<string>} Signed URL
 */
async function getSignedViewUrl(path, ttl = 900) {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, ttl);

  if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });

  return data.signedUrl;
}

/**
 * Delete an object from Supabase Storage.
 * @param {string} path
 */
async function deleteFile(path) {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw new Error(error.message);
}

module.exports = { validateFile, uploadFile, getSignedViewUrl, deleteFile };
