import { toast } from 'react-toastify';
import { runWithCustomInput } from '../cohorts/student/problem/api/problemApi';
import { practiceArenaApi } from '../../services/practiceArenaApi';

/**
 * The practice arena as a source of problems for the problem screen
 * (components/cohorts/student/problem, see source/cohortSource.js for what a source is). The screen is
 * the one the cohorts use; this tells it where the problems are, which tabs a student has, and what
 * the practice arena does differently:
 *
 *   - a problem is opened by its id in the catalogue (route /practice-arena/:problemId)
 *   - the list to move previous and next in is the whole catalogue
 *   - Editorial (and the hints) open once the problem is solved; Solutions is for staff only; Report and Notes do not exist
 *   - the Submissions tab also lists everyone's submissions (once solved), a page at a time; there is no limit on a student's own
 *   - after an accepted submission the question is read again, so the hints appear in place
 *
 * The requests keep the signatures of the cohort problem api (a session token first, then `ids`);
 * the session token is not needed here, the shared axios instance adds it.
 */
export const practiceSource = {
  key: 'practice',
  api: {
    fetchQuestion: (token, { questionId }) => practiceArenaApi.get(questionId),
    fetchMySubmissions: (token, { questionId }) => practiceArenaApi.submissions(questionId),
    fetchAllSubmissions: (token, { questionId }, query) => practiceArenaApi.allSubmissions(questionId, query),
    fetchSubmission: (token, { questionId }, submissionId) => practiceArenaApi.submission(questionId, submissionId),
    fetchEditorial: (token, { questionId }) => practiceArenaApi.editorial(questionId).then((data) => data.editorial),
    fetchSolutions: (token, { questionId }) => practiceArenaApi.solutions(questionId),
    fetchModule: () => practiceArenaApi.list().then((data) => ({ questions: data.problems })),
    runWithQuestion: ({ language, code, questionId }) => practiceArenaApi.run(questionId, { language, code }),
    runWithCustomInput,
    submitProgramming: (token, { questionId }, { code, language }) => practiceArenaApi.submit(questionId, { language, code }),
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
  questionPath: (ids, questionId) => `/practice-arena/${encodeURIComponent(questionId)}`,
  leave: () => ({ path: '/practice-arena', label: 'Back to the practice arena', icon: 'back' }),
  listLabel: 'in the practice arena',
  handleLoadError(error, { navigate }) {
    const missing = error.response?.status === 404;
    console.error('Error fetching the practice arena problem:', error);
    toast.error(missing ? 'That problem is not in the practice arena' : error.response?.data?.message || 'Failed to load the problem');
    navigate('/practice-arena', { replace: true });
  },
};
