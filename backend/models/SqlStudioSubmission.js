const mongoose = require("mongoose");
/**
 * SqlStudioSubmission: one Submit of a student on a SQLStudio question (collection `sqlstudiosubmissions`).
 * It is the only SQLStudio data in the database: the questions themselves, with their testcases, are
 * in S3 (services/sqlStudio/). A Run is never stored.
 *
 *   user          the student
 *   questionId    the question's id in SQLStudio (for example "employees-by-department")
 *   version       the version of the question that was graded
 *   topic         the topic it belongs to (a slug, see services/sqlStudio/topics.js)
 *   title         its title when it was submitted
 *   code          the SQL query
 *   status        accepted | wrong_answer | sql_error | time_limit_exceeded | runtime_error
 *   passed, total how many testcases the query passed, and how many there are
 *   failedAt      the id of the first testcase that failed, empty when all passed
 *   executionTime milliseconds, as the judge reported them for the whole grading
 *   marks         what the question is worth, as it was when submitted
 *   score         what this submission earned: all the marks when accepted, otherwise 0
 *   message       the SQL error, shortened, for the student
 *   byStaff       an admin or a teacher sent it: it does not count in "students who attempted or solved"
 *
 * CASCADE DELETE: User.js deletes a user's SqlStudioSubmission documents when the user is deleted.
 */
const STATUSES = ["accepted", "wrong_answer", "sql_error", "time_limit_exceeded", "runtime_error"];
const sqlStudioSubmissionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    questionId: { type: String, required: true, trim: true },
    version: { type: Number, default: 1 },
    topic: { type: String, default: "" },
    title: { type: String, default: "" },
    language: { type: String, default: "sql" },
    code: { type: String, required: true },
    status: { type: String, enum: STATUSES, required: true },
    passed: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    failedAt: { type: String, default: "" },
    executionTime: { type: Number, default: 0 },
    memoryUsed: { type: Number, default: 0 },
    marks: { type: Number, default: 0 },
    score: { type: Number, default: 0 },
    message: { type: String, default: "" },
    byStaff: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "sqlstudiosubmissions" }
);
// A student's submissions of one question, newest first; and "has this student solved it"
sqlStudioSubmissionSchema.index({ user: 1, questionId: 1, createdAt: -1 });
// A student's progress over the whole catalogue
sqlStudioSubmissionSchema.index({ user: 1, status: 1 });
// How a question is doing for everybody, and the list of everyone's submissions of it (newest first)
sqlStudioSubmissionSchema.index({ questionId: 1, status: 1 });
sqlStudioSubmissionSchema.index({ questionId: 1, createdAt: -1 });
const SqlStudioSubmission = mongoose.model("SqlStudioSubmission", sqlStudioSubmissionSchema);
SqlStudioSubmission.STATUSES = STATUSES;
module.exports = SqlStudioSubmission;
