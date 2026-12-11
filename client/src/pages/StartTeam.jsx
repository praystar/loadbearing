import { request } from '../api.js';
import { Field } from '../components/Field.jsx';
import { SubmitForm } from '../components/SubmitForm.jsx';
import { useAccount } from '../hooks/useAccount.jsx';
import { useForm } from '../hooks/useForm.js';
import { validateTeam } from '../utils/validate.js';

export function StartTeam() {
  const { account, setAccount } = useAccount();
  const form = useForm({
    initial: { name: '' },
    validate: validateTeam,
    submit: async (body) => {
      const team = await request('/team', { method: 'POST', body });
      setAccount({ ...account, team });
    },
  });

  return (
    <div className="narrow">
      <h1>Start a team</h1>
      <p>A team shares its assumptions and decisions. You can invite people once it exists.</p>
      <SubmitForm form={form} label="Start team">
        <Field label="Team name" {...form.field('name')} />
      </SubmitForm>
      <p className="hint">Joining a team that already exists? Open the invite link someone there sent you.</p>
    </div>
  );
}
