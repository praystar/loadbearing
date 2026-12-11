import { Link, useNavigate, useParams } from 'react-router';
import { request } from '../api.js';
import { Field } from '../components/Field.jsx';
import { OwnerField, firstOwner } from '../components/OwnerField.jsx';
import { waitFor } from '../components/PageState.jsx';
import { useAccount } from '../hooks/useAccount.jsx';
import { useApi } from '../hooks/useApi.js';
import { useForm } from '../hooks/useForm.js';
import { localDate } from '../utils/dates.js';
import { validateAssumption } from '../utils/validate.js';

/** Loads the team, and the record when editing, so that the form can start from its values. */
export function AssumptionForm() {
  const { id } = useParams();
  const team = useApi('/team');
  const saved = useApi(id ? `/assumptions/${id}` : null);
  return (
    waitFor(team, ...(id ? [saved] : [])) ?? (
      <Form key={id ?? 'new'} saved={saved.data} members={team.data.members} />
    )
  );
}

function Form({ saved, members }) {
  const { account } = useAccount();
  const navigate = useNavigate();
  const { formProps, field, formError, saving } = useForm({
    initial: {
      statement: saved?.statement ?? '',
      signpost: saved?.signpost ?? '',
      ownerId: firstOwner(saved, members, account),
      confidence: saved?.confidence ?? 'medium',
      reviewBy: saved?.reviewBy ?? localDate(90),
    },
    validate: validateAssumption,
    submit: async (body) => {
      const { _id } = saved
        ? await request(`/assumptions/${saved._id}`, { method: 'PUT', body })
        : await request('/assumptions', { method: 'POST', body });
      navigate(`/assumptions/${_id}`);
    },
  });

  return (
    <form className="form" {...formProps}>
      <h1>{saved ? 'Edit assumption' : 'Add assumption'}</h1>
      <Field
        label="What are you taking for granted?"
        hint="One statement that could turn out to be false, such as “Traffic stays under 50 requests per second”."
        {...field('statement')}
      />
      <Field
        as="textarea"
        rows="2"
        label="What would warn you that it is failing?"
        hint="Something you can actually look at, like a number in a report."
        {...field('signpost')}
      />
      <div className="field-row">
        <OwnerField
          label="Who keeps an eye on it?"
          members={members}
          saved={saved}
          {...field('ownerId')}
        />
        <Field as="select" label="How sure are you?" {...field('confidence')}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </Field>
        <Field type="date" label="Check again by" {...field('reviewBy')} />
      </div>
      {formError ? <p className="form-error" role="alert">{formError}</p> : null}
      <div className="actions">
        <button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save assumption'}</button>
        <Link className="button" to={saved ? `/assumptions/${saved._id}` : '/assumptions'}>Cancel</Link>
      </div>
    </form>
  );
}
