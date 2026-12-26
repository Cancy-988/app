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
import { createInterviewSchema, updateInterviewSchema } from '../schemas/interview.schema.js';
import { changeStatusSchema } from '../schemas/transition.schema.js';

export const applicationRouter = Router();

applicationRouter.use(authRequired);
applicationRouter.param('id', checkId);
applicationRouter.param('interviewId', checkId);

applicationRouter
  .route('/')
  .get(validate(listQuerySchema, 'query'), applicationController.list)
  .post(validate(createApplicationSchema), applicationController.create);
applicationRouter
  .route('/:id')
  .get(applicationController.getOne)
  .patch(validate(updateApplicationSchema), applicationController.update)
  .delete(applicationController.remove);

applicationRouter.post(
  '/:id/status',
  validate(changeStatusSchema),
  applicationController.changeStatus,
);
applicationRouter.post('/:id/archive', applicationController.archive);
applicationRouter.post('/:id/restore', applicationController.restore);

applicationRouter.post(
  '/:id/interviews',
  validate(createInterviewSchema),
  applicationController.addInterview,
);
applicationRouter
  .route('/:id/interviews/:interviewId')
  .patch(validate(updateInterviewSchema), applicationController.updateInterview)
  .delete(applicationController.removeInterview);
