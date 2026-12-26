import { Router } from 'express';
import { getHealth } from '../controllers/health.controller.js';
import { applicationRouter } from './application.routes.js';
import { createAuthRouter } from './auth.routes.js';

export function createApiRouter(limits) {
  const router = Router();

  router.get('/health', getHealth);
  router.use('/auth', createAuthRouter(limits));
  router.use('/applications', applicationRouter);

  return router;
}
