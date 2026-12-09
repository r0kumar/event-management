import rateLimit from 'express-rate-limit';

/**
 * Factory for JSON rate limiters returning consistent { message } payloads.
 */
export function createRateLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ message });
    },
  });
}

// Strict limit for login and signup routes to mitigate credential stuffing
export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts. Please try again in 15 minutes.',
});
