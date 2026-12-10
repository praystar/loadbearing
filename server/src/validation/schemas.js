import { z } from 'zod';
import { CONFIDENCE_LEVELS } from '../models/Assumption.js';
import { DECISION_STATUSES } from '../models/Decision.js';
import { today } from '../utils/dates.js';

const objectId = z.string('Invalid id').regex(/^[a-f\d]{24}$/i, 'Invalid id');
const date = z.iso.date('Use a real date in YYYY-MM-DD format');
const text = (label, max) =>
  z
    .string(`${label} is required`)
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);
const idList = z
  .array(objectId)
  .max(50, 'Choose 50 or fewer')
  .default([])
  .transform((ids) => [...new Set(ids.map((id) => id.toLowerCase()))]);
const search = z.string().trim().max(100).optional();

export const idParams = z.object({ id: objectId });

// Status is left out on purpose: it only changes through a check, which records why.
export const assumptionBody = z.object({
  statement: text('Statement', 200),
  owner: text('Owner', 60),
  confidence: z.enum(CONFIDENCE_LEVELS, 'Choose low, medium or high'),
  signpost: text('Warning sign', 300),
  reviewBy: date,
});

export const assumptionQuery = z.object({
  search,
  state: z.enum(['holding', 'overdue', 'broken']).optional(),
});

const checkFields = { note: text('Note', 500), by: text('Your name', 60) };

export const checkBody = z.discriminatedUnion(
  'result',
  [
    z.object({ result: z.literal('broke'), ...checkFields }),
    z.object({
      result: z.literal('held'),
      ...checkFields,
      reviewBy: date.refine((value) => value >= today(), 'The next review cannot be in the past'),
    }),
  ],
  'Choose whether it held or broke',
);

export const decisionBody = z
  .object({
    title: text('Title', 120),
    choice: text('Reason', 1000),
    owner: text('Owner', 60),
    assumptions: idList,
    dependsOn: idList,
    status: z.enum(DECISION_STATUSES, 'Choose a valid status').default('active'),
  })
  .refine(({ assumptions, dependsOn }) => assumptions.length + dependsOn.length > 0, {
    path: ['assumptions'],
    message: 'Choose at least one assumption or earlier decision',
  });

export const decisionQuery = z.object({
  search,
  health: z.enum(['sound', 'unverified', 'at-risk']).optional(),
});
