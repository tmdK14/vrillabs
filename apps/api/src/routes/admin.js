const express  = require('express');
const crypto   = require('crypto');
const {
  listSubmissions,
  getViewUrl,
  approveSubmission,
  rejectSubmission,
  downloadAll,
  deleteSubmissions,
  listBiohackerAnalyses,
  getBiohackerInputUrl,
  getBiohackerPdfUrl,
  deleteBiohackerAnalyses,
} = require('../controllers/adminController');
const { listPayments, grantAccess, revokeAccess } = require('../controllers/paymentController');
const { listWaitlist, approveWaitlist, rejectWaitlist } = require('../controllers/waitlistController');
const { asyncHandler } = require('../middleware/errorHandler');
const { adminLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

/**
 * Middleware: verify admin secret passed as Bearer token.
 * Uses constant-time comparison to prevent timing attacks.
 */
function requireAdmin(req, res, next) {
  const auth             = req.headers['authorization'] || '';
  const [scheme, token]  = auth.split(' ');
  const secret           = process.env.ADMIN_SECRET || '';

  const provided = Buffer.from(token  || '');
  const expected = Buffer.from(secret);
  const valid    = provided.length === expected.length &&
                   crypto.timingSafeEqual(provided, expected);

  if (scheme !== 'Bearer' || !token || !valid) {
    return res.status(401).json({ error: 'Unauthorised' });
  }
  next();
}

router.use(adminLimiter);
router.use(requireAdmin);

router.get('/submissions',                    asyncHandler(listSubmissions));
router.get('/download-all',                   asyncHandler(downloadAll));
router.get('/submission/:id/view-url',        asyncHandler(getViewUrl));
router.post('/approve/:id',                   asyncHandler(approveSubmission));
router.post('/reject/:id',                    asyncHandler(rejectSubmission));
router.post('/delete',                        asyncHandler(deleteSubmissions));

router.get('/biohacker',                      asyncHandler(listBiohackerAnalyses));
router.get('/biohacker/:id/input-url',        asyncHandler(getBiohackerInputUrl));
router.get('/biohacker/:id/pdf-url',          asyncHandler(getBiohackerPdfUrl));
router.post('/biohacker/delete',              asyncHandler(deleteBiohackerAnalyses));

router.get('/payments',                        asyncHandler(listPayments));
router.post('/grant-access',                   asyncHandler(grantAccess));
router.delete('/revoke-access',                asyncHandler(revokeAccess));

router.get('/waitlist',                        asyncHandler(listWaitlist));
router.post('/waitlist/:id/approve',           asyncHandler(approveWaitlist));
router.post('/waitlist/:id/reject',            asyncHandler(rejectWaitlist));

module.exports = router;
