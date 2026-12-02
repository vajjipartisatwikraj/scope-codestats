import { toast } from 'react-toastify';
import { sqlStudioApi } from '../../services/sqlStudioApi';
/**
 * SQLStudio as a source of questions for the problem screen (components/cohorts/student/problem, see
 * source/cohortSource.js for what a source is). The screen is the one the cohorts and the practice arena
 * use; this tells it where the questions are, which tabs a student has, and what SQLStudio does differently:
 *
 *   - a question is opened by its id in the catalogue (route /sql-studio/:problemId)
 *   - every question is SQL, so the screen reads the schema, runs and submits through `fetchSqlContext`,
 *     `runSql` and `submitSql` instead of the cohort requests
 *   - the list to move previous and next in is the whole catalogue
 *   - Editorial (and the hints) open once the question is solved; Solutions is for staff only
 *   - the Submissions tab also lists everyone's submissions (once solved), a page at a time
 *   - after an accepted submission the question is read again, so the hints appear in place
 *
 * The requests keep the signatures of the cohort problem api (a session token first, then `ids`);
 * the session token is not needed here, the shared axios instance adds it.
 */
export const sqlStudioSource = {
  key: 'sql-studio',
  api: {
    fetchQuestion: (token, { questionId }) => sqlStudioApi.get(questionId),
    fetchSqlContext: (token, { questionId }) => sqlStudioApi.context(questionId),
    fetchMySubmissions: (token, { questionId }) => sqlStudioApi.submissions(questionId),
    fetchAllSubmissions: (token, { questionId }, query) => sqlStudioApi.allSubmissions(questionId, query),
    fetchSubmission: (token, { questionId }, submissionId) => sqlStudioApi.submission(questionId, submissionId),
    fetchEditorial: (token, { questionId }) => sqlStudioApi.editorial(questionId).then((data) => data.editorial),
    fetchSolutions: (token, { questionId }) => sqlStudioApi.solutions(questionId),
    fetchModule: () => sqlStudioApi.list().then((data) => ({ questions: data.problems })),
    runSql: ({ questionId }, sql) => sqlStudioApi.run(questionId, sql),
    submitSql: ({ questionId }, sql) => sqlStudioApi.submit(questionId, sql),
  },
  idsFromParams: ({ problemId }) => ({ questionId: problemId }),
  features: { exam: false, allSubmissions: true, allSubmissionsPaged: true, submissionLimit: null, refreshOnSolved: true },
  sections: ({ staff }) => [
    { key: 'problem', label: 'Problem' },
    ...(staff ? [{ key: 'solutions', label: 'Solutions' }] : []),
    { key: 'editorial', label: 'Editorial' },
    { key: 'submissions', label: 'Submissions' },
  ],
  canListNeighbours: () => true,
  questionPath: (ids, questionId) => `/sql-studio/${encodeURIComponent(questionId)}`,
  leave: () => ({ path: '/sql-studio', label: 'Back to SQLStudio', icon: 'back' }),
  listLabel: 'in SQLStudio',
  handleLoadError(error, { navigate }) {
    const missing = error.response?.status === 404;
    console.error('Error fetching the SQLStudio question:', error);
    toast.error(missing ? 'That question is not in SQLStudio' : error.response?.data?.message || 'Failed to load the question');
    navigate('/sql-studio', { replace: true });
  },
};
