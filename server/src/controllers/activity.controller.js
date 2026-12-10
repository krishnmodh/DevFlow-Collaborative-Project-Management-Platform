import { getProjectActivities } from '../services/activity.service.js';
import { parsePagination } from '../utils/pagination.js';
import { sendSuccess } from '../utils/api-response.js';

export function createActivityController(
  service = { getProjectActivities },
) {
  return async function getActivities(req, res, next) {
    try {
      const { page, limit } = parsePagination(req.validated.query);

      const result = await service.getProjectActivities({
        projectId: req.validated.params.projectId,
        userId: req.user.id,
        page,
        limit,
      });

      return sendSuccess(res, {
        message: 'Project activities fetched successfully',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  };
}

export const getActivities = createActivityController();