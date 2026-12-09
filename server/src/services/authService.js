import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Organization } from '../models/Organization.js';
import { AppError } from '../utils/AppError.js';
import {
  saveUploadedImage,
  deleteUploadedImage,
} from '../middleware/upload.js';

export const AUTH_COOKIE_NAME = 'token';
const BCRYPT_COST = 10;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Strip sensitive internal fields and return a safe public-facing org DTO.
 */
export function toSafeOrganization(org) {
  return {
    id: org._id.toString(),
    name: org.name,
    email: org.email,
    phone: org.phone || '',
    logoUrl: org.logoUrl || '',
    description: org.description || '',
    role: org.role,
    isActive: org.isActive,
    createdAt: org.createdAt,
    updatedAt: org.updatedAt,
  };
}

/**
 * Cookie attributes for storing the 7-day JWT httpOnly cookie.
 */
export function getAuthCookieOptions() {
  const isCrossSite = env.cookieSameSite === 'none';
  return {
    httpOnly: true,
    sameSite: env.cookieSameSite,
    secure: env.isProduction || isCrossSite,
    maxAge: SEVEN_DAYS_MS,
    path: '/',
  };
}

export function getClearCookieOptions() {
  const isCrossSite = env.cookieSameSite === 'none';
  return {
    httpOnly: true,
    sameSite: env.cookieSameSite,
    secure: env.isProduction || isCrossSite,
    path: '/',
  };
}

export function signAuthToken(org) {
  if (!env.jwtSecret) {
    throw new AppError('Server configuration error: JWT_SECRET is not set', 500);
  }

  return jwt.sign(
    { sub: org._id.toString(), role: org.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

/**
 * Create a new organization account, optionally persisting an uploaded logo.
 */
export async function registerOrganization({
  name,
  email,
  phone,
  password,
  description,
  file,
}) {
  const existing = await Organization.exists({ email });
  if (existing) {
    throw new AppError('An organization with this email already exists', 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const logoUrl = await saveUploadedImage(file);

  try {
    const org = await Organization.create({
      name,
      email,
      phone,
      passwordHash,
      logoUrl,
      description,
    });

    const token = signAuthToken(org);
    return { organization: toSafeOrganization(org), token };
  } catch (err) {
    // Clean up saved logo if MongoDB insert fails (e.g. concurrent duplicate email)
    await deleteUploadedImage(logoUrl);
    throw err;
  }
}

/**
 * Verify credentials against stored passwordHash and ensure organization is active.
 */
export async function loginOrganization({ email, password }) {
  const org = await Organization.findOne({ email }).select('+passwordHash');

  if (!org) {
    throw new AppError('Invalid credentials', 401);
  }

  const isPasswordValid = await bcrypt.compare(password, org.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid credentials', 401);
  }

  if (!org.isActive) {
    throw new AppError('Organization account is inactive', 403);
  }

  const token = signAuthToken(org);
  return { organization: toSafeOrganization(org), token };
}
