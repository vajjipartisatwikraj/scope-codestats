/**
 * What a student does in SQLStudio, and what an admin does to its catalogue. The questions are in S3
 * (the SQL judge's files, services/sqlJudge/, and the catalogue, catalog.js); the only thing stored in
 * the database is a student's submissions (models/SqlStudioSubmission.js).
 *
 *   listProblems(user)             the catalogue with the student's progress on each question, how many
 *                                  students attempted and solved it and its acceptance rate
 *   activity(user, month)          the student's days on the calendar and their streak
 *   getProblem(id, user)           one question as the problem page reads it
 *   getContext(id)                 the schema, the starting query and the sample testcases
 *   run(id, user, sql)             the visible testcases; nothing is stored
 *   submit(id, user, sql)          every testcase; the submission is stored
 *   mySubmissions, allSubmissions, getSubmission, getEditorial, getSolutions
 *   previewProblem(body)           admin: the expected rows of every testcase, nothing is written
 *   publishProblem(body)           admin: write a question to S3 and put it in the catalogue
 *   removeProblem(id)              admin: take a question off the catalogue
 *   loadForImport(id, version)     a cohort imports a question: its source, so no new publishing is needed
 *
 * The page is the cohort problem page, so answers have the shape that page already reads. The hidden
 * testcases, the solution, the editorial and (until the question is solved) the hints never leave this
 * service. Run and Submit count against the daily limits of the SQL judge (services/sqlJudge/usageLimits.js).
 */
const mongoose = require("mongoose");
const SqlStudioSubmission = require("../../models/SqlStudioSubmission");
const { ServiceError } = require("../../utils/ServiceError");
const { isAdminOrTeacher } = require("../../utils/userHelpers");
const { sqlJudge } = require("../judges");
const sqlQuestionService = require("../sqlQuestionService");
const { SqlJudgeError } = require("../sqlJudge/errors");
const store = require("../sqlJudge/store");
const questionStore = require("../sqlJudge/questionStore");
const { activityOf, frequencyOf } = require("../practiceArena/activityService");
const catalog = require("./catalog");
const { TOPICS, findTopic } = require("./topics");
const { isValidObjectId } = mongoose;
/** A student sees their latest submissions of a question, with the code, up to this many */
const SUBMISSIONS_SHOWN = 30;
const objectId = (id) => new mongoose.Types.ObjectId(String(id));
/** Staff open the editorial and the solution at once */
const opensEverything = (user) => isAdminOrTeacher(user);
const hasSolved = (userId, questionId) => SqlStudioSubmission.exists({ user: userId, questionId, status: "accepted" }).then(Boolean);
const topicName = (id) => findTopic(id)?.name || id || "";
// ---- The files of a question ----------------------------------------------------------------------------
const studioFile = (entry) => `${questionStore.privateBase(entry.id, entry.version)}/studio.json`;
/** What SQLStudio keeps beside the question: its rich description, topic, hints, editorial and starting query */
const readExtras = (entry) => store.getJson(studioFile(entry)).catch(() => ({}));
/** The student's progress on each question: id -> "solved" | "attempted" */
async function progressOf(userId) {
  const rows = await SqlStudioSubmission.aggregate([
    { $match: { user: objectId(userId) } },
    { $group: { _id: "$questionId", solved: { $max: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } } } },
  ]);
  return new Map(rows.map((row) => [row._id, row.solved ? "solved" : "attempted"]));
}
/** How a question is doing for everybody: { totalSubmissions, acceptanceRate } */
async function statsOf(questionId) {
  const [row] = await SqlStudioSubmission.aggregate([
    { $match: { questionId } },
    { $group: { _id: null, total: { $sum: 1 }, accepted: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } } } },
  ]);
  const total = row?.total || 0;
  return { totalSubmissions: total, acceptanceRate: total ? (row.accepted / total) * 100 : 0 };
}
const submissionView = (doc) => ({
  _id: doc._id,
  status: doc.status,
  language: "sql",
  code: doc.code,
  executionTime: doc.executionTime,
  memoryUsed: 0,
  score: doc.score,
  passed: doc.passed,
  total: doc.total,
  failedCase: doc.failedAt || null,
  message: doc.message,
  submittedAt: doc.createdAt,
  // The same fields a cohort SQL submission carries, which the problem screen reads after a submit
  sqlResult: { judgeStatus: doc.status, testCasesPassed: doc.passed, testCasesTotal: doc.total, failedAt: doc.failedAt || null, errorMessage: doc.message || null },
});
/** A line of the list of everyone's submissions: who, how it went and the figures; never the code */
const listedSubmissionView = (doc) => ({
  _id: doc._id,
  user: doc.user ? { _id: doc.user._id, name: doc.user.name, username: doc.user.username, avatar: doc.user.profilePicture } : null,
  status: doc.status,
  language: "sql",
  executionTime: doc.executionTime,
  memoryUsed: 0,
  score: doc.score,
  passed: doc.passed,
  total: doc.total,
  failedCase: doc.failedAt || null,
  submittedAt: doc.createdAt,
});
const latestSubmissions = (userId, questionId) =>
  SqlStudioSubmission.find({ user: userId, questionId }).sort({ createdAt: -1 }).limit(SUBMISSIONS_SHOWN).lean().then((list) => list.map(submissionView));
/** The share of submissions that were accepted, as a percentage with one decimal; null when there are none */
const acceptanceOf = (figures) => (figures && figures.submissions > 0 ? Math.round((figures.accepted / figures.submissions) * 1000) / 10 : null);
// ---- The catalogue ------------------------------------------------------------------------------------
async function listProblems(user) {
  const [entries, progress, frequency] = await Promise.all([catalog.listEntries(), progressOf(user.id), frequencyOf(SqlStudioSubmission)]);
  const problems = entries.map((entry) => ({
    _id: entry.id,
    version: entry.version,
    title: entry.title,
    difficultyLevel: entry.difficulty,
    category: topicName(entry.topic),
    categoryId: entry.topic,
    tags: entry.tags,
    marks: entry.marks,
    status: progress.get(entry.id) || null,
    attempted: frequency.get(entry.id)?.attempted || 0,
    solved: frequency.get(entry.id)?.solved || 0,
    acceptanceRate: acceptanceOf(frequency.get(entry.id)),
  }));
  return { problems, topics: TOPICS };
}
const activity = (user, month) => activityOf(user, month, SqlStudioSubmission);
async function getProblem(id, user) {
  const entry = await catalog.findEntry(id);
  const [extras, submissions, solved, stats] = await Promise.all([readExtras(entry), latestSubmissions(user.id, id), hasSolved(user.id, id), statsOf(id)]);
  const open = solved || opensEverything(user);
  return {
    _id: id,
    title: entry.title,
    description: extras.description || "",
    type: "sql",
    difficultyLevel: entry.difficulty,
    marks: entry.marks,
    tags: entry.tags,
    companies: extras.companies || [],
    category: topicName(entry.topic),
    // Hints open with the editorial, once the question is solved
    hints: open ? extras.hints || [] : [],
    encryptedEditor: false,
    stats,
    submissions,
  };
}
/** The schema, the starting query and the sample testcases (with their expected rows), as the solving screen reads them */
async function getContext(id) {
  const entry = await catalog.findEntry(id);
  const [extras, visible, schemaSql] = await Promise.all([
    readExtras(entry),
    questionStore.loadPublicQuestion(entry.id, entry.version),
    store.getText(`${questionStore.privateBase(entry.id, entry.version)}/schema.sql`),
  ]);
  const { question, testcases } = visible;
  return {
    questionId: id,
    judgeQuestionId: id,
    judgeVersion: entry.version,
    database: question.database || { type: "MYSQL", version: "8.4" },
    schemaSql,
    boilerplateSql: extras.boilerplateSql || sqlQuestionService.DEFAULT_BOILERPLATE_SQL,
    expectedColumns: question.outputFormat?.columns || [],
    constraints: question.constraints || [],
    outputFormat: question.outputFormat || null,
    visibleTestcaseCount: testcases.length,
    hiddenTestcaseCount: 0,
    totalTestcaseCount: testcases.length,
    testcases: testcases.map(({ id: testcaseId, seedSql, expected }) => ({ id: testcaseId, seedSql: seedSql || "", expected: expected || null })),
  };
}
// ---- Run and submit -------------------------------------------------------------------------------------
function checkQuery(sql) {
  if (typeof sql !== "string" || !sql.trim()) throw new ServiceError(400, "Write a query first.", { code: "NO_SQL" });
}
async function run(id, user, { sql }) {
  checkQuery(sql);
  const entry = await catalog.findEntry(id);
  const verdict = await sqlJudge.withUsage({ userId: user.id, questionId: id, kind: "run" }, () => sqlJudge.run({ questionId: id, version: entry.version, sql }));
  return {
    mode: "RUN",
    status: verdict.status,
    passed: verdict.passed ?? 0,
    total: verdict.total ?? 0,
    executionTimeMs: verdict.executionTimeMs ?? 0,
    ...(verdict.error ? { error: verdict.error } : {}),
    ...(verdict.failedAt ? { failedAt: verdict.failedAt } : {}),
    testcases: verdict.testcases || [],
  };
}
async function submit(id, user, { sql }) {
  checkQuery(sql);
  const entry = await catalog.findEntry(id);
  const verdict = await sqlJudge.withUsage({ userId: user.id, questionId: id, kind: "submit" }, () => sqlJudge.submit({ questionId: id, version: entry.version, sql }));
  // The judge itself failed: there is nothing to record, and the call was not counted
  if (verdict.internal) throw new ServiceError(502, verdict.error, { code: "SQLJUDGE_FUNCTION_ERROR" });
  const graded = sqlQuestionService.gradeSubmitVerdict(verdict, { marks: entry.marks });
  const saved = await SqlStudioSubmission.create({
    user: user.id,
    questionId: id,
    version: entry.version,
    topic: entry.topic,
    title: entry.title,
    code: sql,
    status: graded.status,
    passed: graded.passed,
    total: graded.total,
    failedAt: graded.failedAt || "",
    executionTime: graded.executionTimeMs,
    marks: entry.marks,
    score: graded.score,
    message: (graded.errorMessage || "").slice(0, 2000),
    byStaff: Boolean(opensEverything(user)),
  });
  return {
    submission: submissionView(saved),
    isCorrect: graded.isCorrect,
    summary: { total: graded.total, passed: graded.passed, failed: Math.max(graded.total - graded.passed, 0) },
  };
}
const mySubmissions = (id, user) => latestSubmissions(user.id, id);
// ---- What opens once a question is solved ---------------------------------------------------------------
async function assertOpen(id, user) {
  if (opensEverything(user) || (await hasSolved(user.id, id))) return;
  throw new ServiceError(403, "Solve the question first.", { error: "NO_ACCEPTED_SUBMISSION" });
}
async function getEditorial(id, user) {
  const entry = await catalog.findEntry(id);
  await assertOpen(id, user);
  return { editorial: (await readExtras(entry)).editorial || "" };
}
async function getSolutions(id, user) {
  // The reference query is for staff: a student works the question out, then reads the editorial
  if (!opensEverything(user)) throw new ServiceError(403, "Solutions are for admins and teachers.", { error: "FORBIDDEN" });
  const entry = await catalog.findEntry(id);
  const solutionSql = await store.getText(`${questionStore.privateBase(entry.id, entry.version)}/solution.sql`).catch(() => "");
  return { type: "sql", solutionSql: solutionSql.trim() };
}
// ---- Everyone's submissions -------------------------------------------------------------------------------
const PAGE_SIZE_DEFAULT = 10;
const PAGE_SIZE_MAX = 50;
/**
 * One page of everyone's submissions of a question, newest first or sorted by time. The code is not in
 * it (a page of long queries would be heavy): a line opens through getSubmission.
 */
async function allSubmissions(id, user, query = {}) {
  await catalog.findEntry(id);
  await assertOpen(id, user);
  const limit = Math.min(PAGE_SIZE_MAX, Math.max(1, Number.parseInt(query.limit, 10) || PAGE_SIZE_DEFAULT));
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const filter = { questionId: id };
  if (SqlStudioSubmission.STATUSES.includes(query.status)) filter.status = query.status;
  const sort = query.sort === "time" ? { executionTime: query.dir === "desc" ? -1 : 1, createdAt: -1 } : { createdAt: -1 };
  const [total, found] = await Promise.all([
    SqlStudioSubmission.countDocuments(filter),
    SqlStudioSubmission.find(filter).select("-code -message").sort(sort).skip((page - 1) * limit).limit(limit).populate("user", "name username profilePicture").lean(),
  ]);
  return { submissions: found.map(listedSubmissionView), total, page, limit };
}
/** One submission with its code and error. Your own always; anyone's once the question is solved (staff: always). */
async function getSubmission(id, user, submissionId) {
  if (!isValidObjectId(submissionId)) throw new ServiceError(404, "That submission does not exist.", { code: "NOT_FOUND" });
  const doc = await SqlStudioSubmission.findOne({ _id: submissionId, questionId: id }).populate("user", "name username profilePicture").lean();
  if (!doc) throw new ServiceError(404, "That submission does not exist.", { code: "NOT_FOUND" });
  if (String(doc.user?._id) !== String(user.id)) await assertOpen(id, user);
  return { ...submissionView(doc), user: listedSubmissionView(doc).user };
}
// ---- Admin ----------------------------------------------------------------------------------------------
/** "Generate outputs": the expected rows of every testcase, from the solution. Nothing is written. */
const previewProblem = (body) => sqlQuestionService.generateOutputs(sqlQuestionService.parseSqlQuestionPayload(body));
/**
 * Writes a question to S3 and puts it in the catalogue. The body is the cohort SQL question
 * (title, description, difficultyLevel, marks, schemaSql, solutionSql, testcases [{id, seedSql, visible}], hints,
 * editorial, tags, constraints) plus `topic`, one of the ids in topics.js.
 *
 * A question that is already in SQLStudio is published again only with `replace: true`, and then as the
 * next version: cohorts that imported the earlier version keep it, students get the new one.
 */
async function publishProblem(body) {
  const input = sqlQuestionService.parseSqlQuestionPayload(body);
  const topic = findTopic(body?.topic);
  if (!topic) throw new ServiceError(400, `"topic" must be one of: ${TOPICS.map((entry) => entry.id).join(", ")}.`, { code: "BAD_TOPIC" });
  const existing = (await catalog.listEntries()).find((entry) => entry.id === input.judgeQuestionId);
  if (existing && body?.replace !== true) {
    throw new ServiceError(409, `"${input.judgeQuestionId}" is already in SQLStudio. Publish it again with Replace to add a new version.`, { code: "ALREADY_EXISTS" });
  }
  const version = existing ? existing.version + 1 : input.judgeVersion;
  let published;
  try {
    published = await sqlQuestionService.publishToJudge({ ...input, judgeVersion: version, overwrite: false });
  } catch (error) {
    if (error instanceof SqlJudgeError && error.code === "ALREADY_EXISTS") {
      throw new ServiceError(409, `The id "${input.judgeQuestionId}" is already used by another SQL question. Choose another id.`, { code: "ID_TAKEN" });
    }
    throw error;
  }
  const publishedAt = new Date().toISOString();
  const entry = { id: input.judgeQuestionId, version, title: input.title, difficulty: input.difficultyLevel, topic: topic.id, tags: input.tags, marks: input.marks, publishedAt };
  await store.putJson(studioFile(entry), {
    topic: topic.id,
    description: input.description,
    boilerplateSql: input.boilerplateSql,
    hints: input.hints,
    editorial: input.editorial,
    companies: input.companies,
  });
  const saved = await catalog.saveEntry(entry);
  return { entry: saved, replaced: Boolean(existing), outputColumns: published.outputColumns || [], visible: published.visible, hidden: published.hidden };
}
/** The question leaves the catalogue. Its files stay in S3, because cohorts that imported it still use them. */
const removeProblem = (id) => catalog.removeEntry(id);
// ---- Import into a cohort -------------------------------------------------------------------------------
/**
 * Everything a cohort needs to hold a question of SQLStudio as its own, in the shape of the cohort SQL
 * payload (see sqlQuestionService.buildQuestionDocument). Nothing is published again: the cohort question
 * points at the same files and version.
 */
async function loadForImport(id, version) {
  const entry = await catalog.findEntry(id);
  const wanted = version === undefined || version === null ? entry.version : Number(version);
  if (!Number.isInteger(wanted) || wanted < 1 || wanted > entry.version) throw new ServiceError(400, "That version does not exist.", { code: "BAD_VERSION" });
  const pinned = { ...entry, version: wanted };
  const base = questionStore.privateBase(id, wanted);
  const [extras, config, schemaSql, solutionSql, publicQuestion] = await Promise.all([
    readExtras(pinned),
    store.getJson(`${base}/question-config.json`),
    store.getText(`${base}/schema.sql`),
    store.getText(`${base}/solution.sql`),
    questionStore.loadPublicQuestion(id, wanted),
  ]);
  const visible = config.testcases?.visible || [];
  const hidden = config.testcases?.hidden || [];
  const testcases = await Promise.all(
    [...visible.map((tc) => [tc, true]), ...hidden.map((tc) => [tc, false])].map(async ([testcaseId, isVisible]) => ({
      id: testcaseId,
      visible: isVisible,
      seedSql: await store.getText(`${base}/testcases/${testcaseId}/seed.sql`),
    }))
  );
  return {
    title: entry.title,
    description: extras.description || publicQuestion.question.description || "",
    difficultyLevel: entry.difficulty,
    marks: entry.marks,
    judgeQuestionId: id,
    judgeVersion: wanted,
    schemaSql,
    solutionSql,
    boilerplateSql: extras.boilerplateSql || sqlQuestionService.DEFAULT_BOILERPLATE_SQL,
    testcases,
    constraints: publicQuestion.question.constraints || [],
    hints: extras.hints || [],
    tags: entry.tags,
    companies: extras.companies || [],
    editorial: extras.editorial || "",
  };
}
// ---- Export (admin) ---------------------------------------------------------------------------------------
/**
 * A question as an admin uploads one, so the file can be edited and uploaded again (with Replace it becomes the next
 * version): the id, the topic, the text, the schema, the solution and every testcase with its seed. The expected rows
 * and the version are left out, because "Generate outputs" makes the first again and publishing sets the second.
 */
async function exportProblem(id) {
  const entry = await catalog.findEntry(id);
  const { judgeVersion, judgeQuestionId, title, ...rest } = await loadForImport(id);
  return { judgeQuestionId, title, topic: entry.topic, ...rest };
}
module.exports = {
  exportProblem,
  listProblems,
  activity,
  getProblem,
  getContext,
  run,
  submit,
  mySubmissions,
  allSubmissions,
  getSubmission,
  getEditorial,
  getSolutions,
  previewProblem,
  publishProblem,
  removeProblem,
  loadForImport,
};
