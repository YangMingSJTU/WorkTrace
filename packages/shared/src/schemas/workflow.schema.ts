import { z } from 'zod';

export const updateStepSchema = z.object({
  action: z.string().optional(),
  target: z
    .object({
      elementType: z.string(),
      label: z.string(),
      location: z.string().optional(),
    })
    .optional(),
  value: z.string().optional(),
  description: z.string().optional(),
  expectedResult: z.string().optional(),
  notes: z.string().optional(),
});

export const addStepSchema = z.object({
  action: z.string(),
  target: z.object({
    elementType: z.string(),
    label: z.string(),
    location: z.string().optional(),
  }),
  value: z.string().optional(),
  description: z.string(),
  expectedResult: z.string().optional(),
  afterIndex: z.number().int().min(-1),
});

export const reorderStepsSchema = z.object({
  stepIds: z.array(z.string()),
});
