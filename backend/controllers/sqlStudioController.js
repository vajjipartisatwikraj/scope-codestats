/**
 * SQLStudio controller.
 *
 *   Signed-in person   list, activity, get, context, run, submit, mySubmissions, allSubmissions, submission, editorial
 *   Staff              solutions
 *   Admin only         preview, publish, remove, exportQuestion
 *
 * Wired to URLs in routes/sqlStudio.js, which applies the login and admin checks. The rules live in
 * services/sqlStudio/sqlStudioService.js. The person is always taken from the login (`req.user`), never
 * from the request body.
 */
const studio = require("../services/sqlStudio/sqlStudioService");
const { SqlJudgeError } = require("../services/sqlJudge/errors");
const { ServiceError } = require("../utils/ServiceError");
const { createHandler } = require("../utils/controllerHandler");
const log = require("../utils/logger").scope("SQL-STUDIO");
const answer = createHandler(log);
/** The SQL judge has its own error type (a daily limit, the engine being down); the answer is the same kind of message with its code */
const handle = (action, work, successStatus) =>
  answer(
    action,
    async (req) => {
      try {
        return await work(req);
      } catch (error) {
        if (error instanceof SqlJudgeError) {
          throw new ServiceError(error.status, error.message, { code: error.code, ...(error.details ? { details: error.details } : {}) });
        }
        throw error;
      }
    },
    successStatus
  );
const list = handle("listing the SQLStudio questions", (req) => studio.listProblems(req.user));
const activity = handle("reading the SQLStudio activity", (req) => studio.activity(req.user, req.query.month));
const get = handle("reading a SQLStudio question", (req) => studio.getProblem(req.params.id, req.user));
const context = handle("reading the context of a SQLStudio question", (req) => studio.getContext(req.params.id));
const run = handle("running a query on a SQLStudio question", (req) => studio.run(req.params.id, req.user, { sql: req.body?.sql }));
const submit = handle("submitting a query to a SQLStudio question", (req) => studio.submit(req.params.id, req.user, { sql: req.body?.sql }), 201);
const mySubmissions = handle("reading the submissions of a SQLStudio question", (req) => studio.mySubmissions(req.params.id, req.user));
const allSubmissions = handle("listing the submissions of a SQLStudio question", (req) => studio.allSubmissions(req.params.id, req.user, req.query));
const submission = handle("reading one submission of a SQLStudio question", (req) => studio.getSubmission(req.params.id, req.user, req.params.submissionId));
const editorial = handle("reading the editorial of a SQLStudio question", (req) => studio.getEditorial(req.params.id, req.user));
const solutions = handle("reading the solution of a SQLStudio question", (req) => studio.getSolutions(req.params.id, req.user));
const preview = handle("generating the outputs of a SQLStudio question", async (req) => {
  const generated = await studio.previewProblem(req.body);
  return { message: `Generated expected output for ${generated.testcases.length} testcase(s)`, ...generated };
});
const exportQuestion = handle("exporting a SQLStudio question", async (req) => ({ question: await studio.exportProblem(req.params.id) }));
const publish = handle("publishing a SQLStudio question", (req) => studio.publishProblem(req.body), 201);
const remove = handle("removing a SQLStudio question", async (req) => {
  const entry = await studio.removeProblem(req.params.id);
  return { message: `"${entry.title}" was removed from SQLStudio. Cohorts that imported it keep it.` };
});
module.exports = { list, activity, get, context, run, submit, mySubmissions, allSubmissions, submission, editorial, solutions, preview, publish, remove, exportQuestion };
