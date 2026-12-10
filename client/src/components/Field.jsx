import { useId } from 'react';

/** A labelled input, textarea or select, with its hint and error linked for screen readers. */
export function Field({ as: Control = 'input', label, hint, error, ...props }) {
  const id = useId();
  const notes = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint ? <p id={`${id}-hint`} className="hint">{hint}</p> : null}
      <Control
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={notes || undefined}
        {...props}
      />
      {error ? <p id={`${id}-error`} className="field-error">{error}</p> : null}
    </div>
  );
}
