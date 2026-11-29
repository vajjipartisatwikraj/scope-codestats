/**
 * Practice arena controller.
 *
 *   Signed-in person   list, activity, get, run, submit, mySubmissions, allSubmissions, submission, editorial
 *   Staff              solutions
 *   Admin only         upload, remove
 *
 * Wired to URLs in routes/practiceArena.js, which applies the login and admin checks. The rules live
 * in services/practiceArena/practiceService.js. The person is always taken from the login
 * (`req.user`), never from the request body.
 */
const practice = require("../services/practiceArena/practiceService");
const { FILES } = require("../services/practiceArena/format");
const { ServiceError } = require("../utils/ServiceError");
const { createHandler } = require("../utils/controllerHandler");
const log = require("../utils/logger").scope("PRACTICE-ARENA");

const handle = createHandler(log);

const list = handle("listing the practice arena problems", (req) => practice.listProblems(req.user));
const activity = handle("reading the practice arena activity", (req) => practice.activity(req.user, req.query.month));
const get = handle("reading a practice arena problem", (req) => practice.getProblem(req.params.id, req.user));
const run = handle("running code on a practice arena problem", (req) => practice.run(req.params.id, req.user, { language: req.body?.language, code: req.body?.code }));
const submit = handle("submitting code to a practice arena problem", (req) => practice.submit(req.params.id, req.user, { language: req.body?.language, code: req.body?.code }), 201);
const mySubmissions = handle("reading the submissions of a practice arena problem", (req) => practice.mySubmissions(req.params.id, req.user));
const allSubmissions = handle("listing the submissions of a practice arena problem", (req) => practice.allSubmissions(req.params.id, req.user, req.query));
const submission = handle("reading one submission of a practice arena problem", (req) => practice.getSubmission(req.params.id, req.user, req.params.submissionId));
const editorial = handle("reading the editorial of a practice arena problem", (req) => practice.getEditorial(req.params.id, req.user));
const solutions = handle("reading the solutions of a practice arena problem", (req) => practice.getSolutions(req.params.id, req.user));

/**
 * POST /api/practice-arena/admin/problems (multipart)
 *   fields  problemId (the folder name), category (the topic folder name), categoryName (optional,
 *           how the topic is shown), overwrite ("true" to replace a problem that exists)
 *   files   the six files of the problem; any other file (index.json) is ignored
 */
const upload = handle(
  "uploading a practice arena problem",
  (req) => {
    const files = {};
    for (const file of req.files || []) {
      const name = String(file.originalname || "").split(/[\\/]/).pop();
      if (FILES.includes(name)) files[name] = file.buffer.toString("utf-8");
    }
    if (Object.keys(files).length === 0) throw new ServiceError(400, "No problem files were sent.", { code: "NO_FILES" });
    return practice.uploadProblem({
      id: String(req.body?.problemId || "").trim(),
      category: String(req.body?.category || "").trim(),
      categoryName: String(req.body?.categoryName || "").trim() || undefined,
      overwrite: req.body?.overwrite === "true",
      files,
    });
  },
  201
);

const remove = handle("removing a practice arena problem", async (req) => {
  const entry = await practice.deleteProblem(req.params.id);
  return { message: `"${entry.title}" was removed from the practice arena.` };
});

module.exports = { list, activity, get, run, submit, mySubmissions, allSubmissions, submission, editorial, solutions, upload, remove };
