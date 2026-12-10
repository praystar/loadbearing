/** What to show until data arrives, or when it cannot be loaded. */
export function PageState({ error, reload }) {
  if (!error) return <p className="page-state" role="status">Loading…</p>;
  return (
    <div className="page-state" role="alert">
      <p>{error.message}</p>
      {error.status === 404 ? null : (
        <button type="button" onClick={reload}>Try again</button>
      )}
    </div>
  );
}
