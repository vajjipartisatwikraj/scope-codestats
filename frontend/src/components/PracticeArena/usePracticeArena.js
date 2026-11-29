import { useCallback, useEffect, useRef, useState } from 'react';
import { apiErrorMessage, practiceArenaApi } from '../../services/practiceArenaApi';

/**
 * The catalogue of the practice arena with the person's progress on each problem
 * (GET /api/practice-arena/problems), loaded once. Filtering is done on the page, on what is here.
 *
 * Returns { problems, loading, error, reload }. A failed load leaves `error` (the page shows it with
 * Retry); it never throws.
 */
export default function usePracticeArena() {
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latest = useRef(0);

  const load = useCallback(async () => {
    const id = ++latest.current;
    setLoading(true);
    setError('');
    try {
      const data = await practiceArenaApi.list();
      if (id === latest.current) setProblems(data.problems || []);
    } catch (failure) {
      if (id !== latest.current) return;
      setProblems([]);
      setError(apiErrorMessage(failure, 'Could not load the problems'));
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    return () => {
      latest.current += 1;
    };
  }, [load]);

  return { problems, loading, error, reload: load };
}
