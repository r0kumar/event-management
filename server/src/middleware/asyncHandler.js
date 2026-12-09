/**
 * Wraps an async Express route handler so rejected promises are forwarded
 * to the centralized errorHandler middleware instead of hanging requests.
 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
