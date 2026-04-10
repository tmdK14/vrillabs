const express                    = require('express');
const { getAnalysis }            = require('../controllers/analysisController');
const { asyncHandler }           = require('../middleware/errorHandler');

const router = express.Router();

router.get('/analysis/:submissionId', asyncHandler(getAnalysis));

module.exports = router;
