import { useRef, useState } from 'react';

/**
 * Form state with validation. `validate` returns { field: message } and `submit` sends the
 * values. Errors the server reports for a field are shown next to it, like local ones.
 */
export function useForm({ initial, validate, submit }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);

  const set = (name, value) => {
    setValues((old) => ({ ...old, [name]: value }));
    setErrors((old) => ({ ...old, [name]: undefined }));
  };

  const showErrors = (found) => {
    setErrors(found);
    [...formRef.current.elements].find(({ name }) => name in found)?.focus();
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    const found = validate(values);
    if (Object.keys(found).length) {
      showErrors(found);
      return;
    }

    setSaving(true);
    try {
      await submit(values);
    } catch (error) {
      setFormError(error.message);
      showErrors(error.fields ?? {});
    } finally {
      setSaving(false);
    }
  };

  /** Props for a text input, textarea or select. */
  const field = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (event) => set(name, event.target.value),
  });

  return {
    values,
    errors,
    formError,
    saving,
    set,
    field,
    formProps: { ref: formRef, onSubmit, noValidate: true },
  };
}
