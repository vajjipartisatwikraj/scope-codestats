/**
 * Settings of the SQL judge (services/sqlJudge/): SQL questions are kept in S3 and graded here, and the
 * SQL itself runs in an AWS Lambda function (the sql-executor folder at the root of the repository).
 *
 * The bucket, the region and the credentials are the bank library's (BANK_LIBRARY_S3_*, see
 * config/bankLibrary.js). These are the SQL judge's own, all optional except the function:
 *
 *   SQL_EXECUTOR_FUNCTION      the name or ARN of the Lambda function. Empty = SQL questions cannot be run.
 *   SQL_EXECUTOR_REGION        its region (default: the bucket's region)
 *   SQL_EXECUTOR_URL           for local tests only: an HTTP address that takes the same request as the function
 *                              (the Lambda runtime emulator of the image), used instead of AWS
 *   SQL_JUDGE_S3_PREFIX        the folder inside the bucket (default "sql-questions"; it goes after
 *                              BANK_LIBRARY_S3_PREFIX when that is set)
 *   SQL_JUDGE_TIMEOUT_MS       how long a Run or Submit may wait for the function (default 90000)
 *   SQL_JUDGE_QUERY_TIMEOUT_MS the time one student query may run (default 10000)
 *   SQL_JUDGE_MAX_ROWS         the most rows kept from one query (default 2000)
 *   SQL_JUDGE_MAX_TESTCASES    the most testcases one question may have (default 50)
 *   SQL_JUDGE_MAX_SQL_LENGTH   the longest SQL text accepted (default 200000)
 *   SQL_JUDGE_STOP_ON_FAILURE  stop grading at the first failing testcase (default true)
 *   SQL_JUDGE_CACHE_TTL_MS     how long question files stay in memory (default 60000)
 *
 * Daily limits, to keep the cost of the Lambda function under control (services/sqlJudge/usageLimits.js).
 * They reset at midnight IST. Each has a default and a ceiling: a larger value in the environment is lowered to the ceiling.
 *
 *   SQL_DAILY_RUN_LIMIT        Runs per user per day            (default 70, at most 1000)
 *   SQL_DAILY_SUBMIT_LIMIT     Submits per user per day         (default 30, at most 500)
 *   SQL_QUESTION_RUN_LIMIT     Runs per user per question a day (default 30, at most 500)
 *   SQL_GLOBAL_DAILY_LIMIT     Runs and Submits of everyone a day (default 50000, at most 1000000)
 *
 * Layout of the bucket:
 *
 *   <prefix>sql-questions/private/<id>/v<n>/{schema.sql, solution.sql, question-config.json,
 *                                              testcases/<tc>/{seed.sql, expected.json}}    everything, for grading
 *   <prefix>sql-questions/public/<id>/v<n>/{question.json, testcases/<tc>/{seed.sql, expected.json}}
 *                                                                                  what a student may see
 *   <prefix>sql-questions/studio/index.json   the questions of SQLStudio (services/sqlStudio/), the catalogue students browse
 *   <prefix>sql-questions/private/<id>/v<n>/studio.json   what SQLStudio adds to a question: topic, tags, hints, editorial
 *
 * Read when asked, so a test can change process.env.
 */
const { getConfig: getBankConfig, normalizePrefix } = require("./bankLibrary");
const int = (value, fallback, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) => {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};
const text = (name) => String(process.env[name] || "").trim();
function getConfig() {
  const bank = getBankConfig();
  const folder = normalizePrefix(process.env.SQL_JUDGE_S3_PREFIX || "sql-questions");
  const root = `${bank.prefix}${folder}`;
  return {
    bucketConfigured: Boolean(bank.bucket),
    privatePrefix: `${root}private`,
    publicPrefix: `${root}public`,
    studioIndexKey: `${root}studio/index.json`,
    executor: {
      functionName: text("SQL_EXECUTOR_FUNCTION"),
      region: text("SQL_EXECUTOR_REGION") || bank.region,
      url: text("SQL_EXECUTOR_URL"),
      credentials: bank.credentials,
      timeoutMs: int(process.env.SQL_JUDGE_TIMEOUT_MS, 90000, { min: 5000, max: 900000 }),
    },
    queryTimeoutMs: int(process.env.SQL_JUDGE_QUERY_TIMEOUT_MS, 10000, { min: 500, max: 30000 }),
    maxRows: int(process.env.SQL_JUDGE_MAX_ROWS, 2000, { max: 10000 }),
    maxTestcases: int(process.env.SQL_JUDGE_MAX_TESTCASES, 50),
    maxSqlLength: int(process.env.SQL_JUDGE_MAX_SQL_LENGTH, 200000),
    stopOnFailure: text("SQL_JUDGE_STOP_ON_FAILURE") !== "false",
    cacheTtlMs: int(process.env.SQL_JUDGE_CACHE_TTL_MS, 60000, { min: 0 }),
    limits: {
      dailyRuns: int(process.env.SQL_DAILY_RUN_LIMIT, 70, { max: 1000 }),
      dailySubmits: int(process.env.SQL_DAILY_SUBMIT_LIMIT, 30, { max: 500 }),
      questionRuns: int(process.env.SQL_QUESTION_RUN_LIMIT, 30, { max: 500 }),
      globalDaily: int(process.env.SQL_GLOBAL_DAILY_LIMIT, 50000, { max: 1000000 }),
    },
    mysqlVersion: "8.4",
  };
}
/** Whether a function (or a local address) is named, so a Run can be sent anywhere */
const isExecutorConfigured = () => {
  const { executor } = getConfig();
  return Boolean(executor.functionName || executor.url);
};
module.exports = { getConfig, isExecutorConfigured };
