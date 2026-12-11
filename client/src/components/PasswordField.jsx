import { useState } from 'react';
import { Field } from './Field.jsx';

function PasswordInput({ what, ...props }) {
  const [shown, setShown] = useState(false);
  const action = shown ? 'Hide' : 'Show';
  return (
    <div className="password">
      <input {...props} type={shown ? 'text' : 'password'} autoCapitalize="none" spellCheck="false" />
      <button type="button" aria-label={`${action} ${what}`} onClick={() => setShown(!shown)}>
        {action}
      </button>
    </div>
  );
}

/** A password with a button to show what was typed. */
export function PasswordField({ label, ...props }) {
  return <Field as={PasswordInput} label={label} what={label.toLowerCase()} {...props} />;
}
