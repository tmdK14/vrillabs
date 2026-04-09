/**
 * Central async error wrapper — wraps controller functions so thrown errors
 * are forwarded to the Express error handler without try/catch boilerplate.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = { asyncHandler };
