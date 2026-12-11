import { startTransition, useState } from 'react';
import { useNavigate } from 'react-router';
import { request } from '../api.js';
import { Field } from '../components/Field.jsx';
import { PasswordField } from '../components/PasswordField.jsx';
import { SubmitForm } from '../components/SubmitForm.jsx';
import { useAccount } from '../hooks/useAccount.jsx';
import { useForm } from '../hooks/useForm.js';
import { validateName, validatePasswordChange } from '../utils/validate.js';

function NameForm() {
  const { account, setAccount } = useAccount();
  const [saved, setSaved] = useState(false);
  const form = useForm({
    initial: { name: account.name },
    validate: validateName,
    submit: async (body) => {
      setSaved(false);
      setAccount(await request('/account', { method: 'PATCH', body }));
      setSaved(true);
    },
  });
  return (
    <section>
      <h2>Name</h2>
      <div className="panel">
        <SubmitForm form={form} label="Save name">
          <Field
            label="Your name"
            hint="Shown on what you own and the checks you record."
            autoComplete="name"
            {...form.field('name')}
          />
        </SubmitForm>
        <p className="hint" role="status">{saved ? 'Name saved.' : ''}</p>
      </div>
    </section>
  );
}

function PasswordForm() {
  const { account } = useAccount();
  const [saved, setSaved] = useState(false);
  const form = useForm({
    initial: { currentPassword: '', password: '' },
    validate: validatePasswordChange,
    submit: async (body) => {
      setSaved(false);
      await request('/account/password', { method: 'PUT', body });
      form.set('currentPassword', '');
      form.set('password', '');
      setSaved(true);
    },
  });
  return (
    <section>
      <h2>Password</h2>
      <div className="panel">
        <SubmitForm form={form} label="Change password">
          {/* Tells password managers which account this is for. */}
          <input type="email" autoComplete="username" value={account.email} readOnly hidden />
          <PasswordField
            label="Current password"
            autoComplete="current-password"
            {...form.field('currentPassword')}
          />
          <PasswordField
            label="New password"
            hint="At least 8 characters."
            autoComplete="new-password"
            {...form.field('password')}
          />
        </SubmitForm>
        <p className="hint" role="status">
          {saved ? 'Password changed. Other devices have been logged out.' : ''}
        </p>
      </div>
    </section>
  );
}

export function Profile() {
  const { account, setAccount } = useAccount();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const logOut = async () => {
    setError('');
    try {
      await request('/session', { method: 'DELETE' });
      // Together, or this page would be remembered as the one to return to.
      startTransition(() => {
        setAccount(null);
        navigate('/login');
      });
    } catch (failure) {
      setError(failure.message);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Your profile</h1>
          <p className="meta">{account.email}</p>
        </div>
        <button type="button" onClick={logOut}>Log out</button>
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="columns">
        <NameForm />
        <PasswordForm />
      </div>
    </>
  );
}
