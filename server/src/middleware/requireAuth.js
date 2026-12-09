import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Organization } from '../models/Organization.js';
import { AppError } from '../utils/AppError.js';
import {
  AUTH_COOKIE_NAME,
  toSafeOrganization,
} from '../services/authService.js';
import { asyncHandler } from './asyncHandler.js';

/**
 * Authenticate requests using the httpOnly JWT cookie, load the live
 * Organization record to enforce isActive, and attach req.user + req.organization.
 */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    throw new AppError('Authentication required', 401);
  }

  if (!env.jwtSecret) {
    throw new AppError('Server configuration error: JWT_SECRET is not set', 500);
  }

  const payload = jwt.verify(token, env.jwtSecret);
  if (!payload?.sub || !mongoose.Types.ObjectId.isValid(payload.sub)) {
    throw new AppError('Authentication required', 401);
  }

  const org = await Organization.findById(payload.sub);

  if (!org) {
    throw new AppError('Authentication required', 401);
  }

  if (!org.isActive) {
    throw new AppError('Organization account is inactive', 403);
  }

  req.user = {
    id: org._id.toString(),
    role: org.role,
    email: org.email,
  };
  req.organization = toSafeOrganization(org);

  next();
});
