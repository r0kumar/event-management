import mongoose from 'mongoose';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env.js';

/**
 * Fallback 404 handler for unmatched routes.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({ message: 'Route not found' });
}

/**
 * Centralized Express error handler.
 * Always returns consistent JSON: { message, errors? }.
 */
export function errorHandler(err, req, res, _next) {
  // Operational errors thrown intentionally by services/middleware
  if (err.isOperational) {
    const payload = { message: err.message };
    if (err.errors) {
      payload.errors = err.errors;
    }
    return res.status(err.statusCode).json(payload);
  }

  // Zod schema validation failures
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: err.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      })),
    });
  }

  // Multer upload limit / multipart parsing errors
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `Image size must not exceed ${env.uploadMaxMb}MB`
        : err.message || 'File upload failed';
    return res.status(400).json({ message });
  }

  // Malformed JSON request payload
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ message: 'Invalid JSON request body' });
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return res.status(400).json({
      message: 'Validation failed',
      errors,
    });
  }

  // Mongoose invalid ObjectId cast error
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid resource ID' });
  }

  // MongoDB duplicate key error (e.g. unique email index)
  if (err.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    const fieldLabel = fields[0] || 'resource';
    return res.status(409).json({
      message: `An account or record with that ${fieldLabel} already exists`,
    });
  }

  // JWT verification failures
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({ message: 'Authentication required' });
  }

  // Disconnected database fail-fast response
  if (
    mongoose.connection.readyState !== 1 &&
    (err.name === 'MongooseError' || err.name === 'MongoNotConnectedError')
  ) {
    return res.status(503).json({
      message:
        'Database is not connected. Configure MONGODB_URI and JWT_SECRET in server/.env, restart the server, and run npm --prefix server run seed.',
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  if (statusCode >= 500) {
    console.error('[error]', err);
  }

  const message =
    statusCode >= 500 && env.isProduction
      ? 'Internal server error'
      : err.message || 'Internal server error';

  return res.status(statusCode).json({ message });
}
