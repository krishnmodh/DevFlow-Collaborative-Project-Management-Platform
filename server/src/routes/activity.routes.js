import { Router } from 'express';
import { requireAuth } from '../middleware/require-auth.js';
import { validateRequest } from '../middleware/validate-request.js';
import { createActivityController } from '../controllers/activity.controller.js';
import {
  projectActivityParamsSchema,
  activityQuerySchema,
} from '../schemas/activity.schema.js';

export function createActivityRouter({
  service,
  authenticate = requireAuth,
} = {}) {
  const router = Router();

  const controller = createActivityController(service);

  router.get(
    '/:projectId/activities',
    authenticate,
    validateRequest({
      params: projectActivityParamsSchema,
      query: activityQuerySchema,
    }),
    controller,
  );

  return router;
}

export default createActivityRouter();