#!/usr/bin/env node
/**
 * Publishes the five sample questions of SQLStudio (scripts/data/sqlStudioSamples.js).
 *
 *   npm run sql:seed-studio
 *
 * It does what an admin does in "Upload question": the expected rows are generated from each solution by
 * the Lambda function (one call per question), and then the files go to the bucket and the question joins
 * the catalogue. A question that is already in SQLStudio is left as it is, so the script can be run again.
 *
 * Needs backend/.env: the bucket (BANK_LIBRARY_S3_*) and the function (SQL_EXECUTOR_FUNCTION).
 */
require("dotenv").config({ path: require("node:path").resolve(__dirname, "..", ".env") });
process.env.LOG_LEVEL = process.env.LOG_LEVEL || "warn";
const samples = require("./data/sqlStudioSamples");
const studio = require("../services/sqlStudio/sqlStudioService");
const catalog = require("../services/sqlStudio/catalog");
const { isExecutorConfigured } = require("../config/sqlJudge");
(async () => {
  if (!isExecutorConfigured()) {
    console.error("SQL_EXECUTOR_FUNCTION is not set in backend/.env, so the expected rows cannot be generated.");
    process.exit(1);
  }
  const present = new Set((await catalog.listEntries()).map((entry) => entry.id));
  let added = 0;
  for (const sample of samples) {
    if (present.has(sample.judgeQuestionId)) {
      console.log(`  [SKIP] ${sample.judgeQuestionId} is already in SQLStudio`);
      continue;
    }
    try {
      const { entry, outputColumns } = await studio.publishProblem(sample);
      added += 1;
      console.log(`  [OK]   ${entry.id} v${entry.version} (${sample.topic}, ${sample.difficultyLevel}) columns: ${outputColumns.join(", ")}`);
    } catch (error) {
      console.error(`  [FAIL] ${sample.judgeQuestionId}: ${error.message}`);
      process.exitCode = 1;
    }
  }
  console.log(`\n${added} question(s) added, ${samples.length - added} left as they were.`);
})();
