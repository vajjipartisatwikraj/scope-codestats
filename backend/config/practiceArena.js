/**
 * Settings of the practice arena: a catalogue of programming problems kept in the S3 bucket of the
 * bank library, under its own folder. Nothing of a problem (statement, test cases, hidden tests) is
 * stored in the database; only the students' submissions are (models/PASubmission.js).
 *
 * The bucket, the region and the credentials are the bank library's (BANK_LIBRARY_S3_*, see
 * config/bankLibrary.js). These are the practice arena's own, all optional:
 *
 *   PRACTICE_ARENA_S3_PREFIX        the folder inside the bucket (default "practice-arena"; it goes after
 *                                   BANK_LIBRARY_S3_PREFIX when that is set)
 *   PRACTICE_ARENA_MAX_FILE_MB      the largest file of an uploaded problem (default 25)
 *   PRACTICE_ARENA_MAX_RUN_SECONDS  the most CPU time one run or submit may ask the engine for (default 15,
 *                                   Judge0's own default maximum)
 *   PRACTICE_ARENA_MAX_WALL_SECONDS the most wall time (default 20, Judge0's default maximum)
 *   PRACTICE_ARENA_MAX_MEMORY_KB    the most memory (default 512000, Judge0's default maximum)
 *
 * Layout of the bucket, the one of the export folder (`aws s3 sync s3_export/problems ...`):
 *
 *   <prefix>practice-arena/problems/index.json
 *   <prefix>practice-arena/problems/<category>/<problem>/{problem.json, meta.json,
 *       visible-input.txt, visible-output.txt, hidden-input.txt, hidden-output.txt}
 *
 * Read when asked, so a test can change process.env.
 */
const { getConfig: getBankConfig, isConfigured, normalizePrefix } = require("./bankLibrary");

const int = (value, fallback, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) => {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

function getConfig() {
  const folder = normalizePrefix(process.env.PRACTICE_ARENA_S3_PREFIX || "practice-arena");
  const root = `${getBankConfig().prefix}${folder}`;
  return {
    problemsRoot: `${root}problems/`,
    indexKey: `${root}problems/index.json`,
    maxFileBytes: int(process.env.PRACTICE_ARENA_MAX_FILE_MB, 25, { min: 1, max: 100 }) * 1024 * 1024,
    maxCpuSeconds: int(process.env.PRACTICE_ARENA_MAX_RUN_SECONDS, 15, { min: 1, max: 60 }),
    maxWallSeconds: int(process.env.PRACTICE_ARENA_MAX_WALL_SECONDS, 20, { min: 1, max: 100 }),
    maxMemoryKb: int(process.env.PRACTICE_ARENA_MAX_MEMORY_KB, 512000, { min: 16000 }),
  };
}

module.exports = { getConfig, isConfigured };
