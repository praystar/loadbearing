import { Router } from 'express';
import * as controller from '../controllers/repairController.js';
import { validate } from '../middleware/validate.js';
import { idParams, stepBody, stepParams } from '../validation/schemas.js';

export const repairRoutes = Router();

repairRoutes.post(
  '/:id/steps/:index',
  validate({ params: stepParams, body: stepBody }),
  controller.tick,
);
repairRoutes.post('/:id/emails', validate({ params: idParams }), controller.resend);
