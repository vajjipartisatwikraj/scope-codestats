/**
 * The only file of the SQL judge that talks to S3. It uses the bank library's client (same bucket,
 * region and credentials) and keeps everything under the SQL judge's own folder (config/sqlJudge.js).
 *
 * Question files are read often (every Run and Submit) and change rarely, so reads are cached for a
 * short time; a write drops the file it changed from the cache.
 */
const { GetObjectCommand, PutObjectCommand } = require("@aws-sdk/client-s3");
const bank = require("../bankLibrary/s3Store");
const TtlCache = require("../../utils/TtlCache");
const { getConfig } = require("../../config/sqlJudge");
const { SqlJudgeError } = require("./errors");
const log = require("../../utils/logger").scope("SQL-JUDGE");
let cache = null;
let cacheTtl = null;
/** One cache for the current setting of SQL_JUDGE_CACHE_TTL_MS */
function files() {
  const { cacheTtlMs } = getConfig();
  if (!cache || cacheTtl !== cacheTtlMs) {
    cache = new TtlCache({ ttlMs: cacheTtlMs, maxEntries: 500 });
    cacheTtl = cacheTtlMs;
  }
  return cache;
}
/** The same error, worded for the SQL judge and without the bucket or the keys in it */
function toJudgeError(error, action, key) {
  if (error instanceof SqlJudgeError) return error;
  const name = error?.name || "";
  const status = error?.$metadata?.httpStatusCode ?? error?.status;
  if (name === "NoSuchKey" || name === "NotFound" || status === 404) {
    return new SqlJudgeError("That SQL question is not in the library.", { status: 404, code: "NOT_FOUND" });
  }
  if (error?.name === "BankLibraryError") {
    // The bank library's own words name the wrong feature here
    const message = String(error.message || "").replace(/bank library/gi, "SQL question storage");
    return new SqlJudgeError(message, { status: error.status >= 500 ? 503 : error.status, code: "SQLJUDGE_STORAGE_UNAVAILABLE" });
  }
  if (name === "NoSuchBucket" || name === "AccessDenied" || name === "Forbidden" || status === 403 || name === "InvalidAccessKeyId" || name === "SignatureDoesNotMatch") {
    return new SqlJudgeError("The server is not allowed to use the SQL question storage. Check the bucket settings and its IAM permissions.", {
      status: 503,
      code: "SQLJUDGE_STORAGE_UNAVAILABLE",
    });
  }
  log.error(`S3 failed while ${action} (${key}):`, error);
  return new SqlJudgeError(`The SQL question storage failed while ${action}. Try again.`, { status: 502, code: "SQLJUDGE_STORAGE" });
}
async function run(action, key, work) {
  try {
    return await work();
  } catch (error) {
    throw toJudgeError(error, action, key);
  }
}
/** The text of the file at `key`; a 404 SqlJudgeError when there is none */
function getText(key, { cached = true } = {}) {
  const load = () =>
    run("reading a file", key, async () => {
      const { s3, bucket } = bank.getClient();
      const response = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return response.Body.transformToString("utf-8");
    });
  return cached ? files().get(key, load) : load();
}
async function getJson(key, options) {
  const text = await getText(key, options);
  try {
    return JSON.parse(text);
  } catch {
    throw new SqlJudgeError("A file of the SQL question is not valid JSON.", { status: 502, code: "SQLJUDGE_CORRUPT", details: { key } });
  }
}
/** Writes `body` at `key` and forgets the cached copy */
function putObject(key, body, contentType = "text/plain; charset=utf-8") {
  return run("saving a file", key, async () => {
    const { s3, bucket } = bank.getClient();
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
    files().delete(key);
    return key;
  });
}
const putText = (key, text) => putObject(key, text, "text/plain; charset=utf-8");
const putJson = (key, document) => putObject(key, `${JSON.stringify(document, null, 2)}\n`, "application/json; charset=utf-8");
/** The files under `prefix` as { key, size } */
function list(prefix) {
  return run("listing files", prefix, () => bank.listObjects(prefix));
}
module.exports = { getText, getJson, putText, putJson, list };
