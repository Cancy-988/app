import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { authRequired } from '../middlewares/auth.js';
import { createAuthLimiter, createRefreshLimiter } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import {
  changePasswordSchema,
  deleteAccountSchema,
  loginSchema,
  registerSchema,
  updateMeSchema,
} from '../schemas/auth.schema.js';

export function createAuthRouter({ authLimit, refreshLimit } = {}) {
  const router = Router();
  const authLimiter = createAuthLimiter(authLimit);

  router.post('/register', authLimiter, validate(registerSchema), authController.register);
  router.post('/login', authLimiter, validate(loginSchema), authController.login);
  router.post('/refresh', createRefreshLimiter(refreshLimit), authController.refresh);
  router.post('/logout', authController.logout);

  router
    .route('/me')
    .get(authRequired, authController.getMe)
    .patch(authRequired, validate(updateMeSchema), authController.updateMe)
    .delete(authRequired, validate(deleteAccountSchema), authController.deleteAccount);
  router.patch(
    '/password',
    authRequired,
    validate(changePasswordSchema),
    authController.changePassword,
  );

  return router;
}
