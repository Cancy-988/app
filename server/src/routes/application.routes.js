import { Router } from 'express';
import * as applicationController from '../controllers/application.controller.js';
import { authRequired } from '../middlewares/auth.js';
import { checkId } from '../middlewares/checkId.js';
import { validate } from '../middlewares/validate.js';
import {
  createApplicationSchema,
  listQuerySchema,
  updateApplicationSchema,
} from '../schemas/application.schema.js';

export const applicationRouter = Router();

applicationRouter.use(authRequired);
applicationRouter.param('id', checkId);

applicationRouter
  .route('/')
  .get(validate(listQuerySchema, 'query'), applicationController.list)
  .post(validate(createApplicationSchema), applicationController.create);
applicationRouter
  .route('/:id')
  .get(applicationController.getOne)
  .patch(validate(updateApplicationSchema), applicationController.update)
  .delete(applicationController.remove);
