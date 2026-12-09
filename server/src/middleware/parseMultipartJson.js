import { AppError } from '../utils/AppError.js';

/**
 * Parse JSON-serialized nested fields (e.g. venue, organizer, contact) when
 * a request arrives as multipart/form-data alongside image uploads.
 */
export function parseMultipartJson(fieldNames = []) {
  return (req, _res, next) => {
    if (!req.body || typeof req.body !== 'object') {
      return next();
    }

    for (const field of fieldNames) {
      const value = req.body[field];
      if (typeof value === 'string') {
        const trimmed = value.trim();
        if (trimmed === '') {
          delete req.body[field];
          continue;
        }
        try {
          req.body[field] = JSON.parse(trimmed);
        } catch {
          return next(
            new AppError('Validation failed', 400, [
              { field, message: `Invalid JSON format for ${field}` },
            ])
          );
        }
      }
    }

    return next();
  };
}
