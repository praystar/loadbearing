/** One page state for several `useApi` results, or null once they have all arrived. */
export function waitFor(...results) {
  if (results.every(({ data }) => data)) return null;
  const failed = results.filter(({ error }) => error);
  return <PageState error={failed[0]?.error} reload={() => failed.forEach((item) => item.reload())} />;
}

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
