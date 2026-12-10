import { z } from 'zod';

const uuid = z.string().uuid();

export const projectActivityParamsSchema = z.object({
  projectId: uuid,
}).strict();

export const activityQuerySchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
}).strict();
