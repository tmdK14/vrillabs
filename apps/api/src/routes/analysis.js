const express                                                           = require('express');
const multer                                                            = require('multer');
const { getAnalysis, getHistory, runEngineAnalysis, extractAndRun, baselineScan, baselineScanFromSubmission, runFromSubmission, generatePDF, baselinePDF, getBiohackerHistory, getBiohackerAnalysis } = require('../controllers/analysisController');
const { asyncHandler }                                                  = require('../middleware/errorHandler');
const { analysisLimiter, pdfLimiter }                                   = require('../middleware/rateLimiter');
const { requireAuthenticatedUser }                                      = require('../middleware/userAuth');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    cb(null, allowed.includes(file.mimetype));
  },
});

router.get('/history/biohacker/:userKey',    requireAuthenticatedUser, analysisLimiter, asyncHandler(getBiohackerHistory));
router.get('/history/:userKey',              requireAuthenticatedUser, analysisLimiter, asyncHandler(getHistory));
router.get('/analysis/:submissionId',        requireAuthenticatedUser, analysisLimiter, asyncHandler(getAnalysis));
router.get('/biohacker/:id',                 requireAuthenticatedUser, analysisLimiter, asyncHandler(getBiohackerAnalysis));
router.post('/analysis/engine',              requireAuthenticatedUser, analysisLimiter, asyncHandler(runEngineAnalysis));
router.post('/analysis/extract-and-run',     requireAuthenticatedUser, analysisLimiter, upload.single('file'), asyncHandler(extractAndRun));
router.post('/analysis/baseline-scan',       requireAuthenticatedUser, analysisLimiter, upload.single('file'), asyncHandler(baselineScan));
router.post('/analysis/baseline-scan/from-submission', requireAuthenticatedUser, analysisLimiter, asyncHandler(baselineScanFromSubmission));
router.post('/analysis/from-submission',     requireAuthenticatedUser, analysisLimiter, asyncHandler(runFromSubmission));
router.post('/analysis/action-plan-pdf',     requireAuthenticatedUser, pdfLimiter, asyncHandler(generatePDF));
router.post('/analysis/baseline-pdf',        requireAuthenticatedUser, pdfLimiter, asyncHandler(baselinePDF));

module.exports = router;
