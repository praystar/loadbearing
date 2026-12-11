import { useAccount } from '../hooks/useAccount.jsx';
import { Field } from './Field.jsx';

/** New records start with the person adding them. Someone who left has to be replaced. */
export function firstOwner(saved, members, account) {
  if (!saved) return account._id;
  return members.some(({ _id }) => _id === saved.ownerId) ? saved.ownerId : '';
}

/** Picks a team member. `saved` is the record being edited, if there is one. */
export function OwnerField({ members, saved, ...props }) {
  const { account } = useAccount();
  const hasLeft = saved && !firstOwner(saved, members, account);
  return (
    <Field as="select" hint={hasLeft ? `${saved.owner} is no longer in the team.` : null} {...props}>
      {props.value ? null : <option value="">Choose an owner</option>}
      {members.map(({ _id, name }) => (
        <option key={_id} value={_id}>{_id === account._id ? `${name} (you)` : name}</option>
      ))}
    </Field>
  );
}
