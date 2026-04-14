'use strict';

const express = require('express');
const { getPrices, checkAccess, verifyPayment } = require('../controllers/paymentController');
const { asyncHandler } = require('../middleware/errorHandler');
const { paymentVerifyLimiter } = require('../middleware/rateLimiter');
const { requireAuthenticatedUser } = require('../middleware/userAuth');

const router = express.Router();

router.get('/payment/prices',          asyncHandler(getPrices));
router.get('/payment/access/:userKey', requireAuthenticatedUser, asyncHandler(checkAccess));
router.post('/payment/verify',         requireAuthenticatedUser, paymentVerifyLimiter, asyncHandler(verifyPayment));

module.exports = router;
