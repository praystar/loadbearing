import { Router } from 'express';
import * as controller from '../controllers/assumptionController.js';
import { validate } from '../middleware/validate.js';
import { assumptionBody, assumptionQuery, checkBody, idParams } from '../validation/schemas.js';

export const assumptionRoutes = Router();

assumptionRoutes
  .route('/')
  .get(validate({ query: assumptionQuery }), controller.list)
  .post(validate({ body: assumptionBody }), controller.create);

assumptionRoutes
  .route('/:id')
  .get(validate({ params: idParams }), controller.getOne)
  .put(validate({ params: idParams, body: assumptionBody }), controller.update)
  .delete(validate({ params: idParams }), controller.remove);

assumptionRoutes.post(
  '/:id/checks',
  validate({ params: idParams, body: checkBody }),
  controller.addCheck,
);
assumptionRoutes.get('/:id/impact', validate({ params: idParams }), controller.impact);
