/**
 * What a student does in the practice arena, and what an admin does to the catalogue. The problems
 * are in S3 (catalog.js); the only thing stored in the database is a student's submissions
 * (models/PASubmission.js).
 *
 *   listProblems(user)                   the catalogue with the student's progress on each problem, how many
 *                                        students attempted and solved it and its acceptance rate
 *   activity(user, month)                the student's days on the calendar and their streak
 *   getProblem(id, user)                 one problem as the problem page reads it
 *   run(id, user, { language, code })    the visible tests; nothing is stored
 *   submit(id, user, { language, code }) the hidden tests; the submission is stored
 *   mySubmissions(id, user)
 *   allSubmissions(id, user, query)      everyone's submissions of the problem, one page at a time, without
 *                                        their code (open once the problem is solved; staff: always)
 *   getSubmission(id, user, submissionId)  one submission with its code (your own, or anyone's when open)
 *   getEditorial(id, user)               open once the problem is solved (staff: always)
 *   getSolutions(id, user)               staff only
 *   uploadProblem(upload), deleteProblem(id)          admin
 *
 * The page is the cohort problem page, so answers have the shape that page already reads (a question
 * with `testCases`, `languages`, `submissions`, a run's `execution`, ...). The hidden tests, the
 * solutions (a student never gets them), the editorial and (until the problem is solved) the hints never leave this service.
 */
const mongoose = require("mongoose");
const PASubmission = require("../../models/PASubmission");
const { ServiceError } = require("../../utils/ServiceError");
const { isValidObjectId } = mongoose;
const { isAdminOrTeacher } = require("../../utils/userHelpers");
const catalog = require("./catalog");
const { activityOf, frequencyOf } = require("./activityService");
const { execute } = require("./execution");
const { LANGUAGES } = require("./format");

/** A student sees their latest submissions of a problem, with the code, up to this many */
const SUBMISSIONS_SHOWN = 30;
/** A program longer than this is not a program */
const MAX_CODE_LENGTH = 100 * 1024;

const objectId = (id) => new mongoose.Types.ObjectId(String(id));

/** Staff open the editorial and the solutions at once */
const opensEverything = (user) => isAdminOrTeacher(user);

const hasSolved = (userId, questionId) => PASubmission.exists({ user: userId, questionId, status: "accepted" }).then(Boolean);

function checkAnswer({ language, code }, problem) {
  if (typeof code !== "string" || !code.trim()) throw new ServiceError(400, "Write some code first.", { code: "NO_CODE" });
  if (code.length > MAX_CODE_LENGTH) throw new ServiceError(413, "That program is too long.", { code: "CODE_TOO_LONG" });
  if (!LANGUAGES.includes(language) || !problem.languages.some((entry) => entry.name === language)) {
    throw new ServiceError(400, "This problem cannot be solved in that language.", { code: "BAD_LANGUAGE" });
  }
}

/** The student's progress on each problem: id -> "solved" | "attempted" */
async function progressOf(userId) {
  const rows = await PASubmission.aggregate([
    { $match: { user: objectId(userId) } },
    { $group: { _id: "$questionId", solved: { $max: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } } } },
  ]);
  return new Map(rows.map((row) => [row._id, row.solved ? "solved" : "attempted"]));
}

/** How a problem is doing for everybody: { totalSubmissions, acceptanceRate } */
async function statsOf(questionId) {
  const [row] = await PASubmission.aggregate([
    { $match: { questionId } },
    { $group: { _id: null, total: { $sum: 1 }, accepted: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } } } },
  ]);
  const total = row?.total || 0;
  return { totalSubmissions: total, acceptanceRate: total ? (row.accepted / total) * 100 : 0 };
}

const submissionView = (doc) => ({
  _id: doc._id,
  status: doc.status,
  language: doc.language,
  code: doc.code,
  executionTime: doc.executionTime,
  memoryUsed: doc.memoryUsed,
  score: doc.score,
  passed: doc.passed,
  total: doc.total,
  failedCase: doc.failedCase,
  message: doc.message,
  submittedAt: doc.createdAt,
});

/** A line of the list of everyone's submissions: who, how it went and the figures; never the code */
const listedSubmissionView = (doc) => ({
  _id: doc._id,
  user: doc.user ? { _id: doc.user._id, name: doc.user.name, username: doc.user.username, avatar: doc.user.profilePicture } : null,
  status: doc.status,
  language: doc.language,
  executionTime: doc.executionTime,
  memoryUsed: doc.memoryUsed,
  score: doc.score,
  passed: doc.passed,
  total: doc.total,
  failedCase: doc.failedCase,
  submittedAt: doc.createdAt,
});

const latestSubmissions = (userId, questionId) =>
  PASubmission.find({ user: userId, questionId }).sort({ createdAt: -1 }).limit(SUBMISSIONS_SHOWN).lean().then((list) => list.map(submissionView));

/** The share of submissions that were accepted, as a percentage with one decimal; null when there are none */
const acceptanceOf = (figures) => (figures && figures.submissions > 0 ? Math.round((figures.accepted / figures.submissions) * 1000) / 10 : null);

// ---- The catalogue ------------------------------------------------------------------------------------

async function listProblems(user) {
  const [entries, progress, frequency] = await Promise.all([catalog.listEntries(), progressOf(user.id), frequencyOf()]);
  const problems = entries.map((entry) => ({
    _id: entry.id,
    title: entry.title,
    difficultyLevel: entry.difficulty,
    category: entry.category,
    categoryId: entry.categoryId,
    tags: entry.tags,
    marks: entry.marks,
    status: progress.get(entry.id) || null,
    attempted: frequency.get(entry.id)?.attempted || 0,
    solved: frequency.get(entry.id)?.solved || 0,
    acceptanceRate: acceptanceOf(frequency.get(entry.id)),
  }));
  return { problems };
}

async function getProblem(id, user) {
  const entry = await catalog.findEntry(id);
  const { problem, meta } = await catalog.loadProblem(entry);
  const [submissions, solved, stats] = await Promise.all([latestSubmissions(user.id, id), hasSolved(user.id, id), statsOf(id)]);
  const open = solved || opensEverything(user);

  const companies = Array.isArray(problem.companies) ? problem.companies : String(problem.companies || "").split(",").map((name) => name.trim()).filter(Boolean);
  return {
    _id: id,
    title: problem.title,
    description: problem.description,
    type: "programming",
    difficultyLevel: problem.difficulty,
    marks: problem.marks ?? entry.marks,
    tags: problem.tags || [],
    companies,
    category: entry.category,
    // Hints open with the editorial and the solutions, once the problem is solved
    hints: open ? problem.hints || [] : [],
    // Only the starting code goes out; the solutions stay here
    languages: problem.languages.map(({ name, boilerplateCode }) => ({ name, boilerplateCode })),
    defaultLanguage: problem.defaultLanguage || problem.languages[0].name,
    constraints: { timeLimit: meta.timePerTestMs, memoryLimit: meta.memoryMb },
    // What a Run feeds the program, with the explanation of each; the hidden tests are not here
    testCases: (problem.testCases || []).map(({ input, output, explanation }) => ({ input, output, explanation, hidden: false })),
    encryptedEditor: false,
    stats,
    submissions,
  };
}

// ---- Run and submit -------------------------------------------------------------------------------------

async function run(id, user, answer) {
  const entry = await catalog.findEntry(id);
  const { problem, meta, visibleInput, visibleOutput } = await catalog.loadProblem(entry);
  checkAnswer(answer, problem);
  const { execution } = await execute({
    kind: "visible",
    meta,
    input: visibleInput,
    expected: visibleOutput,
    examples: problem.testCases || [],
    language: answer.language,
    code: answer.code,
  });
  return execution;
}

async function submit(id, user, answer) {
  const entry = await catalog.findEntry(id);
  const { problem, meta } = await catalog.loadProblem(entry);
  checkAnswer(answer, problem);
  const hidden = await catalog.loadHidden(entry);
  const { execution, outcome } = await execute({
    kind: "hidden",
    meta,
    input: hidden.input,
    expected: hidden.output,
    language: answer.language,
    code: answer.code,
  });
  const marks = problem.marks ?? entry.marks;
  const saved = await PASubmission.create({
    user: user.id,
    questionId: id,
    category: entry.categoryId,
    title: entry.title,
    language: answer.language,
    code: answer.code,
    status: outcome.status,
    passed: outcome.passed,
    total: outcome.total,
    failedCase: outcome.failedCase,
    executionTime: outcome.timeMs,
    memoryUsed: outcome.memoryKb,
    marks,
    score: outcome.status === "accepted" ? marks : 0,
    message: outcome.message,
    byStaff: Boolean(opensEverything(user)),
  });
  return { submission: submissionView(saved), execution, isCorrect: outcome.status === "accepted" };
}

const mySubmissions = (id, user) => latestSubmissions(user.id, id);

const activity = (user, month) => activityOf(user, month);

// ---- What opens once a problem is solved ----------------------------------------------------------------

async function assertOpen(id, user) {
  if (opensEverything(user) || (await hasSolved(user.id, id))) return;
  throw new ServiceError(403, "Solve the problem first.", { error: "NO_ACCEPTED_SUBMISSION" });
}

async function getEditorial(id, user) {
  const entry = await catalog.findEntry(id);
  await assertOpen(id, user);
  const { problem } = await catalog.loadProblem(entry);
  return { editorial: problem.editorial || "" };
}

async function getSolutions(id, user) {
  // The reference solutions are for staff: a student works the problem out, then reads the editorial
  if (!opensEverything(user)) throw new ServiceError(403, "Solutions are for admins and teachers.", { error: "FORBIDDEN" });
  const entry = await catalog.findEntry(id);
  const { problem } = await catalog.loadProblem(entry);
  return {
    type: "programming",
    languages: problem.languages.filter((language) => language.solutionCode).map(({ name, solutionCode }) => ({ name, solutionCode })),
  };
}

// ---- Everyone's submissions -------------------------------------------------------------------------------

const PAGE_SIZE_DEFAULT = 10;
const PAGE_SIZE_MAX = 50;
const SORT_FIELDS = { time: "executionTime", memory: "memoryUsed" };

/**
 * One page of everyone's submissions of a problem, newest first or sorted by time or memory. The code
 * is not in it (a page of long programs would be heavy): a line opens through getSubmission.
 *
 * @param {{page?, limit?, language?, status?, sort?: "time"|"memory", dir?: "asc"|"desc"}} query
 * @returns {{ submissions, total, page, limit }}
 */
async function allSubmissions(id, user, query = {}) {
  await catalog.findEntry(id);
  await assertOpen(id, user);
  const limit = Math.min(PAGE_SIZE_MAX, Math.max(1, Number.parseInt(query.limit, 10) || PAGE_SIZE_DEFAULT));
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const filter = { questionId: id };
  if (LANGUAGES.includes(query.language)) filter.language = query.language;
  if (PASubmission.STATUSES.includes(query.status)) filter.status = query.status;
  const field = SORT_FIELDS[query.sort];
  const sort = field ? { [field]: query.dir === "desc" ? -1 : 1, createdAt: -1 } : { createdAt: -1 };

  const [total, found] = await Promise.all([
    PASubmission.countDocuments(filter),
    PASubmission.find(filter).select("-code -message").sort(sort).skip((page - 1) * limit).limit(limit).populate("user", "name username profilePicture").lean(),
  ]);
  return { submissions: found.map(listedSubmissionView), total, page, limit };
}

/** One submission with its code and error. Your own always; anyone's once the problem is solved (staff: always). */
async function getSubmission(id, user, submissionId) {
  if (!isValidObjectId(submissionId)) throw new ServiceError(404, "That submission does not exist.", { code: "NOT_FOUND" });
  const doc = await PASubmission.findOne({ _id: submissionId, questionId: id }).populate("user", "name username profilePicture").lean();
  if (!doc) throw new ServiceError(404, "That submission does not exist.", { code: "NOT_FOUND" });
  if (String(doc.user?._id) !== String(user.id)) await assertOpen(id, user);
  return { ...submissionView(doc), user: listedSubmissionView(doc).user };
}

// ---- Admin ----------------------------------------------------------------------------------------------

const uploadProblem = (upload) => catalog.saveProblem(upload);
const deleteProblem = (id) => catalog.removeProblem(id);

module.exports = { listProblems, activity, getProblem, run, submit, mySubmissions, allSubmissions, getSubmission, getEditorial, getSolutions, uploadProblem, deleteProblem };
