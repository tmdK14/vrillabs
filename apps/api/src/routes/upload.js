const express  = require('express');
const multer   = require('multer');
const { uploadBloodwork, uploadBloodworkForWaitlist } = require('../controllers/uploadController');
const { asyncHandler }    = require('../middleware/errorHandler');
const { uploadLimiter }   = require('../middleware/rateLimiter');
const { requireAuthenticatedUser } = require('../middleware/userAuth');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'Invalid file type'));
    }
  },
});

function multerErrorHandler(err, _req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File exceeds the 10 MB size limit.' });
    }
    return res.status(400).json({ error: 'Invalid file.' });
  }
  next(err);
}

// Baseline Scan — login required, but no admin approval needed.
// The upload is processed automatically with no permission gate.
router.post(
  '/upload-bloodwork',
  requireAuthenticatedUser,
  uploadLimiter,
  upload.single('file'),
  multerErrorHandler,
  asyncHandler(uploadBloodwork)
);

// Waitlist-only upload: stores file + creates submission, no analysis, no rate limit
router.post(
  '/upload-bloodwork/waitlist',
  requireAuthenticatedUser,
  upload.single('file'),
  multerErrorHandler,
  asyncHandler(uploadBloodworkForWaitlist)
);

module.exports = router;
