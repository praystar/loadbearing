import { Router } from 'express';
import * as controller from '../controllers/decisionController.js';
import { validate } from '../middleware/validate.js';
import { decisionBody, decisionQuery, idParams } from '../validation/schemas.js';

export const decisionRoutes = Router();

decisionRoutes
  .route('/')
  .get(validate({ query: decisionQuery }), controller.list)
  .post(validate({ body: decisionBody }), controller.create);

decisionRoutes
  .route('/:id')
  .get(validate({ params: idParams }), controller.getOne)
  .put(validate({ params: idParams, body: decisionBody }), controller.update)
  .delete(validate({ params: idParams }), controller.remove);
