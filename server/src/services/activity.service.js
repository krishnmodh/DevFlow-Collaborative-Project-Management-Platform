import { prisma } from '../config/database.js';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const SAFE_METADATA_FIELDS = [
  'taskTitle',
  'projectName',
  'oldStatus',
  'newStatus',
  'commentPreview'
];

function sanitizeMetadata(metadata) {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return null;
  }

  const safeMetadata = {};

  for (const field of SAFE_METADATA_FIELDS) {
    if (typeof metadata[field] === 'string') {
      safeMetadata[field] = metadata[field].slice(0, 200);
    }
  }

  return safeMetadata;
}

export function createActivityService(database) {
  return {
    async getProjectActivities({
      projectId,
      userId,
      page = DEFAULT_PAGE,
      limit = DEFAULT_LIMIT
    }) {
      if (
        !Number.isInteger(page) ||
        !Number.isInteger(limit) ||
        page < 1 ||
        limit < 1 ||
        limit > MAX_LIMIT
      ) {
        const error = new Error('Invalid pagination parameters');
        error.statusCode = 400;
        throw error;
      }

      const project = await database.project.findFirst({
        where: {
          id: projectId,
          organization: {
            memberships: {
              some: { userId }
            }
          }
        },
        select: { id: true }
      });

      if (!project) {
        const error = new Error('Project not found');
        error.statusCode = 404;
        throw error;
      }

      const skip = (page - 1) * limit;

      const [activities, total] = await database.$transaction([
        database.activity.findMany({
          where: { projectId },
          orderBy: [
            { createdAt: 'desc' },
            { id: 'desc' }
          ],
          skip,
          take: limit,
          select: {
            id: true,
            action: true,
            entityType: true,
            entityId: true,
            metadata: true,
            createdAt: true,
            actor: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }),

        database.activity.count({
          where: { projectId }
        })
      ]);

      return {
        activities: activities.map(activity => ({
          ...activity,
          metadata: sanitizeMetadata(activity.metadata)
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      };
    }
  };
}

export const { getProjectActivities } = createActivityService(prisma);