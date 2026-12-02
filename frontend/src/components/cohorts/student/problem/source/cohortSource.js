import { toast } from 'react-toastify';
import { withExamSession } from '../../../../../utils/examSession';
import * as api from '../api/problemApi';
import { SUBMISSION_LIMIT } from '../model/submissions';
import { SECTIONS } from '../statement/DescriptionPane';

/**
 * A problem source: everything the problem screen needs to know about WHERE its problems come from,
 * so one screen serves the cohorts and the practice arena. The cohort source is below; the practice
 * arena's is in components/PracticeArena/practiceSource.js and SQLStudio's in components/SqlStudio/sqlStudioSource.js. A source is a plain object:
 *
 *   api               the requests of the screen, with the signatures of api/problemApi.js
 *                     (fetchQuestion, fetchMySubmissions, fetchAllSubmissions, fetchEditorial,
 *                     fetchSolutions, fetchModule, runWithQuestion, runWithCustomInput,
 *                     submitProgramming), each called with the session token and `ids`. A source with
 *                     SQL questions also has fetchSqlContext(token, ids), runSql(ids, sql) and submitSql(ids, sql)
 *   idsFromParams     the route's params -> `ids`, the object every request receives. It must have
 *                     `questionId`, the id of the open question.
 *   features          { exam, allSubmissions, allSubmissionsPaged, submissionLimit, refreshOnSolved }
 *                     exam             the screen can be an exam tab and has the exam guard
 *                     allSubmissions   the list of every student's submissions (opens once solved)
 *                     allSubmissionsPaged  the server sends that list a page at a time, filtered and sorted
 *                                      (api.fetchAllSubmissions takes a query; api.fetchSubmission reads one
 *                                      submission with its code). Otherwise it sends the whole list.
 *                     submissionLimit  how many submissions a student keeps per question (null: no limit)
 *                     refreshOnSolved  read the question again after an accepted submission (hints
 *                                      that open once solved)
 *   sections({staff}) the tabs of the statement pane, [{ key, label }]
 *   canListNeighbours(ids)  whether there is a list to go previous and next in
 *   questionPath(ids, questionId, examSession)   where another question of the list is
 *   leave({ids, examSession, staff})  { path, label, icon: 'home' | 'back' } the way out
 *   listLabel         what the problem list says it lists ("in this module")
 *   handleLoadError(error, { navigate, ids, examSession })   what to do when the question fails to load
 */
export const cohortSource = {
  key: 'cohort',
  api,
  idsFromParams: ({ cohortId, moduleId, questionId }) => ({ cohortId, moduleId, questionId }),
  features: { exam: true, allSubmissions: true, allSubmissionsPaged: false, submissionLimit: SUBMISSION_LIMIT, refreshOnSolved: false },
  // Solutions is for staff only
  sections: ({ staff }) => SECTIONS.filter((entry) => !entry.staffOnly || staff),
  canListNeighbours: ({ cohortId, moduleId }) => Boolean(cohortId && moduleId),
  questionPath: ({ cohortId, moduleId }, questionId, examSession) => withExamSession(`/cohorts/${cohortId}/modules/${moduleId}/questions/${questionId}`, examSession),
  // A student goes back to the dashboard (the question list during an exam); staff to the cohort they came from
  leave: ({ ids, examSession, staff }) => {
    if (examSession) return { path: withExamSession(`/cohorts/${ids.cohortId}`, true), label: 'Back to the questions', icon: 'back' };
    if (staff) return { path: `/admin/cohorts/${ids.cohortId}`, label: 'Back to the cohort', icon: 'home' };
    return { path: '/dashboard', label: 'Back to the dashboard', icon: 'home' };
  },
  listLabel: 'in this module',
  /**
   * Whatever the server refuses is answered the way the page always did: an unpublished cohort sends
   * the student to the cohort list, a closed or not yet open exam leaves the exam, and any other
   * failure goes back to the cohort.
   */
  handleLoadError(error, { navigate, ids, examSession }) {
    const data = error.response?.data;
    if (error.response?.status === 403 && data?.error === 'COHORT_UNPUBLISHED') {
      toast.error('This cohort is not published yet');
      navigate('/cohorts');
      return;
    }
    // The whole cohort is closed or not open yet: leave the exam rather than the question
    if (data?.reason === 'exam_ended') {
      toast.info('The exam has ended. Your submissions have been saved.', { autoClose: 6000 });
      navigate('/dashboard', { replace: true });
      return;
    }
    if (data?.reason === 'exam_not_started') {
      toast.info('This exam has not started yet.', { autoClose: 6000 });
      navigate('/cohorts', { replace: true });
      return;
    }
    console.error('Error fetching question details:', error);
    toast.error('Failed to fetch question details');
    navigate(withExamSession(`/cohorts/${ids.cohortId}`, examSession));
  },
};
