const express                                             = require('express');
const { getAnalysis, getHistory, runEngineAnalysis }      = require('../controllers/analysisController');
const { asyncHandler }                                    = require('../middleware/errorHandler');

const router = express.Router();

router.get('/history/:userKey',          asyncHandler(getHistory));
router.get('/analysis/:submissionId',    asyncHandler(getAnalysis));
router.post('/analysis/engine',          asyncHandler(runEngineAnalysis));

module.exports = router;
