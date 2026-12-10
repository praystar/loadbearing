import { AppError } from '../utils/AppError.js';

export function notFoundHandler(req, _res, next) {
  next(AppError.notFound(`${req.method} ${req.path}`));
}

/** The one place where errors become responses, so every failure has the same shape. */
// Express recognises error handlers by their four parameters.
export function errorHandler(error, _req, res, _next) {
  let known = error;
  if (error.type === 'entity.parse.failed') {
    known = AppError.badRequest('Request body is not valid JSON');
  } else if (error.type === 'entity.too.large') {
    known = new AppError(413, 'TOO_LARGE', 'Request body is too large');
  }

  if (known instanceof AppError) {
    const { status, code, message, details } = known;
    return res.status(status).json({ error: { code, message, details } });
  }

  console.error(error);
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
  });
}
