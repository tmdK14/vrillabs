const express = require('express');
const { getSubmissionStatus } = require('../controllers/submissionController');
const { asyncHandler }        = require('../middleware/errorHandler');
const { statusLimiter }       = require('../middleware/rateLimiter');

const router = express.Router();

router.get('/submission-status/:id', statusLimiter, asyncHandler(getSubmissionStatus));

module.exports = router;
