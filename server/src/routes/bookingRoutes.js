import { Router } from 'express';
import * as controller from '../controllers/bookingController.js';
import { validate } from '../middleware/validate.js';
import { bookingBody, bookingQuery, idParams } from '../validation/schemas.js';

export const bookingRoutes = Router();

bookingRoutes
  .route('/')
  .get(validate({ query: bookingQuery }), controller.list)
  .post(validate({ body: bookingBody }), controller.create);

bookingRoutes.patch('/:id/cancel', validate({ params: idParams }), controller.cancel);
