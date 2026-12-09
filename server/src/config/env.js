import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Resolve server root so .env loads reliably regardless of cwd
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..', '..');

dotenv.config({ path: path.join(serverRoot, '.env') });

// Parse comma-separated CORS origins from env, trimming trailing slashes
const rawOrigins =
  process.env.CORS_ORIGINS || process.env.CLIENT_URL || 'http://localhost:5173';
const corsOrigins = rawOrigins
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

// Fail fast in production if critical secrets are missing
if (isProduction && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

const rawSameSite = (
  process.env.COOKIE_SAME_SITE || (isProduction ? 'none' : 'lax')
).toLowerCase();
const cookieSameSite = ['lax', 'strict', 'none'].includes(rawSameSite)
  ? rawSameSite
  : isProduction
  ? 'none'
  : 'lax';

export const env = Object.freeze({
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  corsOrigins,
  cookieSameSite,
  uploadMaxMb: Number(process.env.UPLOAD_MAX_MB) || 2,
  uploadsDir: path.join(serverRoot, 'uploads'),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'Event Platform <noreply@example.com>',
  },
});
