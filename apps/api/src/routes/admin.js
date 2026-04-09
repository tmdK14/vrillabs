const express = require('express');
const {
  listSubmissions,
  getViewUrl,
  approveSubmission,
  rejectSubmission,
} = require('../controllers/adminController');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

/**
 * Middleware: verify admin secret passed as Bearer token.
 * Header:  Authorization: Bearer <ADMIN_SECRET>
 */
function requireAdmin(req, res, next) {
  const auth = req.headers['authorization'] || '';
  const [scheme, token] = auth.split(' ');

  if (scheme !== 'Bearer' || !token || token !== process.env.ADMIN_SECRET) {
    return res.status(401).json({ error: 'Unauthorised' });
  }
  next();
}

router.use(requireAdmin);

router.get('/admin/submissions',             asyncHandler(listSubmissions));
router.get('/admin/submission/:id/view-url', asyncHandler(getViewUrl));
router.post('/admin/approve/:id',            asyncHandler(approveSubmission));
router.post('/admin/reject/:id',             asyncHandler(rejectSubmission));

module.exports = router;
