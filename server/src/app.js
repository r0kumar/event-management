import fs from 'fs';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import { env } from './config/env.js';
import healthRoutes from './routes/healthRoutes.js';

const app = express();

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
      // Allow non-browser requests (no Origin header) and allow-listed origins
      if (!origin || env.corsOrigins.includes(origin)) {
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

// 404 fallback for unmatched API or server routes
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Consistent JSON error handler ({ message, errors? })
app.use((err, req, res, _next) => {
  const statusCode = err.statusCode || err.status || 500;
  const message =
    statusCode >= 500 && env.isProduction
      ? 'Internal server error'
      : err.message || 'Internal server error';

  if (statusCode >= 500) {
    console.error('[error]', err);
  }

  const payload = { message };
  if (err.errors) {
    payload.errors = err.errors;
  }

  res.status(statusCode).json(payload);
});

export default app;
