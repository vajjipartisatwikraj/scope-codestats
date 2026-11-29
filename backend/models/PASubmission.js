const mongoose = require("mongoose");

/**
 * PASubmission: one Submit of a student on a practice arena problem (collection `pasubmissions`).
 * It is the only practice arena data in the database: the problems themselves, with their test
 * cases, live in S3 (services/practiceArena/). A Run is never stored.
 *
 *   user          the student
 *   questionId    the problem's id in the catalogue (its folder name, for example "fair-token-boost")
 *   category      the topic folder it was in
 *   title         its title when it was submitted
 *   language, code
 *   status        accepted | wrong_answer | time_limit | memory_limit | runtime_error | compile_error | error
 *   passed, total how many of the hidden tests the code passed, and how many there are
 *   failedCase    the first hidden test that failed (1 is the first), null when all passed
 *   executionTime milliseconds, as the engine reported them for the whole run
 *   memoryUsed    KB, the same
 *   marks         what the problem is worth, as it was when submitted
 *   score         what this submission earned: all the marks when accepted, otherwise 0. Kept here until
 *                 the practice arena counts toward the platform score; nothing reads it yet.
 *   message       the compile or runtime error, shortened, for the student
 *   byStaff       an admin or a teacher sent it: it does not count in "students who attempted or solved"
 *
 * CASCADE DELETE: User.js deletes a user's PASubmission documents when the user is deleted.
 */
const STATUSES = ["accepted", "wrong_answer", "time_limit", "memory_limit", "runtime_error", "compile_error", "error"];

const paSubmissionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    questionId: { type: String, required: true, trim: true },
    category: { type: String, default: "" },
    title: { type: String, default: "" },
    language: { type: String, required: true },
    code: { type: String, required: true },
    status: { type: String, enum: STATUSES, required: true },
    passed: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    failedCase: { type: Number, default: null },
    executionTime: { type: Number, default: 0 },
    memoryUsed: { type: Number, default: 0 },
    marks: { type: Number, default: 0 },
    score: { type: Number, default: 0 },
    message: { type: String, default: "" },
    byStaff: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "pasubmissions" }
);

// A student's submissions of one problem, newest first; and "has this student solved it"
paSubmissionSchema.index({ user: 1, questionId: 1, createdAt: -1 });
// A student's progress over the whole catalogue
paSubmissionSchema.index({ user: 1, status: 1 });
// How a problem is doing for everybody, and the list of everyone's submissions of it (newest first)
paSubmissionSchema.index({ questionId: 1, status: 1 });
paSubmissionSchema.index({ questionId: 1, createdAt: -1 });

const PASubmission = mongoose.model("PASubmission", paSubmissionSchema);
PASubmission.STATUSES = STATUSES;

module.exports = PASubmission;
