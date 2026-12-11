import { Link, Navigate, useLocation } from 'react-router';
import { request } from '../api.js';
import { Entry } from '../components/Entry.jsx';
import { Field } from '../components/Field.jsx';
import { PasswordField } from '../components/PasswordField.jsx';
import { SubmitForm } from '../components/SubmitForm.jsx';
import { useAccount } from '../hooks/useAccount.jsx';
import { useForm } from '../hooks/useForm.js';
import { validateLogIn } from '../utils/validate.js';

export function LogIn() {
  const { account, setAccount } = useAccount();
  const { state } = useLocation();
  const form = useForm({
    initial: { email: '', password: '' },
    validate: validateLogIn,
    submit: async (body) => setAccount(await request('/session', { method: 'POST', body })),
  });
  if (account) return <Navigate to={state?.from ?? '/'} replace />;

  return (
    <Entry title="Log in">
      <SubmitForm form={form} label="Log in" savingLabel="Logging in…">
        <Field type="email" label="Email" autoComplete="username" {...form.field('email')} />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          {...form.field('password')}
        />
      </SubmitForm>
      <p>New here? <Link to="/signup" state={state}>Create an account</Link></p>
    </Entry>
  );
}
