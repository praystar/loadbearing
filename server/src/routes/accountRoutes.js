import { Router } from 'express';
import * as controller from '../controllers/accountController.js';
import { requireUser } from '../middleware/session.js';
import { validate } from '../middleware/validate.js';
import { logInBody, passwordBody, renameBody, signUpBody } from '../validation/schemas.js';

export const accountRoutes = Router();

accountRoutes
  .route('/')
  .post(validate({ body: signUpBody }), controller.signUp)
  .get(requireUser, controller.getOwn)
  .patch(requireUser, validate({ body: renameBody }), controller.rename);

accountRoutes.put(
  '/password',
  requireUser,
  validate({ body: passwordBody }),
  controller.changePassword,
);

export const sessionRoutes = Router();

sessionRoutes
  .route('/')
  .post(validate({ body: logInBody }), controller.logIn)
  .delete(controller.logOut);
