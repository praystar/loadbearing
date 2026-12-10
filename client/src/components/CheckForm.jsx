import { request } from '../api.js';
import { useForm } from '../hooks/useForm.js';
import { localDate } from '../utils/dates.js';
import { validateCheck } from '../utils/validate.js';
import { Field } from './Field.jsx';

const RESULTS = [['held', 'It still holds'], ['broke', 'It broke']];

/** Records whether an assumption held or broke, and what was seen. */
export function CheckForm({ assumptionId, onSaved }) {
  const { values, formProps, field, set, formError, saving } = useForm({
    initial: { result: 'held', note: '', by: '', reviewBy: localDate(90) },
    validate: (input) => validateCheck(input, localDate()),
    submit: async ({ reviewBy, ...check }) => {
      const updated = await request(`/assumptions/${assumptionId}/checks`, {
        method: 'POST',
        // Only an assumption that still holds needs another review date.
        body: check.result === 'held' ? { ...check, reviewBy } : check,
      });
      set('note', '');
      onSaved(updated);
    },
  });
  const held = values.result === 'held';

  return (
    <form className="check-form" {...formProps}>
      <fieldset className="radios">
        <legend>What did you find?</legend>
        {RESULTS.map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="result"
              checked={values.result === value}
              onChange={() => set('result', value)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <Field as="textarea" rows="2" label="What did you see?" {...field('note')} />
      <div className="field-row">
        <Field label="Your name" {...field('by')} />
        {held ? (
          <Field type="date" label="Check again by" min={localDate()} {...field('reviewBy')} />
        ) : null}
      </div>
      {formError ? <p className="form-error" role="alert">{formError}</p> : null}
      <button className={held ? 'primary' : 'danger'} disabled={saving}>
        {saving ? 'Saving…' : 'Record check'}
      </button>
    </form>
  );
}
