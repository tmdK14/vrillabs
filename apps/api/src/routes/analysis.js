const express                          = require('express');
const { getAnalysis, getHistory }      = require('../controllers/analysisController');
const { asyncHandler }                 = require('../middleware/errorHandler');

const router = express.Router();

router.get('/history/:userKey',          asyncHandler(getHistory));
router.get('/analysis/:submissionId',    asyncHandler(getAnalysis));

module.exports = router;
