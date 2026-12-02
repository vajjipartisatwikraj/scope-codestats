import axios from "../utils/axiosConfig";
import { apiUrl } from "../config/apiConfig";
/**
 * Client for /api/sql-studio: the catalogue of SQL questions students solve whenever they like (the
 * questions are in S3; only submissions are in the database). Components never build these URLs
 * themselves; auth headers come from the shared axios instance. Run and Submit count against the daily
 * limits of the SQL judge: when one is used up the server answers 429 with `code: "SQL_LIMIT_REACHED"` and
 * the words to show.
 */
const base = `${apiUrl}/sql-studio`;
const unwrap = (promise) => promise.then((response) => response.data);
const problemUrl = (id) => `${base}/problems/${encodeURIComponent(id)}`;
export { apiErrorMessage } from "./noticeApi";
export const sqlStudioApi = {
  /**
   * Every question with the signed-in person's progress on it, and the topics.
   * { problems: [{ _id, title, difficultyLevel, category, categoryId, tags, marks, status: 'solved' | 'attempted' | null,
   *   attempted, solved, acceptanceRate }], topics: [{ id, name }] }
   */
  list: () => unwrap(axios.get(`${base}/problems`)),
  /** The person's days on the calendar and their streak. month is "YYYY-MM" (the current month, in IST, when left out). */
  activity: (month) => unwrap(axios.get(`${base}/activity`, { params: { month } })),
  /** One question as the problem page reads it (hints once solved) */
  get: (id) => unwrap(axios.get(problemUrl(id))),
  /** The schema, the starting query and the sample testcases of the question */
  context: (id) => unwrap(axios.get(`${problemUrl(id)}/context`)),
  /** Run on the visible testcases. Nothing is stored. */
  run: (id, sql) => unwrap(axios.post(`${problemUrl(id)}/run`, { sql })),
  /** Submit: run on every testcase and store it. Resolves { submission, isCorrect, summary }. */
  submit: (id, sql) => unwrap(axios.post(`${problemUrl(id)}/submit`, { sql })),
  /** The person's own latest submissions of the question, newest first */
  submissions: (id) => unwrap(axios.get(`${problemUrl(id)}/submissions`)),
  /** Everyone's submissions, one page at a time, without their code (open once the question is solved) */
  allSubmissions: (id, query) => unwrap(axios.get(`${problemUrl(id)}/all-submissions`, { params: query })),
  /** One submission with its code (your own, or anyone's once the question is solved) */
  submission: (id, submissionId) => unwrap(axios.get(`${problemUrl(id)}/submissions/${encodeURIComponent(submissionId)}`)),
  /** { editorial } once the question is solved */
  editorial: (id) => unwrap(axios.get(`${problemUrl(id)}/editorial`)),
  /** { type: 'sql', solutionSql }, staff only */
  solutions: (id) => unwrap(axios.get(`${problemUrl(id)}/solutions`)),
  /**
   * Admin: the expected rows of every testcase, from the solution. Nothing is written.
   * `question` is the upload: title, description, topic, difficultyLevel, marks, schemaSql, solutionSql, testcases, ...
   * Resolves { outputColumns, testcases: [{ id, visible, expected: { columns, rows } }] }.
   */
  preview: (question) => unwrap(axios.post(`${base}/admin/problems/preview`, question)),
  /** Admin: publish a question (with `replace: true`, as the next version of one that exists). Resolves { entry, replaced, outputColumns }. */
  publish: (question, { replace = false } = {}) => unwrap(axios.post(`${base}/admin/problems`, { ...question, replace })),
  /** Admin: the question as an upload file ({ judgeQuestionId, title, topic, description, schemaSql, solutionSql, testcases, ... }), without the expected rows */
  exportQuestion: (id) => unwrap(axios.get(`${base}/admin/problems/${encodeURIComponent(id)}/export`)).then((data) => data.question),
  /** Admin: take a question off the catalogue */
  remove: (id) => unwrap(axios.delete(`${base}/admin/problems/${encodeURIComponent(id)}`)),
};
