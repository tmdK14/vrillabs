'use strict';

const express = require('express');
const {
  createOrder,
  getAccess,
  confirmPrivyTx,
  moonpayWebhook,
  paydropWebhook,
} = require('../controllers/ordersController');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

// Webhooks need raw body for signature verification
router.post('/orders/webhook/moonpay', express.raw({ type: '*/*' }), asyncHandler(moonpayWebhook));
router.post('/orders/webhook/paydrop', express.raw({ type: '*/*' }), asyncHandler(paydropWebhook));

// Public
router.post('/orders/create',            asyncHandler(createOrder));
router.get('/orders/access/:userKey',    asyncHandler(getAccess));
router.post('/orders/:id/confirm-privy', asyncHandler(confirmPrivyTx));

module.exports = router;
