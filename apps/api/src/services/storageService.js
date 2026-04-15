const { createClient } = require('@supabase/supabase-js');
const { v4: uuidv4 }   = require('uuid');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const BUCKET    = process.env.SUPABASE_STORAGE_BUCKET || 'bloodwork-uploads';
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);

/**
 * Magic-byte signatures — verifies actual file content matches declared MIME type.
 */
const MAGIC_BYTES = {
  'application/pdf': { bytes: [0x25, 0x50, 0x44, 0x46], offset: 0 }, // %PDF
  'image/jpeg':      { bytes: [0xFF, 0xD8, 0xFF],        offset: 0 },
  'image/png':       { bytes: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], offset: 0 },
};

function checkMagicBytes(buffer, mimetype) {
  const sig = MAGIC_BYTES[mimetype];
  if (!sig) return false;
  for (let i = 0; i < sig.bytes.length; i++) {
    if (buffer[sig.offset + i] !== sig.bytes[i]) return false;
  }
  return true;
}

/**
 * Validate file type, size, and magic bytes.
 */
async function validateFile(file) {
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
  if (!file.buffer || !checkMagicBytes(file.buffer, file.mimetype)) {
    const err = new Error('File content does not match its declared type.');
    err.statusCode = 400;
    throw err;
  }
}

/**
 * Upload buffer to Supabase Storage using a UUID-based filename.
 * Never uses the user-supplied filename in the storage path.
 */
async function uploadFile(submissionId, originalName, mimetype, buffer) {
  const EXT_MAP = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };
  const ext      = EXT_MAP[mimetype] || 'bin';
  const safeName = `${uuidv4()}.${ext}`;
  const path     = `bloodwork_uploads/${submissionId}/${safeName}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, buffer, { contentType: mimetype, upsert: false });

  if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });

  return path;
}

/**
 * Generate a short-lived signed URL for viewing a private object.
 */
async function getSignedViewUrl(path, ttl = 900) {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, ttl);

  if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });

  return data.signedUrl;
}

/**
 * Upload a buffer to an explicit storage path (no UUID generation, no validation).
 * Used for internal/trusted uploads like generated PDFs.
 */
async function uploadRaw(storagePath, buffer, mimetype) {
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, buffer, { contentType: mimetype, upsert: true });
  if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });
  return storagePath;
}

/**
 * Download a file from Supabase Storage and return it as a Buffer.
 */
async function downloadFile(path) {
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });
  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Delete an object from Supabase Storage.
 */
async function deleteFile(path) {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw new Error(error.message);
}

module.exports = { validateFile, uploadFile, uploadRaw, getSignedViewUrl, downloadFile, deleteFile };
