// The same limits as server/src/validation/schemas.js. The server has the final say;
// checking here first means people see mistakes without waiting for a request.

const text = (label, max) => (value) => {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required`;
  return trimmed.length > max ? `${label} must be ${max} characters or fewer` : null;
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

export const validateAssumption = (values) =>
  check(
    {
      statement: text('Statement', 200),
      signpost: text('Warning sign', 300),
      owner: text('Owner', 60),
      reviewBy: reviewDate,
    },
    values,
  );

export function validateDecision(values) {
  const errors = check(
    { title: text('Title', 120), choice: text('Reason', 1000), owner: text('Owner', 60) },
    values,
  );
  if (!values.assumptions.length && !values.dependsOn.length) {
    errors.assumptions = 'Choose at least one assumption or earlier decision';
  }
  return errors;
}

export function validateCheck(values, today) {
  const rules = { note: text('Note', 500), by: text('Your name', 60) };
  if (values.result === 'held') {
    rules.reviewBy = (value) =>
      reviewDate(value) ?? (value < today ? 'The next review cannot be in the past' : null);
  }
  return check(rules, values);
}
