/**
 * What the practice arena (and SQLStudio, which has the same screens) says about how people are doing,
 * worked out from the submissions:
 *
 *   frequencyOf()          for each problem, how many students attempted it and how many solved it, and how
 *                          many submissions it has and how many were accepted (its acceptance rate)
 *   activityOf(user, month)  a student's days on the calendar, and their streak
 *
 * Both take the model of the submissions as a last argument (the practice arena's PASubmission by default;
 * SQLStudio passes its own). A model needs `user`, `questionId`, `status` and `byStaff`.
 *
 * A "student" here is anyone who is not an admin or a teacher (a submission records that in `byStaff`).
 * Days are Indian dates (the platform works in IST), whatever the server's own time zone is.
 */
const mongoose = require("mongoose");
const PASubmission = require("../../models/PASubmission");
const { ServiceError } = require("../../utils/ServiceError");

const TIME_ZONE = "Asia/Kolkata";
const FREQUENCY_TTL_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

const frequencyCache = new Map(); // model -> { at, byProblem: Map(questionId -> { attempted, solved }) }

/**
 * { attempted, solved, submissions, accepted } of every problem that has a submission: the number of
 * different students who submitted, and of those who got it accepted; the number of submissions, and
 * of those the accepted ones. Kept for a minute, since it reads every submission.
 */
async function frequencyOf(Model = PASubmission) {
  const cached = frequencyCache.get(Model);
  if (cached && Date.now() - cached.at < FREQUENCY_TTL_MS) return cached.byProblem;
  const rows = await Model.aggregate([
    { $match: { byStaff: { $ne: true } } },
    {
      $group: {
        _id: { question: "$questionId", user: "$user" },
        submissions: { $sum: 1 },
        accepted: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } },
      },
    },
    {
      $group: {
        _id: "$_id.question",
        attempted: { $sum: 1 },
        solved: { $sum: { $cond: [{ $gt: ["$accepted", 0] }, 1, 0] } },
        submissions: { $sum: "$submissions" },
        accepted: { $sum: "$accepted" },
      },
    },
  ]);
  const byProblem = new Map(rows.map((row) => [row._id, { attempted: row.attempted, solved: row.solved, submissions: row.submissions, accepted: row.accepted }]));
  frequencyCache.set(Model, { at: Date.now(), byProblem });
  return byProblem;
}

/** "2026-11-27" for a moment, as a calendar date in IST */
const istDate = (moment = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(moment);

/** Whole days from one "YYYY-MM-DD" to another */
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

/**
 * The streak of a list of days (oldest first) on which the student solved something: the run of days
 * that ends today or yesterday (today may still be to come), and the longest run there has been.
 */
function streaksOf(solvedDays, today) {
  let longest = 0;
  let run = 0;
  solvedDays.forEach((day, index) => {
    run = index > 0 && daysBetween(solvedDays[index - 1], day) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  const last = solvedDays[solvedDays.length - 1];
  const current = last && daysBetween(last, today) <= 1 ? run : 0;
  return { current, longest };
}

/**
 * @param {{id: string}} user
 * @param {string} [month]  "YYYY-MM"; the current month (in IST) when left out
 * @returns {{ month, today, days: [{ date, submissions, solved }], streak: { current, longest, activeDays } }}
 *   `days` are the days of that month with a submission; `solved` is how many were accepted. A day counts
 *   toward the streak when something was solved on it.
 */
async function activityOf(user, month, Model = PASubmission) {
  const today = istDate();
  const wanted = month || today.slice(0, 7);
  if (!MONTH.test(wanted)) throw new ServiceError(400, "The month must look like 2026-11.", { code: "BAD_MONTH" });

  const days = await Model.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(String(user.id)) } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TIME_ZONE } },
        submissions: { $sum: 1 },
        solved: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  const solvedDays = days.filter((day) => day.solved > 0).map((day) => day._id);
  return {
    month: wanted,
    today,
    days: days.filter((day) => day._id.startsWith(wanted)).map((day) => ({ date: day._id, submissions: day.submissions, solved: day.solved })),
    streak: { ...streaksOf(solvedDays, today), activeDays: solvedDays.length },
  };
}

module.exports = { frequencyOf, activityOf, streaksOf, istDate };
