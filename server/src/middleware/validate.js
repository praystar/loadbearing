import { AppError } from '../utils/AppError.js';

/**
 * Checks parts of the request against Zod schemas, e.g. validate({ body, params }).
 * Cleaned values go on req.valid, so controllers never read unchecked input.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    req.valid = {};
    const details = [];

    for (const [part, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[part] ?? {});
      if (result.success) {
        req.valid[part] = result.data;
      } else {
        details.push(
          ...result.error.issues.map(({ path, message }) => ({ field: path.join('.'), message })),
        );
      }
    }

    if (details.length) throw AppError.badRequest('Some fields are invalid', details);
    next();
  };
}
