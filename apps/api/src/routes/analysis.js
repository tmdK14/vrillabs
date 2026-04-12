const express                                                           = require('express');
const multer                                                            = require('multer');
const { getAnalysis, getHistory, runEngineAnalysis, extractAndRun, generatePDF } = require('../controllers/analysisController');
const { asyncHandler }                                                  = require('../middleware/errorHandler');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    cb(null, allowed.includes(file.mimetype));
  },
});

router.get('/history/:userKey',              asyncHandler(getHistory));
router.get('/analysis/:submissionId',        asyncHandler(getAnalysis));
router.post('/analysis/engine',              asyncHandler(runEngineAnalysis));
router.post('/analysis/extract-and-run',     upload.single('file'), asyncHandler(extractAndRun));
router.post('/analysis/action-plan-pdf',     express.json({ limit: '2mb' }), asyncHandler(generatePDF));

module.exports = router;
