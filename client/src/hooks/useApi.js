import { useCallback, useEffect, useState } from 'react';
import { request } from '../api.js';

const withoutQuery = (path) => path?.split('?')[0];

/** Loads a path. Pass null to load nothing. */
export function useApi(path) {
  const [result, setResult] = useState({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!path) return undefined;
    // Aborting stops a slow old response from replacing a newer one.
    const controller = new AbortController();
    request(path, { signal: controller.signal }).then(
      (data) => setResult({ path, data }),
      (error) => {
        if (error.name !== 'AbortError') setResult({ path, error });
      },
    );
    return () => controller.abort();
  }, [path, attempt]);

  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  const setData = useCallback((data) => setResult((old) => ({ ...old, data })), []);

  // A list stays visible while its filters change, but one record never stands in for another.
  const current = withoutQuery(result.path) === withoutQuery(path) ? result : {};
  return { data: current.data, error: current.error, reload, setData };
}
