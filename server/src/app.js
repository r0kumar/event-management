import fs from 'fs';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import { env } from './config/env.js';
import {
  errorHandler,
  notFoundHandler,
} from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';

const app = express();

// Trust the first reverse proxy hop in production so rate limiters and
// Secure cookies (SameSite=None; Secure) work behind HTTPS load balancers
if (env.isProduction) {
  app.set('trust proxy', 1);
}

// Ensure local upload directory exists (ephemeral on free hosting; gitignored)
fs.mkdirSync(env.uploadsDir, { recursive: true });

// Security headers; allow cross-origin <img> loading of uploaded assets
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Restrict browser cross-origin access to configured allow-list
app.use(
  cors({
    origin(origin, callback) {
      const normalizedOrigin = origin ? origin.replace(/\/+$/, '') : '';
      // Allow non-browser requests (no Origin header) and allow-listed origins
      if (!origin || env.corsOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }
      const err = new Error('Origin not allowed by CORS');
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
  })
);

// HTTP request logging
app.use(morgan(env.isProduction ? 'combined' : 'dev'));

// Body size limits & cookie parsing
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(cookieParser());

// Strip MongoDB operators ($gt, $ne, dotted keys) from user input
app.use(mongoSanitize());

// Serve uploaded images statically
app.use('/uploads', express.static(env.uploadsDir));

// API routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/public', publicRoutes);

// 404 fallback and centralized error handling ({ message, errors? })
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
