/**
 * Creating a SQL question: running the author's solution to get the expected rows, and writing the
 * question to S3.
 *
 * The expected rows are never typed in. They are the output of the official solution against each
 * seed, so what an author reviews in the preview is exactly what grading compares with later.
 */
const { getConfig } = require("../../config/sqlJudge");
const { SqlJudgeError } = require("./errors");
const store = require("./store");
const questionStore = require("./questionStore");
const executor = require("./executor");
const { canonicalNumber } = require("./comparator");
const log = require("../../utils/logger").scope("SQL-JUDGE");
const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"];
const invalid = (message) => new SqlJudgeError(message, { status: 400, code: "INVALID_QUESTION" });
/**
 * MySQL returns DECIMAL as a string to keep every digit. It is stored as a JSON number where that
 * loses nothing, and stays a string otherwise (a very large or very precise decimal).
 */
function toJsonValue(value) {
  if (value === null || typeof value !== "string") return value;
  const canonical = canonicalNumber(value);
  if (canonical === null) return value;
  const asNumber = Number(canonical);
  return Number.isFinite(asNumber) && canonicalNumber(String(asNumber)) === canonical ? asNumber : value;
}
/** A solution is a single statement, like a student's answer */
function normaliseSolution(solutionSql) {
  const trimmed = String(solutionSql || "").trim();
  if (!trimmed) throw invalid('"solutionSql" is required');
  return trimmed.replace(/;\s*$/, "");
}
/**
 * Runs the solution against every seed and returns the rows it produced, as { id -> { columns, rows } }.
 * If the solution or a seed fails, the author is told which testcase and why.
 */
async function generateExpected({ schemaSql, solutionSql, testcases }) {
  const settings = getConfig();
  if (!Array.isArray(testcases) || testcases.length === 0) throw invalid("At least one testcase is required");
  if (testcases.length > settings.maxTestcases) throw invalid(`At most ${settings.maxTestcases} testcases are allowed`);
  if (testcases.some((testcase) => !String(testcase.seedSql || "").trim())) throw invalid("Every testcase needs seed SQL");
  const answer = await executor.execute({
    schemaSql: String(schemaSql || ""),
    testcases: testcases.map(({ id, seedSql }) => ({ id, seedSql })),
    query: normaliseSolution(solutionSql),
    readOnly: true,
  });
  if (answer.status !== "SUCCESS") {
    const where = answer.testcaseId ? `Testcase "${answer.testcaseId}": ` : "";
    const code = answer.status === "TIMEOUT" ? "SQLJUDGE_SOLUTION_TIMEOUT" : "SQLJUDGE_SOLUTION_FAILED";
    throw new SqlJudgeError(`${where}${answer.error || "The solution could not be run."}`, {
      status: answer.status === "INTERNAL_ERROR" ? 502 : 422,
      code,
      details: { status: answer.status, phase: answer.phase, testcaseId: answer.testcaseId },
    });
  }
  return new Map(answer.results.map((result) => [result.id, { columns: result.columns, rows: result.rows.map((row) => row.map(toJsonValue)) }]));
}
/** "Generate outputs": the expected rows of every testcase. Nothing is written. */
async function previewQuestion({ schemaSql, solutionSql, testcases }) {
  const started = Date.now();
  const expected = await generateExpected({ schemaSql, solutionSql, testcases });
  const results = testcases.map((testcase) => ({ id: testcase.id, expected: expected.get(testcase.id) ?? null }));
  return { status: "OK", executionTimeMs: Date.now() - started, outputColumns: results[0]?.expected?.columns ?? [], testcases: results };
}
const ensureTrailingNewline = (text) => (text.endsWith("\n") ? text : `${text}\n`);
/**
 * Writes the question to S3 after regenerating its expected rows from the solution.
 *
 * private/ gets everything, the visible testcases included, and is what grading reads. public/ gets
 * only what a student may see. The solution and the hidden data never go to public/.
 *
 * @param {{questionId: string, version: number, title: string, slug?: string, description: string,
 *          difficulty: string, score: number, constraints: string[], schemaSql: string, solutionSql: string,
 *          testcases: {id: string, seedSql: string, visible: boolean}[], overwrite?: boolean}} input
 * @returns {Promise<{questionId: string, version: number, objects: number, visible: string[], hidden: string[], outputColumns: string[]}>}
 */
async function publishQuestion(input) {
  const { questionId, version } = input;
  questionStore.assertIds(questionId, version);
  if (!DIFFICULTIES.includes(input.difficulty)) throw invalid(`"difficulty" must be one of ${DIFFICULTIES.join(", ")}`);
  for (const testcase of input.testcases || []) {
    if (!questionStore.TESTCASE_ID.test(String(testcase.id))) throw invalid(`Invalid testcase id "${testcase.id}"`);
  }
  if (!(input.testcases || []).some((testcase) => testcase.visible)) throw invalid("At least one testcase must be visible so students can use Run");
  if (!input.overwrite && (await questionStore.exists(questionId, version))) {
    throw new SqlJudgeError(`${questionId} v${version} already exists. Bump the version or republish with overwrite.`, { status: 409, code: "ALREADY_EXISTS" });
  }
  const expected = await generateExpected({ schemaSql: input.schemaSql, solutionSql: input.solutionSql, testcases: input.testcases });
  const visible = input.testcases.filter((testcase) => testcase.visible).map((testcase) => testcase.id);
  const hidden = input.testcases.filter((testcase) => !testcase.visible).map((testcase) => testcase.id);
  const columns = expected.get(input.testcases[0].id)?.columns ?? [];
  const PRIVATE = questionStore.privateBase(questionId, version);
  const PUBLIC = questionStore.publicBase(questionId, version);
  const database = { type: "MYSQL", version: getConfig().mysqlVersion };
  const writes = [
    store.putText(`${PRIVATE}/schema.sql`, ensureTrailingNewline(input.schemaSql)),
    store.putText(`${PRIVATE}/solution.sql`, ensureTrailingNewline(input.solutionSql)),
    store.putJson(`${PRIVATE}/question-config.json`, {
      questionId,
      version,
      database,
      schema: { key: `${PRIVATE}/schema.sql` },
      solution: { key: `${PRIVATE}/solution.sql` },
      testcases: { visible, hidden },
    }),
    store.putJson(`${PUBLIC}/question.json`, {
      questionId,
      version,
      title: input.title,
      slug: input.slug,
      description: input.description,
      database,
      difficulty: input.difficulty,
      score: input.score,
      constraints: input.constraints,
      // From the solution's own output, so it cannot contradict grading
      outputFormat: { columns },
      testcases: { visible: visible.map((id) => ({ id })) },
    }),
  ];
  for (const testcase of input.testcases) {
    writes.push(store.putText(`${PRIVATE}/testcases/${testcase.id}/seed.sql`, ensureTrailingNewline(testcase.seedSql)));
    writes.push(store.putJson(`${PRIVATE}/testcases/${testcase.id}/expected.json`, expected.get(testcase.id)));
    if (testcase.visible) {
      writes.push(store.putText(`${PUBLIC}/testcases/${testcase.id}/seed.sql`, ensureTrailingNewline(testcase.seedSql)));
      writes.push(store.putJson(`${PUBLIC}/testcases/${testcase.id}/expected.json`, expected.get(testcase.id)));
    }
  }
  const keys = await Promise.all(writes);
  log.info(`question published: ${questionId} v${version} (${keys.length} files, ${visible.length} visible, ${hidden.length} hidden)`);
  return { questionId, version, objects: keys.length, visible, hidden, outputColumns: columns };
}
module.exports = { previewQuestion, publishQuestion, generateExpected, toJsonValue };
