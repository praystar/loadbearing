import { Link, useNavigate, useParams } from 'react-router';
import { request } from '../api.js';
import { Choices } from '../components/Choices.jsx';
import { Field } from '../components/Field.jsx';
import { PageState } from '../components/PageState.jsx';
import { useApi } from '../hooks/useApi.js';
import { useForm } from '../hooks/useForm.js';
import { validateDecision } from '../utils/validate.js';

const idsOf = (items = []) => items.map(({ _id }) => _id);

/** Loads the available links, and the record when editing, before showing the form. */
export function DecisionForm() {
  const { id } = useParams();
  const assumptions = useApi('/assumptions');
  const decisions = useApi('/decisions');
  const saved = useApi(id ? `/decisions/${id}` : null);

  const needed = id ? [assumptions, decisions, saved] : [assumptions, decisions];
  const failed = needed.filter(({ error }) => error);
  if (needed.some(({ data }) => !data)) {
    const reload = () => failed.forEach((item) => item.reload());
    return <PageState error={failed[0]?.error} reload={reload} />;
  }
  return (
    <Form
      key={id ?? 'new'}
      saved={saved.data}
      assumptions={assumptions.data}
      decisions={decisions.data.filter(({ _id }) => _id !== id)}
    />
  );
}

function Form({ saved, assumptions, decisions }) {
  const navigate = useNavigate();
  const { values, errors, formProps, field, set, formError, saving } = useForm({
    initial: {
      title: saved?.title ?? '',
      choice: saved?.choice ?? '',
      owner: saved?.owner ?? '',
      status: saved?.status ?? 'active',
      assumptions: idsOf(saved?.assumptions),
      dependsOn: idsOf(saved?.dependsOn),
    },
    validate: validateDecision,
    submit: async (body) => {
      const { _id } = saved
        ? await request(`/decisions/${saved._id}`, { method: 'PUT', body })
        : await request('/decisions', { method: 'POST', body });
      navigate(`/decisions/${_id}`);
    },
  });

  return (
    <form className="form" {...formProps}>
      <h1>{saved ? 'Edit decision' : 'Add decision'}</h1>
      <Field
        label="What did you decide?"
        hint="For example, “Run a single API server”."
        {...field('title')}
      />
      <Field as="textarea" rows="3" label="Why is this the right choice?" {...field('choice')} />
      <div className="field-row">
        <Field label="Owner" {...field('owner')} />
        {saved ? (
          <Field as="select" label="Status" {...field('status')}>
            <option value="active">Active</option>
            <option value="superseded">Superseded</option>
          </Field>
        ) : null}
      </div>
      <Choices
        legend="Which assumptions does it rest on?"
        hint="Pick the ones that would make you think again if they turned out to be false."
        empty="No assumptions yet. Add one first, or pick an earlier decision below."
        name="assumptions"
        value={values.assumptions}
        onChange={(value) => set('assumptions', value)}
        error={errors.assumptions}
        options={assumptions.map(({ _id, statement, state }) => ({ id: _id, label: statement, state }))}
      />
      <Choices
        legend="Which earlier decisions does it depend on?"
        hint="If one of these is at risk, this decision is too."
        empty="No other decisions yet."
        name="dependsOn"
        value={values.dependsOn}
        onChange={(value) => set('dependsOn', value)}
        error={errors.dependsOn}
        options={decisions.map(({ _id, title, health, status }) => ({
          id: _id,
          label: title,
          state: health ?? status,
        }))}
      />
      {formError ? <p className="form-error" role="alert">{formError}</p> : null}
      <div className="actions">
        <button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save decision'}</button>
        <Link className="button" to={saved ? `/decisions/${saved._id}` : '/decisions'}>Cancel</Link>
      </div>
    </form>
  );
}
