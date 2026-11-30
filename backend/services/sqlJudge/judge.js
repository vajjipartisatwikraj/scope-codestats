/**
 * Grades one submission: loads the question from S3, has the executor run the student's query against
 * every testcase it needs, and compares the rows with the expected ones.
 *
 *   RUN     the visible testcases, with detail for each (that data is already shown to the student)
 *   SUBMIT  the visible and the hidden testcases, and only an aggregate answer: the seeds, the expected
 *           rows and the actual rows of hidden testcases never leave this file
 *
 * Grading stops at the first failing testcase unless SQL_JUDGE_STOP_ON_FAILURE=false.
 */
const crypto = require("crypto");
const { getConfig } = require("../../config/sqlJudge");
const { SqlJudgeError } = require("./errors");
const questionStore = require("./questionStore");
const executor = require("./executor");
const { compare } = require("./comparator");
const log = require("../../utils/logger").scope("SQL-JUDGE");
const Verdict = { PASSED: "PASSED", FAILED: "FAILED", ERROR: "ERROR", TIMEOUT: "TIMEOUT" };
const INTERNAL_MESSAGE = "The judge could not run this submission. Please try again.";
const newSubmissionId = () => `execution-${crypto.randomBytes(6).toString("hex")}`;
/**
 * Compares the rows the executor returned with the expected ones, in order.
 * @returns {{outcomes: object[], failed: object|null}} `failed` is the first outcome that did not pass
 */
function evaluate(results, plan, { stopOnFailure }) {
  const byId = new Map(plan.testcases.map((testcase) => [testcase.id, testcase]));
  const outcomes = [];
  let failed = null;
  for (const result of results) {
    const testcase = byId.get(result.id);
    const verdict = compare(testcase.expected, result);
    const outcome = {
      id: result.id,
      hidden: testcase.hidden,
      pass: verdict.pass,
      mismatch: verdict.mismatch,
      actual: { columns: result.columns, rows: result.rows, rowCount: result.rowCount },
      // For Run only; never set for a hidden testcase, so a later formatting mistake cannot leak it
      expected: testcase.hidden ? undefined : testcase.expected,
      executionTimeMs: Math.round(result.tookMs || 0),
    };
    outcomes.push(outcome);
    if (!verdict.pass) {
      failed = failed || outcome;
      if (stopOnFailure) break;
    }
  }
  return { outcomes, failed };
}
async function judge({ mode, questionId, version, sql, submissionId }) {
  const settings = getConfig();
  const startedAt = Date.now();
  const executionId = submissionId || newSubmissionId();
  if (typeof sql !== "string" || sql.trim() === "") {
    throw new SqlJudgeError('"sql" is required and must be a non-empty string', { status: 400, code: "INVALID_SQL" });
  }
  if (sql.length > settings.maxSqlLength) {
    throw new SqlJudgeError(`"sql" is longer than ${settings.maxSqlLength} characters`, { status: 400, code: "INVALID_SQL" });
  }
  const plan = await questionStore.loadPlan({ questionId, version, mode });
  const answer = await executor.execute({
    schemaSql: plan.schemaSql,
    testcases: plan.testcases.map(({ id, seedSql }) => ({ id, seedSql })),
    query: sql,
    readOnly: true, // grading only reads; DDL and DML come from the schema and the seeds
  });
  const { outcomes, failed } = evaluate(answer.results, plan, { stopOnFailure: settings.stopOnFailure });
  const base = { submissionId: executionId, mode, questionId, version, total: plan.testcases.length };
  // A testcase that did not match is a wrong answer, whatever happened to the later ones
  if (!failed && answer.status !== "SUCCESS") {
    return shapeFailure({ ...base, answer, plan, outcomes, startedAt });
  }
  const passed = outcomes.filter((outcome) => outcome.pass).length;
  const status = failed ? Verdict.FAILED : Verdict.PASSED;
  const shared = { ...base, status, passed, executionTimeMs: Date.now() - startedAt };
  log.info(`submission graded: ${questionId} v${version} ${mode} ${status} ${passed}/${base.total}`);
  if (mode === "SUBMIT") {
    // The aggregate only: no testcase ids, no rows, no expected values
    return failed ? { ...shared, message: "Testcases failed" } : shared;
  }
  return {
    ...shared,
    testcases: outcomes.map((outcome) => ({
      id: outcome.id,
      status: outcome.pass ? Verdict.PASSED : Verdict.FAILED,
      executionTimeMs: outcome.executionTimeMs,
      actual: outcome.actual,
      ...(outcome.pass ? {} : { expected: outcome.expected, mismatch: outcome.mismatch }),
    })),
    ...(failed ? { failedAt: failed.id, notExecuted: base.total - outcomes.length } : {}),
  };
}
/**
 * The query could not be run to the end: a SQL error, a timeout, or a fault of the engine. A student
 * sees the message of a SQL error or a timeout of their own query, never an engine internal. A SUBMIT
 * shows no data at all.
 */
function shapeFailure({ mode, submissionId, questionId, version, total, answer, plan, outcomes, startedAt }) {
  const passed = outcomes.filter((outcome) => outcome.pass).length;
  // Only a failure of the student's own query is theirs to see. The schema and the seeds are the
  // author's: if they fail, the question is broken, and the student is told to try again.
  const ownQuery = answer.phase === "QUERY";
  let status = Verdict.ERROR;
  let error = INTERNAL_MESSAGE;
  let internal = true;
  if (answer.status === "TIMEOUT" && ownQuery) {
    status = Verdict.TIMEOUT;
    error = answer.error;
    internal = false;
  } else if ((answer.status === "SQL_ERROR" && ownQuery) || answer.status === "INVALID_REQUEST") {
    error = answer.error;
    internal = false;
  }
  if (internal) {
    log.error(`SQL submission could not be graded: ${questionId} v${version} ${answer.status} in ${answer.phase || "?"}: ${answer.error}`);
  }
  const hiddenIds = new Set(plan.testcases.filter((testcase) => testcase.hidden).map((testcase) => testcase.id));
  const failingTestcase = answer.testcaseId || null;
  const base = { submissionId, mode, questionId, version, status, passed, total, error, executionTimeMs: Date.now() - startedAt, ...(internal ? { internal: true } : {}) };
  if (mode === "SUBMIT") return base;
  // A Run may show which visible testcase failed and what had passed before it
  return {
    ...base,
    ...(failingTestcase && !hiddenIds.has(failingTestcase) ? { failedAt: failingTestcase } : {}),
    testcases: outcomes.map((outcome) => ({
      id: outcome.id,
      status: outcome.pass ? Verdict.PASSED : Verdict.FAILED,
      executionTimeMs: outcome.executionTimeMs,
      actual: outcome.actual,
    })),
  };
}
module.exports = { judge, evaluate, Verdict };
