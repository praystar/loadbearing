/** The parts every short form shares: its fields, what went wrong, and one button. */
export function SubmitForm({ form, label, savingLabel = 'Saving…', children }) {
  return (
    <form className="form" {...form.formProps}>
      {children}
      {form.formError ? <p className="form-error" role="alert">{form.formError}</p> : null}
      <div className="actions">
        <button className="primary" disabled={form.saving}>{form.saving ? savingLabel : label}</button>
      </div>
    </form>
  );
}
