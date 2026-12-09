import { asyncHandler } from '../middleware/asyncHandler.js';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  getClearCookieOptions,
  loginOrganization,
  registerOrganization,
  updateOrganizationProfile,
} from '../services/authService.js';

/**
 * POST /api/auth/register
 */
export const register = asyncHandler(async (req, res) => {
  const { organization, token } = await registerOrganization({
    ...req.body,
    file: req.file,
  });

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  res.status(201).json({ organization });
});

/**
 * POST /api/auth/login
 */
export const login = asyncHandler(async (req, res) => {
  const { organization, token } = await loginOrganization(req.body);

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  res.status(200).json({ organization });
});

/**
 * POST /api/auth/logout
 */
export function logout(_req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());
  res.status(200).json({ message: 'Logged out successfully' });
}

/**
 * GET /api/auth/me
 */
export function me(req, res) {
  res.status(200).json({ organization: req.organization });
}

/**
 * PATCH /api/auth/me
 */
export const updateMe = asyncHandler(async (req, res) => {
  const organization = await updateOrganizationProfile(
    req.user.id,
    req.body,
    req.file
  );
  res.status(200).json({ organization });
});
