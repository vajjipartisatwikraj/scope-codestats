/**
 * Reading what an admin pastes or picks as a SQLStudio upload, before anything is sent. No React and no
 * network in this file. The server checks everything again; this only tells the admin early what is missing.
 *
 * An upload is JSON: one question, a list of questions, or { "questions": [...] }. A question is
 *
 *   {
 *     "judgeQuestionId": "high-earners",        optional: the id; a slug of the title when left out
 *     "title", "description" (HTML), "difficultyLevel": "easy" | "medium" | "hard", "marks",
 *     "topic": "basic-queries" | "joins" | "aggregation" | "subqueries" | "window-functions",
 *     "tags": [], "constraints": [], "hints": [], "editorial": "",
 *     "schemaSql": "CREATE TABLE ...", "solutionSql": "SELECT ...",
 *     "testcases": [{ "id": "tc-01", "visible": true, "seedSql": "INSERT ..." }]
 *   }
 *
 * The expected rows are not part of it: "Generate outputs" runs the solution against every seed.
 */
export const DIFFICULTY_VALUES = ['easy', 'medium', 'hard'];
/** A question's id as the server will make it when none is given */
export const slugOf = (title) =>
  String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
const text = (value) => typeof value === 'string' && value.trim().length > 0;
/** The questions in an uploaded text, or { error } when it is not JSON or holds none */
export function readUpload(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    return { error: `That is not valid JSON (${error.message}).` };
  }
  const list = Array.isArray(data) ? data : Array.isArray(data?.questions) ? data.questions : data && typeof data === 'object' ? [data] : [];
  if (list.length === 0) return { error: 'No question was found in that text.' };
  return { questions: list.map((question, index) => ({ key: `${index}-${question?.judgeQuestionId || slugOf(question?.title) || 'question'}`, question: question || {} })) };
}
/** The id the question will have */
export const idOf = (question) => (text(question.judgeQuestionId) ? question.judgeQuestionId.trim() : slugOf(question.title));
/** What is missing from a question (a list of sentences); `topics` are the ids a topic may have, `fallbackTopic` the one typed for questions without one */
export function problemsOf(question, topics, fallbackTopic = '') {
  const found = [];
  if (!text(question.title)) found.push('Missing title');
  if (!text(question.description)) found.push('Missing description');
  if (!DIFFICULTY_VALUES.includes(String(question.difficultyLevel || 'medium').toLowerCase())) found.push('difficultyLevel must be easy, medium or hard');
  if (!text(question.schemaSql)) found.push('Missing schemaSql');
  if (!text(question.solutionSql)) found.push('Missing solutionSql');
  const cases = Array.isArray(question.testcases) ? question.testcases : [];
  if (cases.length === 0) found.push('Needs at least one testcase');
  else if (cases.some((testcase) => !text(testcase?.seedSql))) found.push('Every testcase needs seedSql');
  else if (!cases.some((testcase) => testcase?.visible !== false && !testcase?.hidden)) found.push('At least one testcase must be visible');
  const topic = question.topic || fallbackTopic;
  if (!topic) found.push('Needs a topic');
  else if (!topics.includes(topic)) found.push(`Unknown topic "${topic}"`);
  return found;
}
/** How many testcases are visible and hidden: { visible, hidden } */
export function caseCounts(question) {
  const cases = Array.isArray(question.testcases) ? question.testcases : [];
  const hidden = cases.filter((testcase) => testcase?.visible === false || testcase?.hidden).length;
  return { visible: cases.length - hidden, hidden };
}
