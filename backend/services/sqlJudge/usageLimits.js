/**
 * Daily limits on the SQL judge. Every Run and Submit costs a call of the Lambda function, so these
 * limits are about cost, not load. They apply to everyone who runs SQL and reset at midnight IST.
 *
 *   Run      SQL_DAILY_RUN_LIMIT per user, SQL_QUESTION_RUN_LIMIT per user and question
 *   Submit   SQL_DAILY_SUBMIT_LIMIT per user
 *   All      SQL_GLOBAL_DAILY_LIMIT for the whole platform, a stop in case something else fails
 *
 * Runs and Submits have separate counters, so a student who has used up their Runs can still Submit
 * the answer they have. A user can have one call in progress at a time: a second one is refused until
 * the first finishes (the editor disables the buttons while one runs, so only a script is affected).
 *
 * A call that never produced an answer because of a fault of the judge (the function was down, it
 * crashed, the question is broken) is not counted against the student. A SQL error or a timeout of
 * the student's own query is counted: it used the function.
 *
 * The counters are in MongoDB, with an atomic "add one only if under the limit", so two quick requests
 * cannot both pass, and the counts survive a restart and are shared by every server process. The
 * "one at a time" rule is kept in memory, so with several server processes it applies to each of them.
 */
const SqlUsageCounter = require("../../models/SqlUsageCounter");
const { getConfig } = require("../../config/sqlJudge");
const { SqlJudgeError } = require("./errors");
const log = require("../../utils/logger").scope("SQL-JUDGE");
const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DUPLICATE_KEY = 11000;
const inProgress = new Set(); // user ids with a call in progress
// The unique index is what makes a full counter refuse another call, so it must exist before the first use
let indexReady = null;
const ensureIndex = () => (indexReady = indexReady || SqlUsageCounter.init().catch((error) => ((indexReady = null), Promise.reject(error))));
/** The day in India ("2026-12-01") and the moment it ends */
function today(now = Date.now()) {
  const ist = new Date(now + IST_OFFSET_MS);
  const day = ist.toISOString().slice(0, 10);
  const resetsAt = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + 1) - IST_OFFSET_MS);
  return { day, resetsAt };
}
/**
 * Adds one to the counter unless it is at its limit. A counter at its limit does not match the filter,
 * so the upsert tries to create it again and fails on the unique key: that is how "full" shows up.
 */
async function take(key, limit, expiresAt) {
  try {
    await SqlUsageCounter.findOneAndUpdate({ key, count: { $lt: limit } }, { $inc: { count: 1 }, $setOnInsert: { expiresAt } }, { upsert: true });
    return true;
  } catch (error) {
    if (error.code === DUPLICATE_KEY) return false;
    throw error;
  }
}
const giveBack = (keys) => Promise.all(keys.map((key) => SqlUsageCounter.updateOne({ key, count: { $gt: 0 } }, { $inc: { count: -1 } }))).catch((error) => log.warn("Could not give a SQL call back:", error.message));
function limitReached({ scope, limit, kind, resetsAt }) {
  const noun = kind === "submit" ? "SQL submissions" : "SQL runs";
  const when = "The limit resets at 12:00 am IST.";
  const message =
    scope === "global"
      ? "SQL running has reached the limit for the whole platform today. Please try again tomorrow."
      : scope === "question"
      ? `You have used all ${limit} runs for this question today. Try another question, or come back tomorrow. ${when}`
      : `You have used all ${limit} ${noun} for today. ${when}`;
  return new SqlJudgeError(message, { status: 429, code: "SQL_LIMIT_REACHED", details: { scope, limit, resetsAt } });
}
/**
 * Runs `work` (the call to the judge) if the user is within the limits, and counts it.
 *
 * @param {{userId: string, questionId: string, kind: "run"|"submit"}} call
 * @param {() => Promise<any>} work
 */
async function withUsage({ userId, questionId, kind }, work) {
  const user = String(userId);
  if (inProgress.has(user)) {
    throw new SqlJudgeError("Wait for your previous run to finish.", { status: 429, code: "SQL_BUSY" });
  }
  inProgress.add(user);
  const taken = [];
  try {
    await ensureIndex();
    const limits = getConfig().limits;
    const { day, resetsAt } = today();
    const expiresAt = new Date(resetsAt.getTime() + 2 * DAY_MS);
    const counters = [
      { scope: "user", key: `${day}:${kind}:${user}`, limit: kind === "submit" ? limits.dailySubmits : limits.dailyRuns },
      ...(kind === "run" ? [{ scope: "question", key: `${day}:q:${user}:${questionId}`, limit: limits.questionRuns }] : []),
      { scope: "global", key: `${day}:global`, limit: limits.globalDaily },
    ];
    for (const counter of counters) {
      let counted;
      try {
        counted = await take(counter.key, counter.limit, expiresAt);
      } catch (error) {
        await giveBack(taken); // the database failed: leave nothing counted
        throw error;
      }
      if (!counted) {
        await giveBack(taken);
        if (counter.scope === "global") log.warn(`The daily SQL limit for the whole platform (${counter.limit}) has been reached`);
        throw limitReached({ ...counter, kind, resetsAt });
      }
      taken.push(counter.key);
    }
    try {
      const result = await work();
      // The judge could not run it: not the student's call to pay for
      if (result?.internal) await giveBack(taken);
      return result;
    } catch (error) {
      await giveBack(taken);
      throw error;
    }
  } finally {
    inProgress.delete(user);
  }
}
module.exports = { withUsage, today };
