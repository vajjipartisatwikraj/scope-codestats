/**
 * /api/practice-arena
 *
 * A LeetCode-style catalogue of programming problems that students solve whenever they like. The
 * problems and their test cases are in S3; only submissions are in the database. This file only wires
 * URLs to controllers/practiceArenaController and applies the login and admin checks. There is no
 * rate limit and no daily cap on purpose.
 *
 *   GET    /problems                      every problem with the student's progress and how many students attempted and solved it
 *   GET    /activity?month=2026-11        the student's days on the calendar and their streak
 *   GET    /problems/:id                  one problem (visible tests only; hints open once solved)
 *   POST   /problems/:id/run              run on the visible tests (not stored)
 *   POST   /problems/:id/submit           run on the hidden tests (stored)
 *   GET    /problems/:id/submissions      the student's own submissions
 *   GET    /problems/:id/all-submissions  everyone's, one page at a time, without code (?page=&limit=&language=&status=&sort=&dir=)
 *                                         once solved (staff: always)
 *   GET    /problems/:id/submissions/:submissionId   one submission with its code (your own, or anyone's once solved)
 *   GET    /problems/:id/editorial        once solved (staff: always)
 *   GET    /problems/:id/solutions        staff only
 *   POST   /admin/problems                upload a problem (admin)
 *   DELETE /admin/problems/:id            remove a problem (admin)
 */
const express = require("express");
const multer = require("multer");
const auth = require("../middleware/auth");
const adminOnly = require("../middleware/adminOnly");
const controller = require("../controllers/practiceArenaController");
const { getConfig } = require("../config/practiceArena");
const { ServiceError, respondWithError } = require("../utils/ServiceError");
const log = require("../utils/logger").scope("PRACTICE-ARENA");

const router = express.Router();

// The six files of one problem, kept in memory just long enough to check them and write them to S3
const FILES_PER_UPLOAD = 12;
function receiveFiles(req, res, next) {
  const receive = multer({ storage: multer.memoryStorage(), limits: { fileSize: getConfig().maxFileBytes, files: FILES_PER_UPLOAD } }).array("files", FILES_PER_UPLOAD);
  receive(req, res, (error) => {
    if (!error) return next();
    const tooBig = error.code === "LIMIT_FILE_SIZE";
    const message = tooBig ? `A file is larger than ${Math.round(getConfig().maxFileBytes / 1024 / 1024)} MB.` : "The files could not be read.";
    respondWithError(res, new ServiceError(tooBig ? 413 : 400, message, { code: error.code }), log, "receiving the problem files");
  });
}

router.get("/problems", auth, controller.list);
router.get("/activity", auth, controller.activity);
router.get("/problems/:id", auth, controller.get);
router.post("/problems/:id/run", auth, controller.run);
router.post("/problems/:id/submit", auth, controller.submit);
router.get("/problems/:id/submissions", auth, controller.mySubmissions);
router.get("/problems/:id/all-submissions", auth, controller.allSubmissions);
router.get("/problems/:id/submissions/:submissionId", auth, controller.submission);
router.get("/problems/:id/editorial", auth, controller.editorial);
router.get("/problems/:id/solutions", auth, controller.solutions);

router.post("/admin/problems", auth, adminOnly, receiveFiles, controller.upload);
router.delete("/admin/problems/:id", auth, adminOnly, controller.remove);

module.exports = router;
