import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

/**
 * Factory for JSON rate limiters returning consistent { message } payloads.
 */
export function createRateLimiter({ windowMs, max, message, skip }) {
  return rateLimit({
    windowMs,
    max,
    skip,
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

// Strict limit on public event registration submissions
export const publicRegisterLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  skip: () => env.nodeEnv === 'test',
  message: 'Too many registration attempts. Please try again in 15 minutes.',
});
