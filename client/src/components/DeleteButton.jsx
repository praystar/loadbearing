import { useState } from 'react';
import { useNavigate } from 'react-router';
import { request } from '../api.js';

/** Asks once more before deleting, then goes back to the list. */
export function DeleteButton({ path, listPath }) {
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const ask = () => {
    setError('');
    setAsking(true);
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await request(path, { method: 'DELETE' });
      navigate(listPath);
    } catch (failure) {
      setError(failure.message);
      setAsking(false);
      setDeleting(false);
    }
  };

  return (
    <>
      {asking ? (
        <>
          <button type="button" className="danger" disabled={deleting} onClick={remove}>
            Delete permanently
          </button>
          <button type="button" disabled={deleting} onClick={() => setAsking(false)}>Keep it</button>
        </>
      ) : (
        <button type="button" onClick={ask}>Delete</button>
      )}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </>
  );
}
