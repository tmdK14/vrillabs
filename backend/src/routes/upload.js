const express  = require('express');
const multer   = require('multer');
const { uploadBloodwork }   = require('../controllers/uploadController');
const { asyncHandler }      = require('../middleware/errorHandler');

const router = express.Router();

// Store file in memory buffer — we push directly to S3
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB hard limit at transport layer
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
    return res.status(400).json({ error: err.message });
  }
  next(err);
}

router.post(
  '/upload-bloodwork',
  upload.single('file'),
  multerErrorHandler,
  asyncHandler(uploadBloodwork)
);

module.exports = router;
