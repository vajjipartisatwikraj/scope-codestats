import { useCallback, useEffect, useRef, useState } from 'react';
import { practiceArenaApi } from '../../services/practiceArenaApi';

/**
 * The person's calendar and streak (GET /api/practice-arena/activity?month=YYYY-MM): the days of one
 * month on which they submitted or solved something, and their current and longest streak. It opens on
 * the current month (the server's, which counts days in IST) and `setMonth` moves to another.
 *
 * Returns { data, loading, error, month, setMonth }. `data` is the last answer, kept while another
 * month loads so the calendar does not blank out. Never throws: a failure leaves `error`.
 */
export default function useActivity() {
  const [month, setMonthState] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async (wanted) => {
    const id = ++latest.current;
    setLoading(true);
    setError(false);
    try {
      const answer = await practiceArenaApi.activity(wanted);
      if (id !== latest.current) return;
      setData(answer);
      setMonthState(answer.month);
    } catch {
      if (id === latest.current) setError(true);
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(undefined);
    return () => {
      latest.current += 1;
    };
  }, [load]);

  const setMonth = useCallback((next) => load(next), [load]);

  return { data, loading, error, month, setMonth };
}
