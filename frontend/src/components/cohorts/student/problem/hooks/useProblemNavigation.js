import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../../../contexts/AuthContext';

/** The module has used several names for "solved"; any of them counts */
export const isSolvedItem = (item) => Boolean(item.isSolved || item.solved || item.status === 'accepted' || item.status === 'solved' || item.userStatus === 'accepted');

/**
 * Moving between the questions of the list the open question belongs to (a cohort's module, or the
 * practice arena): the list for the problem list, the position of the open question, and previous,
 * next and choose-one. Every hop stays in this tab and keeps the exam flag, so an exam keeps its
 * fullscreen and its countdown.
 *
 * Previous is Ctrl or Cmd + Shift + , and next is Ctrl or Cmd + Shift + .
 *
 *   source       where the problems come from (source/cohortSource.js)
 *   ids          the ids of the open question
 *   examSession  this tab is an exam
 *   refreshKey   change it (when the question is solved) to read the list again
 */
export default function useProblemNavigation({ source, ids, examSession, refreshKey }) {
  const { token } = useAuth();
  const { api } = source;
  const navigate = useNavigate();
  const [state, setState] = useState({ questions: [], loading: false });
  const { questionId } = ids;

  useEffect(() => {
    if (!source.canListNeighbours(ids) || !token) return undefined;
    let current = true;
    setState((previous) => ({ ...previous, loading: true }));
    api
      .fetchModule(token, ids)
      .then((module) => current && setState({ questions: module?.questions || [], loading: false }))
      .catch((error) => {
        console.error('Error fetching module questions:', error);
        if (current) setState((previous) => ({ ...previous, loading: false }));
      });
    return () => {
      current = false;
    };
  }, [api, source, ids, token, refreshKey]);

  const { questions, loading } = state;
  const index = questions.findIndex((entry) => entry._id === questionId);
  const hasPrevious = !loading && index > 0;
  const hasNext = !loading && index !== -1 && index < questions.length - 1;

  const go = useCallback(
    (target) => {
      if (target && target._id !== questionId) navigate(source.questionPath(ids, target._id, examSession));
    },
    [navigate, source, ids, questionId, examSession]
  );
  const goPrevious = useCallback(() => hasPrevious && go(questions[index - 1]), [hasPrevious, go, questions, index]);
  const goNext = useCallback(() => hasNext && go(questions[index + 1]), [hasNext, go, questions, index]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey) || !event.shiftKey) return;
      if (event.code === 'Comma') {
        event.preventDefault();
        goPrevious();
      } else if (event.code === 'Period') {
        event.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goPrevious, goNext]);

  return { questions, loading, index, hasPrevious, hasNext, go, goPrevious, goNext };
}
