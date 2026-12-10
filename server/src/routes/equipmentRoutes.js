import { Router } from 'express';
import * as controller from '../controllers/equipmentController.js';
import { validate } from '../middleware/validate.js';
import {
  availabilityQuery,
  equipmentBody,
  equipmentQuery,
  idParams,
} from '../validation/schemas.js';

export const equipmentRoutes = Router();

equipmentRoutes
  .route('/')
  .get(validate({ query: equipmentQuery }), controller.list)
  .post(validate({ body: equipmentBody }), controller.create);

equipmentRoutes
  .route('/:id')
  .get(validate({ params: idParams }), controller.getOne)
  .put(validate({ params: idParams, body: equipmentBody }), controller.update)
  .delete(validate({ params: idParams }), controller.remove);

equipmentRoutes.get(
  '/:id/availability',
  validate({ params: idParams, query: availabilityQuery }),
  controller.availability,
);
