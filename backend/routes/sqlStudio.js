/**
 * /api/sql-studio
 *
 * A catalogue of SQL questions that students solve whenever they like. The questions and their
 * testcases are in S3 (the SQL judge's files); only submissions are in the database. This file only
 * wires URLs to controllers/sqlStudioController and applies the login and admin checks. Run and Submit
 * count against the daily limits of the SQL judge (services/sqlJudge/usageLimits.js).
 *
 *   GET    /problems                      every question with the student's progress and how many students attempted and solved it
 *   GET    /activity?month=2026-11        the student's days on the calendar and their streak
 *   GET    /problems/:id                  one question (hints open once solved)
 *   GET    /problems/:id/context          the schema, the starting query and the sample testcases
 *   POST   /problems/:id/run              run on the visible testcases (not stored)      { sql }
 *   POST   /problems/:id/submit           run on every testcase (stored)                 { sql }
 *   GET    /problems/:id/submissions      the student's own submissions
 *   GET    /problems/:id/all-submissions  everyone's, one page at a time, without code (?page=&limit=&status=&sort=&dir=)
 *                                         once solved (staff: always)
 *   GET    /problems/:id/submissions/:submissionId   one submission with its code (your own, or anyone's once solved)
 *   GET    /problems/:id/editorial        once solved (staff: always)
 *   GET    /problems/:id/solutions        staff only
 *   POST   /admin/problems/preview        generate the expected rows of every testcase (admin, writes nothing)
 *   POST   /admin/problems                publish a question (admin)
 *   GET    /admin/problems/:id/export     the question as an upload file: id, topic, text, schema, solution and every testcase seed (admin)
 *   DELETE /admin/problems/:id            take a question off the catalogue (admin)
 */
const express = require("express");
const auth = require("../middleware/auth");
const adminOnly = require("../middleware/adminOnly");
const controller = require("../controllers/sqlStudioController");
const router = express.Router();
router.get("/problems", auth, controller.list);
router.get("/activity", auth, controller.activity);
router.get("/problems/:id", auth, controller.get);
router.get("/problems/:id/context", auth, controller.context);
router.post("/problems/:id/run", auth, controller.run);
router.post("/problems/:id/submit", auth, controller.submit);
router.get("/problems/:id/submissions", auth, controller.mySubmissions);
router.get("/problems/:id/all-submissions", auth, controller.allSubmissions);
router.get("/problems/:id/submissions/:submissionId", auth, controller.submission);
router.get("/problems/:id/editorial", auth, controller.editorial);
router.get("/problems/:id/solutions", auth, controller.solutions);
router.post("/admin/problems/preview", auth, adminOnly, controller.preview);
router.post("/admin/problems", auth, adminOnly, controller.publish);
router.get("/admin/problems/:id/export", auth, adminOnly, controller.exportQuestion);
router.delete("/admin/problems/:id", auth, adminOnly, controller.remove);
module.exports = router;
