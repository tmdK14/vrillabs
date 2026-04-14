'use strict';

const express = require('express');
const { getPrices, checkAccess, verifyPayment, buildSolTx } = require('../controllers/paymentController');
const { asyncHandler } = require('../middleware/errorHandler');
const { paymentVerifyLimiter, buildTxLimiter } = require('../middleware/rateLimiter');
const { requireAuthenticatedUser } = require('../middleware/userAuth');

const router = express.Router();

router.get('/payment/prices',            asyncHandler(getPrices));
router.get('/payment/access/:userKey',   requireAuthenticatedUser, asyncHandler(checkAccess));
router.post('/payment/verify',           requireAuthenticatedUser, paymentVerifyLimiter, asyncHandler(verifyPayment));
router.post('/payment/build-sol-tx',     requireAuthenticatedUser, buildTxLimiter,       asyncHandler(buildSolTx));

module.exports = router;
