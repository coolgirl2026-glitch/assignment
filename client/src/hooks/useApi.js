import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';

/**
 * Runs an async API call and tracks loading / error / data.
 *
 *   const { data, loading, error, retry } = useApi((signal) => fetchPgs(params, { signal }), [key]);
 *
 * When `deps` change, the previous request is ABORTED. Without this, a slow
 * old response could arrive after a newer one and show the wrong results
 * (a "race condition" that is common when filters change quickly).
 */
export default function useApi(fetcher, deps) {
  const [state, setState] = useState({ data: null, pagination: null, loading: true, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((prev) => ({ ...prev, loading: true, error: null }));

    fetcher(controller.signal)
      .then((body) => setState({ data: body.data, pagination: body.pagination || null, loading: false, error: null }))
      .catch((error) => {
        if (axios.isCancel(error) || controller.signal.aborted) return;
        setState({ data: null, pagination: null, loading: false, error });
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
