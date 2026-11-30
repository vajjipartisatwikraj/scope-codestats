/**
 * The client of the executor: the AWS Lambda function in the sql-executor folder of the repository.
 * It sends the SQL and the testcase seeds and gets the rows back. It knows nothing about questions or
 * grading; that is done by judge.js with the answer.
 *
 * Calls go to the function by name or ARN (SQL_EXECUTOR_FUNCTION) with the server's AWS credentials.
 * For local tests SQL_EXECUTOR_URL can name the HTTP address of the image's Lambda runtime emulator.
 *
 * @typedef {object} ExecutorAnswer
 * @property {string} status      SUCCESS, SQL_ERROR, TIMEOUT, INVALID_REQUEST or INTERNAL_ERROR
 * @property {object[]} results   the rows of the testcases that ran: { id, columns, rows, rowCount, truncated, tookMs }
 * @property {string} [error]     what failed, when `status` is not SUCCESS
 * @property {string} [phase]     where it failed (START, PROVISION, SCHEMA, SEED or QUERY)
 * @property {string} [testcaseId] the testcase it failed on
 */
const { LambdaClient, InvokeCommand } = require("@aws-sdk/client-lambda");
const { getConfig } = require("../../config/sqlJudge");
const { SqlJudgeError } = require("./errors");
const log = require("../../utils/logger").scope("SQL-JUDGE");
let cached = null; // { signature, client }
function lambda(executor) {
  const signature = JSON.stringify([executor.region, executor.credentials?.accessKeyId]);
  if (!cached || cached.signature !== signature) {
    // One attempt more than the first: a throttled call is safe to repeat, and a slow one is cut by our own timeout
    cached = { signature, client: new LambdaClient({ region: executor.region, credentials: executor.credentials, maxAttempts: 2 }) };
  }
  return cached.client;
}
const notConfigured = () =>
  new SqlJudgeError("The SQL execution engine is not set up. Set SQL_EXECUTOR_FUNCTION in the backend environment.", {
    status: 503,
    code: "SQLJUDGE_NOT_CONFIGURED",
  });
/** Turns what AWS or the network says into an error a person can act on */
function toJudgeError(error) {
  if (error instanceof SqlJudgeError) return error;
  const name = error?.name || "";
  if (name === "AbortError" || name === "TimeoutError") {
    return new SqlJudgeError("The SQL execution engine did not respond in time.", { status: 504, code: "SQLJUDGE_TIMEOUT" });
  }
  if (name === "TooManyRequestsException" || name === "ThrottlingException" || name === "ServiceException") {
    return new SqlJudgeError("The SQL execution engine is busy. Try again in a moment.", { status: 503, code: "SQLJUDGE_BUSY" });
  }
  if (name === "ResourceNotFoundException") {
    return new SqlJudgeError("The SQL execution engine was not found. Check SQL_EXECUTOR_FUNCTION and its region.", { status: 503, code: "SQLJUDGE_NOT_CONFIGURED" });
  }
  if (name === "AccessDeniedException" || name === "UnrecognizedClientException") {
    return new SqlJudgeError("The server is not allowed to call the SQL execution engine. Check its IAM permissions.", { status: 503, code: "SQLJUDGE_UNAVAILABLE" });
  }
  log.error("The SQL executor could not be called:", error);
  return new SqlJudgeError("The SQL execution engine is unreachable.", { status: 503, code: "SQLJUDGE_UNREACHABLE" });
}
async function invokeLambda(executor, request, signal) {
  const response = await lambda(executor).send(
    new InvokeCommand({ FunctionName: executor.functionName, InvocationType: "RequestResponse", Payload: Buffer.from(JSON.stringify(request)) }),
    { abortSignal: signal }
  );
  const text = Buffer.from(response.Payload || []).toString("utf-8");
  // The function crashed or ran out of time or memory: Lambda answers with an error document instead
  if (response.FunctionError) {
    log.error(`The SQL executor failed (${response.FunctionError}): ${text.slice(0, 500)}`);
    throw new SqlJudgeError("The judge could not run this submission. Please try again.", { status: 502, code: "SQLJUDGE_FUNCTION_ERROR" });
  }
  return text;
}
async function invokeUrl(executor, request, signal) {
  const response = await fetch(executor.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request), signal });
  return response.text();
}
/**
 * Runs `request.query` against every testcase and returns the rows.
 *
 * @param {{schemaSql: string, testcases: {id: string, seedSql: string}[], query: string, readOnly?: boolean}} request
 * @returns {Promise<ExecutorAnswer>}
 */
async function execute(request) {
  const { executor, queryTimeoutMs, maxRows } = getConfig();
  if (!executor.functionName && !executor.url) throw notConfigured();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), executor.timeoutMs);
  try {
    const body = { queryTimeoutMs, maxRows, ...request };
    const text = executor.url ? await invokeUrl(executor, body, controller.signal) : await invokeLambda(executor, body, controller.signal);
    let answer;
    try {
      answer = JSON.parse(text);
    } catch {
      throw new SqlJudgeError("The SQL execution engine sent an answer that could not be read.", { status: 502, code: "SQLJUDGE_BAD_ANSWER" });
    }
    if (!answer || typeof answer.status !== "string") {
      // A function that crashed answers with { errorMessage, errorType }
      log.error(`The SQL executor sent an unexpected answer: ${text.slice(0, 500)}`);
      throw new SqlJudgeError("The judge could not run this submission. Please try again.", { status: 502, code: "SQLJUDGE_FUNCTION_ERROR" });
    }
    return { ...answer, results: Array.isArray(answer.results) ? answer.results : [] };
  } catch (error) {
    throw toJudgeError(error);
  } finally {
    clearTimeout(timer);
  }
}
module.exports = { execute };
