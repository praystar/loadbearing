import { useNavigate } from 'react-router';
import { request } from '../api.js';
import { ConfirmButton } from './ConfirmButton.jsx';

/** Asks once more before deleting, then goes back to the list. */
export function DeleteButton({ path, listPath }) {
  const navigate = useNavigate();
  const remove = async () => {
    await request(path, { method: 'DELETE' });
    navigate(listPath);
  };
  return <ConfirmButton label="Delete" confirm="Delete permanently" cancel="Keep it" action={remove} />;
}
