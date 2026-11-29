/**
 * The only file of the practice arena that talks to S3. It uses the bank library's client (same
 * bucket, region and credentials) and keeps everything under the practice arena's own folder
 * (config/practiceArena.js). Everything else asks it for files by key.
 *
 * Failures become a ServiceError that says what to fix: 404 for a missing problem, 503 for a bucket
 * that is not set up or not allowed, 502 for anything else.
 */
const { GetObjectCommand, PutObjectCommand } = require("@aws-sdk/client-s3");
const bank = require("../bankLibrary/s3Store");
const { ServiceError } = require("../../utils/ServiceError");
const log = require("../../utils/logger").scope("PRACTICE-ARENA");

/** The same error, worded for the practice arena instead of the bank library */
function toServiceError(error, action) {
  if (error instanceof ServiceError) return error;
  const name = error?.name || "";
  const status = error?.$metadata?.httpStatusCode ?? error?.status;
  if (name === "NoSuchKey" || name === "NotFound" || status === 404) return new ServiceError(404, "That problem is not in the practice arena.", { code: "NOT_FOUND" });
  if (error?.name === "BankLibraryError") {
    // The bank library's own words ("The bank library is not set up...") name the wrong feature here
    const message = String(error.message || "").replace(/bank library/gi, "practice arena");
    return new ServiceError(error.status >= 500 ? 503 : error.status, message, { code: "PRACTICE_ARENA_UNAVAILABLE" });
  }
  if (name === "NoSuchBucket" || name === "AccessDenied" || name === "Forbidden" || status === 403 || name === "InvalidAccessKeyId" || name === "SignatureDoesNotMatch") {
    return new ServiceError(503, "The server is not allowed to use the practice arena storage. Check the bucket settings and its IAM permissions.", { code: "PRACTICE_ARENA_UNAVAILABLE" });
  }
  log.error(`S3 failed while ${action}:`, error);
  return new ServiceError(502, `The practice arena storage failed while ${action}. Try again.`, { code: "PRACTICE_ARENA_STORAGE" });
}

async function run(action, work) {
  try {
    return await work();
  } catch (error) {
    throw toServiceError(error, action);
  }
}

/** The text of the file at `key`; a 404 ServiceError when there is none */
function getText(key) {
  return run("reading a file", async () => {
    const { s3, bucket } = bank.getClient();
    const response = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    return response.Body.transformToString("utf-8");
  });
}

/** The text of the file at `key`, or null when there is none */
async function tryGetText(key) {
  try {
    return await getText(key);
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) return null;
    throw error;
  }
}

async function getJson(key) {
  const text = await getText(key);
  try {
    return JSON.parse(text);
  } catch {
    throw new ServiceError(502, "A file of the practice arena is not valid JSON.", { code: "PRACTICE_ARENA_CORRUPT" });
  }
}

async function tryGetJson(key) {
  const text = await tryGetText(key);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new ServiceError(502, "A file of the practice arena is not valid JSON.", { code: "PRACTICE_ARENA_CORRUPT" });
  }
}

/** Writes `body` (a string or a Buffer) at `key` */
function putObject(key, body, contentType = "text/plain; charset=utf-8") {
  return run("saving a file", async () => {
    const { s3, bucket } = bank.getClient();
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
  });
}

const putJson = (key, document) => putObject(key, JSON.stringify(document, null, 2), "application/json; charset=utf-8");

/** Moves every object under `prefix` to the bucket's trash folder (never a hard delete) */
const moveToTrash = (prefix) => run("deleting", () => bank.moveToTrash({ prefix }));

module.exports = { getText, tryGetText, getJson, tryGetJson, putObject, putJson, moveToTrash };
