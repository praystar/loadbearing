import { Link, Navigate, useLocation } from 'react-router';
import { request } from '../api.js';
import { Entry } from '../components/Entry.jsx';
import { Field } from '../components/Field.jsx';
import { PasswordField } from '../components/PasswordField.jsx';
import { SubmitForm } from '../components/SubmitForm.jsx';
import { useAccount } from '../hooks/useAccount.jsx';
import { useForm } from '../hooks/useForm.js';
import { validateSignUp } from '../utils/validate.js';

export function SignUp() {
  const { account, setAccount } = useAccount();
  const { state } = useLocation();
  const form = useForm({
    initial: { name: '', email: '', password: '' },
    validate: validateSignUp,
    submit: async (body) => setAccount(await request('/account', { method: 'POST', body })),
  });
  if (account) return <Navigate to={state?.from ?? '/'} replace />;

  return (
    <Entry title="Create an account">
      <SubmitForm form={form} label="Create account" savingLabel="Creating account…">
        <Field label="Your name" autoComplete="name" {...form.field('name')} />
        <Field type="email" label="Email" autoComplete="username" {...form.field('email')} />
        <PasswordField
          label="Password"
          hint="At least 8 characters."
          autoComplete="new-password"
          {...form.field('password')}
        />
      </SubmitForm>
      <p>Already have an account? <Link to="/login" state={state}>Log in</Link></p>
    </Entry>
  );
}
