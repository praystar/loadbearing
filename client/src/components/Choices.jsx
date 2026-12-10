import { Badge } from './Badge.jsx';

/** A list of checkboxes whose value is an array of ids. */
export function Choices({ legend, hint, empty, name, options, value, onChange, error }) {
  const toggle = (id) =>
    onChange(value.includes(id) ? value.filter((other) => other !== id) : [...value, id]);

  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      <p className="hint">{options.length ? hint : empty}</p>
      {options.length ? (
        <div className="choice-list">
          {options.map(({ id, label, state }) => (
            <label key={id}>
              <input
                type="checkbox"
                name={name}
                checked={value.includes(id)}
                onChange={() => toggle(id)}
              />
              <span>{label}</span>
              <Badge state={state} />
            </label>
          ))}
        </div>
      ) : null}
      {error ? <p className="field-error" role="alert">{error}</p> : null}
    </fieldset>
  );
}
