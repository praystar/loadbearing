import { useSearchParams } from 'react-router';

/** Search and one filter, kept in the address so that a filtered list can be shared. */
export function Filters({ name, label, options, searchLabel }) {
  const [params, setParams] = useSearchParams();

  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  return (
    <search className="filters">
      <label>
        {searchLabel}
        <input
          type="search"
          maxLength={100}
          value={params.get('search') ?? ''}
          onChange={(event) => set('search', event.target.value)}
        />
      </label>
      <label>
        {label}
        <select value={params.get(name) ?? ''} onChange={(event) => set(name, event.target.value)}>
          <option value="">All</option>
          {options.map(([value, text]) => (
            <option key={value} value={value}>{text}</option>
          ))}
        </select>
      </label>
    </search>
  );
}
