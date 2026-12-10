import express from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { getActivities } from '../controllers/activity.controller.js';

const router = express.Router();

router.get('/:projectId/activities', authenticate, getActivities);

export default router;