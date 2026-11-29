import axios from "../utils/axiosConfig";
import { apiUrl } from "../config/apiConfig";

/**
 * Client for /api/practice-arena: the catalogue of programming problems students solve whenever they
 * like (the problems are in S3; only submissions are in the database). Components never build these
 * URLs themselves; auth headers come from the shared axios instance. There is no rate limit and no
 * daily cap on the server, so nothing here retries or waits.
 */
const base = `${apiUrl}/practice-arena`;
const unwrap = (promise) => promise.then((response) => response.data);
const problemUrl = (id) => `${base}/problems/${encodeURIComponent(id)}`;

export { apiErrorMessage } from "./noticeApi";

export const practiceArenaApi = {
  /**
   * Every problem with the signed-in person's progress on it.
   * { problems: [{ _id, title, difficultyLevel, category, categoryId, tags, marks, status: 'solved' | 'attempted' | null,
   *   attempted, solved, acceptanceRate }] }  (attempted and solved: how many students attempted and solved it;
   *   acceptanceRate: the percentage of its submissions that were accepted, null when it has none)
   */
  list: () => unwrap(axios.get(`${base}/problems`)),

  /**
   * The signed-in person's days on the calendar and their streak. month is "YYYY-MM" (the current month, in IST, when left out).
   * { month, today, days: [{ date, submissions, solved }], streak: { current, longest, activeDays } }
   */
  activity: (month) => unwrap(axios.get(`${base}/activity`, { params: { month } })),

  /** One problem as the problem page reads it (visible tests only; hints once solved) */
  get: (id) => unwrap(axios.get(problemUrl(id))),

  /** Run on the visible tests. Resolves the `execution` the console shows. Nothing is stored. */
  run: (id, { language, code }) => unwrap(axios.post(`${problemUrl(id)}/run`, { language, code })),

  /** Submit: run on the hidden tests and store it. Resolves { submission, execution, isCorrect }. */
  submit: (id, { language, code }) => unwrap(axios.post(`${problemUrl(id)}/submit`, { language, code })),

  /** The person's own latest submissions of the problem, newest first */
  submissions: (id) => unwrap(axios.get(`${problemUrl(id)}/submissions`)),

  /**
   * Everyone's submissions of the problem, one page at a time, without their code (open once the
   * problem is solved; 403 NO_ACCEPTED_SUBMISSION before).
   * query: { page, limit, language, status, sort: 'time' | 'memory', dir: 'asc' | 'desc' }
   * -> { submissions: [{ _id, user: { name, username, avatar }, status, language, executionTime, memoryUsed,
   *      score, passed, total, failedCase, submittedAt }], total, page, limit }
   */
  allSubmissions: (id, query) => unwrap(axios.get(`${problemUrl(id)}/all-submissions`, { params: query })),

  /** One submission with its code (your own, or anyone's once the problem is solved) */
  submission: (id, submissionId) => unwrap(axios.get(`${problemUrl(id)}/submissions/${encodeURIComponent(submissionId)}`)),

  /** { editorial } once the problem is solved (403 NO_ACCEPTED_SUBMISSION before) */
  editorial: (id) => unwrap(axios.get(`${problemUrl(id)}/editorial`)),

  /** { type, languages: [{ name, solutionCode }] }, staff only (403 for a student) */
  solutions: (id) => unwrap(axios.get(`${problemUrl(id)}/solutions`)),

  /**
   * Admin: upload one problem. `files` are the six files of its folder; `topic` is the topic folder,
   * `id` the problem folder, `replace` overwrites a problem that exists.
   * Resolves { entry, replaced }; a 422 carries `problems`, every thing that is wrong with the files.
   */
  upload: ({ id, topic, replace, files }) => {
    const form = new FormData();
    form.append("problemId", id);
    form.append("category", topic);
    form.append("overwrite", replace ? "true" : "false");
    files.forEach((file) => form.append("files", file, file.name));
    return unwrap(axios.post(`${base}/admin/problems`, form));
  },

  /** Admin: move a problem to the trash */
  remove: (id) => unwrap(axios.delete(`${base}/admin/problems/${encodeURIComponent(id)}`)),
};
