// The same limits as server/src/validation/schemas.js. The server has the final say;
// checking here first means people see mistakes without waiting for a request.

const text = (label, max) => (value) => {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required`;
  return trimmed.length > max ? `${label} must be ${max} characters or fewer` : null;
};
const ownerId = (value) => (value ? null : 'Choose an owner');
const name = text('Your name', 60);
const email = (value) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
    ? null
    : 'Enter an email address, like name@example.com';
const oldPassword = (value) => (value ? null : 'Enter your password');
const newPassword = (value) => {
  if (value.length < 8) return 'Use at least 8 characters';
  return value.length > 128 ? 'Use 128 characters or fewer' : null;
};
const reviewDate = (value) => (value ? null : 'Choose a review date');

function check(rules, values) {
  const errors = {};
  for (const [field, rule] of Object.entries(rules)) {
    const message = rule(values[field]);
    if (message) errors[field] = message;
  }
  return errors;
}

export const validateSignUp = (values) => check({ name, email, password: newPassword }, values);
export const validateLogIn = (values) => check({ email, password: oldPassword }, values);
export const validateName = (values) => check({ name }, values);
export const validatePasswordChange = (values) =>
  check({ currentPassword: oldPassword, password: newPassword }, values);
export const validateInvitation = (values) => check({ email }, values);
export const validateTeam = (values) => check({ name: text('Team name', 60) }, values);

export const validateAssumption = (values) =>
  check(
    {
      statement: text('Statement', 200),
      signpost: text('Warning sign', 300),
      ownerId,
      reviewBy: reviewDate,
    },
    values,
  );

export function validateDecision(values) {
  const errors = check(
    { title: text('Title', 120), choice: text('Reason', 1000), ownerId },
    values,
  );
  if (!values.assumptions.length && !values.dependsOn.length) {
    errors.assumptions = 'Choose at least one assumption or earlier decision';
  }
  return errors;
}

export function validateCheck(values, today) {
  const rules = { note: text('Note', 500) };
  if (values.result === 'held') {
    rules.reviewBy = (value) =>
      reviewDate(value) ?? (value < today ? 'The next review cannot be in the past' : null);
  }
  return check(rules, values);
}

/** Splits what was typed into steps, one per line, leaving out blank lines. */
export const stepLines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean);

export const validateWorkflow = (values) =>
  check(
    {
      name: text('Name', 80),
      steps: (value) => {
        const steps = stepLines(value);
        if (!steps.length) return 'Add at least one step';
        if (steps.length > 20) return 'Use 20 steps or fewer';
        return steps.some((step) => step.length > 200) ? 'Keep each step to 200 characters or fewer' : null;
      },
    },
    values,
  );
