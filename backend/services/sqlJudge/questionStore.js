/**
 * Where the files of a SQL question are in the bucket, and how to read them.
 *
 *   private/<id>/v<n>/   everything, including the hidden testcases: what grading reads
 *   public/<id>/v<n>/    what a student may see: the question and its visible testcases
 *
 * Grading always reads the private copy, including for visible testcases: the public copy is for
 * display only, so there is a single source of truth.
 */
const { getConfig } = require("../../config/sqlJudge");
const { SqlJudgeError } = require("./errors");
const store = require("./store");
const QUESTION_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,64}$/;
const TESTCASE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,64}$/;
/** Ids end up inside S3 keys, so they are checked before they are used in one */
function assertIds(questionId, version) {
  if (!QUESTION_ID.test(String(questionId))) {
    throw new SqlJudgeError("Invalid questionId", { status: 400, code: "INVALID_QUESTION_ID" });
  }
  if (!Number.isInteger(version) || version < 1) {
    throw new SqlJudgeError("Invalid question version", { status: 400, code: "INVALID_VERSION" });
  }
}
const privateBase = (questionId, version) => `${getConfig().privatePrefix}/${questionId}/v${version}`;
const publicBase = (questionId, version) => `${getConfig().publicPrefix}/${questionId}/v${version}`;
function assertTestcaseIds(ids, label) {
  for (const id of ids) {
    if (!TESTCASE_ID.test(String(id))) {
      throw new SqlJudgeError(`The question lists an invalid ${label} testcase id.`, { status: 500, code: "SQLJUDGE_CORRUPT", details: { id } });
    }
  }
}
/**
 * Everything needed to grade one submission.
 *
 *   RUN     the visible testcases only
 *   SUBMIT  the visible ones, then the hidden ones
 *
 * @returns {{schemaSql: string, testcases: {id: string, hidden: boolean, seedSql: string, expected: object}[], database: object}}
 */
async function loadPlan({ questionId, version, mode }) {
  assertIds(questionId, version);
  const settings = getConfig();
  const base = privateBase(questionId, version);
  const config = await store.getJson(`${base}/question-config.json`);
  const visible = config.testcases?.visible ?? [];
  const hidden = config.testcases?.hidden ?? [];
  assertTestcaseIds(visible, "visible");
  assertTestcaseIds(hidden, "hidden");
  const selected = mode === "RUN" ? [...visible] : [...visible, ...hidden];
  if (selected.length === 0) {
    throw new SqlJudgeError(`No ${mode === "RUN" ? "visible " : ""}testcases are set up for this question.`, { status: 500, code: "SQLJUDGE_CORRUPT" });
  }
  if (selected.length > settings.maxTestcases) {
    throw new SqlJudgeError(`This question has more than ${settings.maxTestcases} testcases.`, { status: 500, code: "SQLJUDGE_CORRUPT" });
  }
  const [schemaSql, ...testcases] = await Promise.all([
    store.getText(config.schema?.key || `${base}/schema.sql`),
    ...selected.map(async (id) => ({
      id,
      hidden: hidden.includes(id),
      seedSql: await store.getText(`${base}/testcases/${id}/seed.sql`),
      expected: await store.getJson(`${base}/testcases/${id}/expected.json`),
    })),
  ]);
  return { questionId, version, mode, database: config.database ?? { type: "MYSQL", version: settings.mysqlVersion }, schemaSql, testcases };
}
/** What a student may see: the question and its visible testcases (seed and expected rows). Never reads private/. */
async function loadPublicQuestion(questionId, version) {
  assertIds(questionId, version);
  const base = publicBase(questionId, version);
  const question = await store.getJson(`${base}/question.json`);
  const visible = (question.testcases?.visible ?? []).map((testcase) => (typeof testcase === "string" ? testcase : testcase.id));
  assertTestcaseIds(visible, "visible");
  const testcases = await Promise.all(
    visible.map(async (id) => ({
      id,
      seedSql: await store.getText(`${base}/testcases/${id}/seed.sql`).catch(() => null),
      expected: await store.getJson(`${base}/testcases/${id}/expected.json`).catch(() => null),
    }))
  );
  return { question, testcases };
}
/** Whether this version of the question is already published */
async function exists(questionId, version) {
  try {
    await store.getText(`${privateBase(questionId, version)}/question-config.json`, { cached: false });
    return true;
  } catch (error) {
    if (error instanceof SqlJudgeError && error.status === 404) return false;
    throw error;
  }
}
module.exports = { QUESTION_ID, TESTCASE_ID, assertIds, privateBase, publicBase, loadPlan, loadPublicQuestion, exists };
