import { Link, useNavigate, useParams } from 'react-router';
import { request } from '../api.js';
import { Choices } from '../components/Choices.jsx';
import { Field } from '../components/Field.jsx';
import { OwnerField, firstOwner } from '../components/OwnerField.jsx';
import { waitFor } from '../components/PageState.jsx';
import { useAccount } from '../hooks/useAccount.jsx';
import { useApi } from '../hooks/useApi.js';
import { useForm } from '../hooks/useForm.js';
import { validateDecision } from '../utils/validate.js';

const idsOf = (items = []) => items.map(({ _id }) => _id);

/** Loads the team and the available links, and the record when editing, before showing the form. */
export function DecisionForm() {
  const { id } = useParams();
  const team = useApi('/team');
  const assumptions = useApi('/assumptions');
  const decisions = useApi('/decisions');
  const saved = useApi(id ? `/decisions/${id}` : null);

  return (
    waitFor(team, assumptions, decisions, ...(id ? [saved] : [])) ?? (
      <Form
        key={id ?? 'new'}
        saved={saved.data}
        members={team.data.members}
        assumptions={assumptions.data}
        decisions={decisions.data.filter(({ _id }) => _id !== id)}
      />
    )
  );
}

function Form({ saved, members, assumptions, decisions }) {
  const { account } = useAccount();
  const navigate = useNavigate();
  const { values, errors, formProps, field, set, formError, saving } = useForm({
    initial: {
      title: saved?.title ?? '',
      choice: saved?.choice ?? '',
      ownerId: firstOwner(saved, members, account),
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
        <OwnerField label="Owner" members={members} saved={saved} {...field('ownerId')} />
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
