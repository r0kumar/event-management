import mongoSanitize from 'express-mongo-sanitize';
import { AppError } from '../utils/AppError.js';

/**
 * Validates req[source] ('body' | 'query' | 'params') against a Zod schema.
 * Sanitizes NoSQL operators first (covers multipart bodies parsed after app middleware)
 * and replaces req[source] with the parsed result so unknown keys are stripped.
 */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    if (req[source] && typeof req[source] === 'object') {
      mongoSanitize.sanitize(req[source]);
    }

    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new AppError('Validation failed', 400, errors));
    }

    req[source] = result.data;
    return next();
  };
}
