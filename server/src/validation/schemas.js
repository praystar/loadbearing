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
const email = z
  .string('Email is required')
  .trim()
  .toLowerCase()
  .max(254, 'Email must be 254 characters or fewer')
  .pipe(z.email('Enter an email address, like name@example.com'));
const newPassword = z
  .string('Password is required')
  .min(8, 'Use at least 8 characters')
  .max(128, 'Use 128 characters or fewer');
// An existing password is only compared, so it needs no rules of its own.
const oldPassword = z.string('Password is required').min(1, 'Password is required').max(128, 'Use 128 characters or fewer');
const ownerId = z.string('Choose an owner').regex(/^[a-f\d]{24}$/i, 'Choose an owner');
const inviteCode = z.string('Invite code is required').trim().min(1, 'Invite code is required').max(100);
const search = z.string().trim().max(100).optional();

export const idParams = z.object({ id: objectId });
export const inviteParams = z.object({ code: inviteCode });

export const signUpBody = z.object({ name: text('Name', 60), email, password: newPassword });
export const logInBody = z.object({ email, password: oldPassword });
export const renameBody = z.object({ name: text('Name', 60) });
export const passwordBody = z.object({ currentPassword: oldPassword, password: newPassword });

export const teamBody = z.object({ name: text('Team name', 60) });
export const joinBody = z.object({ code: inviteCode });
export const invitationBody = z.object({ email });

// Status is left out on purpose: it only changes through a check, which records why.
export const assumptionBody = z.object({
  statement: text('Statement', 200),
  ownerId,
  confidence: z.enum(CONFIDENCE_LEVELS, 'Choose low, medium or high'),
  signpost: text('Warning sign', 300),
  reviewBy: date,
});

export const assumptionQuery = z.object({
  search,
  state: z.enum(['holding', 'overdue', 'broken']).optional(),
});

const checkFields = { note: text('Note', 500) };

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
    ownerId,
    assumptions: idList,
    dependsOn: idList,
    status: z.enum(DECISION_STATUSES, 'Choose a valid status').default('active'),
  })
  .refine(({ assumptions, dependsOn }) => assumptions.length + dependsOn.length > 0, {
    path: ['assumptions'],
    message: 'Choose at least one assumption or earlier decision',
  });

export const workflowBody = z.object({
  name: text('Name', 80),
  steps: z
    .array(text('Step', 200), 'Add at least one step')
    .min(1, 'Add at least one step')
    .max(20, 'Use 20 steps or fewer'),
});

export const draftBody = z.object({ request: text('Request', 500) });

// null unlinks the workflow.
export const linkBody = z.object({ workflowId: objectId.nullable() });

export const stepParams = z.object({
  id: objectId,
  index: z.coerce.number('No such step').int('No such step').min(0, 'No such step'),
});
export const stepBody = z.object({ done: z.boolean('Say whether the step is done') });

export const decisionQuery = z.object({
  search,
  health: z.enum(['sound', 'unverified', 'at-risk']).optional(),
});
