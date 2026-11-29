import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../../../contexts/AuthContext';
import { fetchSqlQuestionContext } from '../../../../../services/sqlQuestionApi';
import { isAccepted, progressOf } from '../model/submissions';

/**
 * The question of the page and the student's own submissions to it.
 *
 * It loads the question (which carries the student's submissions) and, for a SQL question, the
 * schema and sample test cases from the SQL engine. What the source's server refuses is answered the
 * way the source says (source.handleLoadError): for the cohorts an unpublished cohort sends the
 * student to the cohort list, a closed or not yet open exam leaves the exam, and any other failure
 * goes back to the cohort.
 *
 *   source       where the problems come from (source/cohortSource.js)
 *   ids          the ids of the open question (`ids.questionId` and, for a cohort, its cohort and module)
 *   examSession  this tab is an exam
 *
 * Returns
 *   question, loading        the question (null until it arrives) and whether it is still loading
 *   submissions              the student's submissions, newest first
 *   solved, progress         whether an answer was accepted; 'solved' | 'attempted' | null
 *   sqlContext               the schema and sample cases of a SQL question (null otherwise)
 *   addSubmission(entry)     put a fresh submission first and mark the question solved if accepted
 *   refreshSubmissions()     read the student's submissions again
 *   reload()                 read everything again
 */
export default function useProblem({ source, ids, examSession }) {
  const { token } = useAuth();
  const { api } = source;
  // The router can hand out a new navigate function when the location changes; the loader must not restart for that
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const [state, setState] = useState({ question: null, submissions: [], sqlContext: null, loading: true });
  const [solved, setSolved] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;
    setState({ question: null, submissions: [], sqlContext: null, loading: true });
    setSolved(false);
    try {
      const question = await api.fetchQuestion(token, ids);
      const submissions = Array.isArray(question.submissions) ? question.submissions : [];
      // A SQL question brings its schema, starting query and sample cases from the engine
      let sqlContext = null;
      if (question.type === 'sql') {
        try {
          sqlContext = await fetchSqlQuestionContext(ids.cohortId, ids.moduleId, ids.questionId);
        } catch (contextError) {
          console.warn('Could not load SQL question context:', contextError?.message);
        }
      }
      if (request !== latest.current) return;
      setState({ question, submissions, sqlContext, loading: false });
      setSolved(submissions.some(isAccepted));
    } catch (error) {
      if (request !== latest.current) return;
      source.handleLoadError(error, { navigate: navigateRef.current, ids, examSession });
    }
  }, [api, source, ids, token, examSession]);

  useEffect(() => {
    load();
    return () => {
      latest.current += 1;
    };
  }, [load]);

  /** Read the question again without the loading state: what opens once it is solved (the hints) appears in place */
  const refreshQuestion = useCallback(async () => {
    try {
      const question = await api.fetchQuestion(token, ids);
      setState((current) => (current.question ? { ...current, question: { ...question, submissions: current.question.submissions } } : current));
    } catch (error) {
      console.error('Error refreshing the question:', error);
    }
  }, [api, token, ids]);

  const addSubmission = useCallback(
    (entry) => {
      setState((current) => ({ ...current, submissions: [entry, ...current.submissions] }));
      if (isAccepted(entry)) {
        setSolved(true);
        if (source.features.refreshOnSolved) refreshQuestion();
      }
    },
    [source, refreshQuestion]
  );

  const refreshSubmissions = useCallback(async () => {
    try {
      const submissions = await api.fetchMySubmissions(token, ids);
      setState((current) => ({ ...current, submissions }));
    } catch (error) {
      console.error('Error fetching my submissions:', error);
      setState((current) => ({ ...current, submissions: [] }));
    }
  }, [api, token, ids]);

  const progress = useMemo(() => (solved ? 'solved' : progressOf(state.submissions)), [solved, state.submissions]);

  return { ...state, solved, progress, addSubmission, refreshSubmissions, reload: load };
}
