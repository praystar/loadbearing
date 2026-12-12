import { Router } from 'express';
import * as controller from '../controllers/workflowController.js';
import { validate } from '../middleware/validate.js';
import { idParams, workflowBody } from '../validation/schemas.js';

export const workflowRoutes = Router();

workflowRoutes
  .route('/')
  .get(controller.list)
  .post(validate({ body: workflowBody }), controller.create);

workflowRoutes
  .route('/:id')
  .put(validate({ params: idParams, body: workflowBody }), controller.update)
  .delete(validate({ params: idParams }), controller.remove);
