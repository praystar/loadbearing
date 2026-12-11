import { useState } from 'react';

/** A button that asks once more before it runs `action`, and shows why if that fails. */
export function ConfirmButton({ label, name, confirm, cancel = 'Cancel', action }) {
  const [asking, setAsking] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  const ask = () => {
    setError('');
    setAsking(true);
  };

  const run = async () => {
    setWorking(true);
    try {
      await action();
    } catch (failure) {
      setError(failure.message);
    }
    setAsking(false);
    setWorking(false);
  };

  return (
    <>
      {asking ? (
        <>
          <button type="button" className="danger" disabled={working} onClick={run}>{confirm}</button>
          <button type="button" autoFocus disabled={working} onClick={() => setAsking(false)}>
            {cancel}
          </button>
        </>
      ) : (
        <button type="button" aria-label={name} onClick={ask}>{label}</button>
      )}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </>
  );
}
