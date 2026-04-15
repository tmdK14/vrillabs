'use strict';

const express = require('express');
const { getPrices, checkAccess, verifyPayment, buildSolTx } = require('../controllers/paymentController');
const { joinWaitlist, getWaitlistStatus } = require('../controllers/waitlistController');
const { asyncHandler } = require('../middleware/errorHandler');
const { paymentVerifyLimiter, buildTxLimiter } = require('../middleware/rateLimiter');
const { requireAuthenticatedUser } = require('../middleware/userAuth');

const router = express.Router();

router.get('/payment/prices',            asyncHandler(getPrices));
router.get('/payment/access/:userKey',   requireAuthenticatedUser, asyncHandler(checkAccess));
router.post('/payment/verify',           requireAuthenticatedUser, paymentVerifyLimiter, asyncHandler(verifyPayment));
router.post('/payment/build-sol-tx',     requireAuthenticatedUser, buildTxLimiter,       asyncHandler(buildSolTx));

// Waitlist
router.get('/payment/waitlist/me',       requireAuthenticatedUser, asyncHandler(getWaitlistStatus));
router.post('/payment/waitlist',         requireAuthenticatedUser, asyncHandler(joinWaitlist));

module.exports = router;
