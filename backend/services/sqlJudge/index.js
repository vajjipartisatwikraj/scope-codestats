/**
 * The SQL judge: SQL questions kept in S3 and graded in this server, with the SQL itself run by an AWS
 * Lambda function (the sql-executor folder at the root of the repository).
 *
 *   store.js          the S3 files
 *   questionStore.js  where a question's files are, and loading them
 *   executor.js       the call to the Lambda function: SQL in, rows out
 *   comparator.js     is a result the expected one
 *   judge.js          Run and Submit: load, execute, compare, and the answer to the student
 *   authoring.js      the expected rows from the solution, and publishing a question
 *   usageLimits.js    the daily limits on Run and Submit (they keep the cost of the Lambda under control)
 *
 * Controllers use this through `services/judges` (`sqlJudge`) and never call the pieces directly.
 */
const { SqlJudgeError } = require("./errors");
const { judge } = require("./judge");
const { previewQuestion, publishQuestion } = require("./authoring");
const { loadPublicQuestion } = require("./questionStore");
const { withUsage } = require("./usageLimits");
const { isExecutorConfigured, getConfig } = require("../../config/sqlJudge");
/** Student-facing question: its metadata and the visible testcases with seed and expected rows. Never reads private/. */
const getQuestion = (questionId, version = 1) => loadPublicQuestion(questionId, Number(version));
/** Grade against the visible testcases, with detail for each */
const run = ({ questionId, version = 1, sql, submissionId }) => judge({ mode: "RUN", questionId, version: Number(version), sql, submissionId });
/** Grade against every testcase. The answer is an aggregate verdict only. */
const submit = ({ questionId, version = 1, sql, submissionId }) => judge({ mode: "SUBMIT", questionId, version: Number(version), sql, submissionId });
/** What is set up, for diagnostics: whether questions can be stored and whether the executor can be called */
const health = () => {
  const settings = getConfig();
  return {
    storage: settings.bucketConfigured ? "configured" : "MISSING",
    executor: isExecutorConfigured() ? (settings.executor.url ? "local url" : settings.executor.functionName) : "MISSING",
    region: settings.executor.region,
  };
};
module.exports = { SqlJudgeError, health, getQuestion, run, submit, withUsage, previewQuestion, publishQuestion };
