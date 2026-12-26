import { Router } from 'express';
import * as statsController from '../controllers/stats.controller.js';
import { authRequired } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { statsQuerySchema } from '../schemas/stats.schema.js';

export const statsRouter = Router();

statsRouter.get(
  '/overview',
  authRequired,
  validate(statsQuerySchema, 'query'),
  statsController.getOverview,
);
