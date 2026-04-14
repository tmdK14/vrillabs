'use strict';

const express = require('express');
const { getPrices, checkAccess, verifyPayment } = require('../controllers/paymentController');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

router.get('/payment/prices',          asyncHandler(getPrices));
router.get('/payment/access/:userKey', asyncHandler(checkAccess));
router.post('/payment/verify',         asyncHandler(verifyPayment));

module.exports = router;
