import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { useAuth } from '../../../../../contexts/AuthContext';

/**
 * The lists the page reads only when they are opened: the editorial of the question, the
 * submissions of every student and the reference solutions (staff only). Each has load(), which
 * reads once and then does nothing, and starts over when the question changes. The editorial and the
 * list of all students are open only to a student who has solved the question; the server refuses
 * otherwise (403 NO_ACCEPTED_SUBMISSION) and the student is told why.
 *
 * Each takes the source's `api` (see source/cohortSource.js) and the `ids` of the open question.
 */
const isLocked = (error) => error.response?.status === 403 && error.response?.data?.error === 'NO_ACCEPTED_SUBMISSION';

/** The editorial: { editorial, loading, denied, load } */
export function useEditorial(api, ids) {
  const { token } = useAuth();
  const [state, setState] = useState({ editorial: '', loading: false, denied: false });
  const asked = useRef(false);

  useEffect(() => {
    asked.current = false;
    setState({ editorial: '', loading: false, denied: false });
  }, [ids]);

  const load = useCallback(async () => {
    if (asked.current) return;
    asked.current = true;
    setState({ editorial: '', loading: true, denied: false });
    try {
      const editorial = await api.fetchEditorial(token, ids);
      setState({ editorial: editorial || '', loading: false, denied: false });
    } catch (error) {
      console.error('Error fetching editorial:', error);
      const denied = isLocked(error);
      if (denied) toast.info('Solve the question correctly first to view the editorial');
      // Opening it again asks again: a locked question may have been solved in the meantime
      asked.current = false;
      setState({ editorial: '', loading: false, denied });
    }
  }, [api, token, ids]);

  return { ...state, load };
}

const FIRST_PAGE = { page: 1, pageSize: 10, language: 'all', status: 'all', sort: { field: null, direction: 'asc' } };

/**
 * The submissions of all students.
 *
 * A cohort answers with the whole list at once, which the section filters and sorts itself
 * (`paged` false). A source with `paged` true (the practice arena) answers one page at a time, with
 * the filters and the sort applied by the server, so the payload stays small however many students
 * have submitted: the list has no code, and `read(row)` fetches one submission with its code.
 *
 *   api.fetchAllSubmissions(token, ids, query)   an array (not paged) or { submissions, total }
 *   query                                        { page, limit, language, status, sort, dir }
 *
 * Returns { items, loaded, load, paged, total, loading, query, setQuery(patch), read(row) }
 */
export function useAllSubmissions(api, ids, { paged = false } = {}) {
  const { token } = useAuth();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [query, setQueryState] = useState(FIRST_PAGE);
  const latest = useRef(0);

  useEffect(() => {
    latest.current += 1;
    setItems([]);
    setTotal(0);
    setLoaded(false);
    setLoading(false);
    setQueryState(FIRST_PAGE);
  }, [ids]);

  const fetchList = useCallback(
    async (wanted) => {
      const request = ++latest.current;
      setLoading(true);
      try {
        const answer = await api.fetchAllSubmissions(
          token,
          ids,
          paged ? { page: wanted.page, limit: wanted.pageSize, language: wanted.language, status: wanted.status, sort: wanted.sort.field || undefined, dir: wanted.sort.field ? wanted.sort.direction : undefined } : undefined
        );
        if (request !== latest.current) return;
        const list = Array.isArray(answer) ? answer : answer.submissions || [];
        setItems(list);
        setTotal(Array.isArray(answer) ? list.length : answer.total || 0);
      } catch (error) {
        if (request !== latest.current) return;
        console.error('Error fetching all users submissions:', error);
        if (isLocked(error)) toast.info("Solve the question correctly first to view others' submissions");
        setItems([]);
        setTotal(0);
      } finally {
        if (request === latest.current) setLoading(false);
      }
    },
    [api, token, ids, paged]
  );

  const load = useCallback(async () => {
    if (loaded) return;
    setLoaded(true);
    await fetchList(query);
  }, [loaded, fetchList, query]);

  /** Another page, filter or sort (a page change keeps the rest; a filter or sort goes back to the first page) */
  const setQuery = useCallback(
    (patch) => {
      const next = { ...query, ...patch };
      setQueryState(next);
      if (loaded) fetchList(next);
    },
    [query, loaded, fetchList]
  );

  /** The submission of a row of the list, with its code */
  const read = useCallback((row) => (paged ? api.fetchSubmission(token, ids, row._id) : Promise.resolve(row)), [api, token, ids, paged]);

  return { items, loaded, load, paged, total, loading, query, setQuery, read };
}

/** The reference solutions, for staff only: { solutions, loading, failed, load } */
export function useSolutions(api, ids) {
  const { token } = useAuth();
  const [state, setState] = useState({ solutions: null, loading: false, failed: false });
  const asked = useRef(false);

  useEffect(() => {
    asked.current = false;
    setState({ solutions: null, loading: false, failed: false });
  }, [ids]);

  const load = useCallback(async () => {
    if (asked.current) return;
    asked.current = true;
    setState({ solutions: null, loading: true, failed: false });
    try {
      setState({ solutions: await api.fetchSolutions(token, ids), loading: false, failed: false });
    } catch (error) {
      console.error('Error fetching solutions:', error);
      asked.current = false;
      setState({ solutions: null, loading: false, failed: true });
    }
  }, [api, token, ids]);

  return { ...state, load };
}
