/**
 * Uploads an export folder of practice arena problems to the bucket, the way the admin upload does,
 * but for hundreds of problems at once: every problem is checked first with the same rules as the
 * upload, the files are written in parallel, and index.json is written once at the end.
 *
 *   node scripts/importPracticeArena.js <folder> [--overwrite] [--dry-run]
 *
 * <folder> is the export folder (the one that holds problems/) or the problems/ folder itself:
 *   problems/<topic>/<problem>/{problem.json, meta.json, visible-input.txt, visible-output.txt,
 *   hidden-input.txt, hidden-output.txt}. Other files in a problem folder are not uploaded.
 * Topic names come from problems/index.json when the folder has one, else from the folder name.
 *
 * A problem already in the bucket is left alone unless --overwrite is given. If any problem in the
 * folder is invalid nothing is written. Problems in the bucket that are not in the folder are kept.
 * --dry-run checks and prints the plan and writes nothing.
 *
 * Needs backend/.env: BANK_LIBRARY_S3_* (the bucket) and, optionally, PRACTICE_ARENA_S3_PREFIX.
 */
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
process.env.LOG_LEVEL = process.env.LOG_LEVEL || "warn";
const { isConfigured, getConfig } = require("../config/practiceArena");
const { FILES, validateProblem } = require("../services/practiceArena/format");
const store = require("../services/practiceArena/store");
const PARALLEL_UPLOADS = 8;
const args = process.argv.slice(2);
const overwrite = args.includes("--overwrite");
const dryRun = args.includes("--dry-run");
const folderArg = args.find((arg) => !arg.startsWith("--"));
const readText = (file) => fs.readFileSync(file, "utf8");
const subfolders = (dir) => fs.readdirSync(dir, { withFileTypes: true }).filter((item) => item.isDirectory()).map((item) => item.name);
function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}
/** The six files of a problem folder, as text. Hidden tests can be tens of MB, so nothing is kept longer than needed. */
function readFiles(dir) {
  const files = {};
  for (const name of FILES) {
    const file = path.join(dir, name);
    if (fs.existsSync(file)) files[name] = readText(file);
  }
  return files;
}
/** Checks every problem folder, one at a time. Returns { problems: [{ entry, dir }], invalid: [...] } */
function readFolder(root) {
  const indexFile = path.join(root, "index.json");
  const named = fs.existsSync(indexFile) ? JSON.parse(readText(indexFile)) : [];
  const categoryOf = new Map(named.filter((item) => item && item.path && item.category).map((item) => [item.path, item.category]));
  const problems = [];
  const invalid = [];
  for (const category of subfolders(root)) {
    for (const id of subfolders(path.join(root, category))) {
      const dir = path.join(root, category, id);
      if (!fs.existsSync(path.join(dir, "problem.json"))) continue;
      try {
        const { entry } = validateProblem({ category, id, categoryName: categoryOf.get(`${category}/${id}`), files: readFiles(dir) });
        problems.push({ entry, dir });
      } catch (error) {
        invalid.push(`${category}/${id}: ${(error.body?.problems || [error.message]).join(" ")}`);
      }
    }
  }
  return { problems, invalid };
}
/** Runs `work` for every item, `limit` at a time */
async function inParallel(items, limit, work) {
  let next = 0;
  const lanes = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) await work(items[next++]);
  });
  await Promise.all(lanes);
}
async function main() {
  if (!folderArg) fail("Usage: node scripts/importPracticeArena.js <folder> [--overwrite] [--dry-run]");
  if (!isConfigured()) fail("The bucket is not set up. Fill in BANK_LIBRARY_S3_BUCKET (and the region and keys) in backend/.env.");
  const given = path.resolve(folderArg);
  const root = fs.existsSync(path.join(given, "problems")) ? path.join(given, "problems") : given;
  if (!fs.existsSync(root)) fail(`${given} does not exist.`);
  const { problems, invalid } = readFolder(root);
  console.log(`Read ${problems.length + invalid.length} problem folders from ${root}`);
  if (invalid.length > 0) fail(`${invalid.length} problem(s) are invalid, nothing was written:\n  ${invalid.join("\n  ")}`);
  if (problems.length === 0) fail("No problem folders found (each needs a problem.json).");
  const raw = await store.tryGetJson(getConfig().indexKey);
  const index = (Array.isArray(raw) ? raw : []).filter((item) => item && item.id);
  const byId = new Map(index.map((item) => [item.id, item]));
  const toWrite = [];
  const kept = [];
  const clashes = [];
  for (const problem of problems) {
    const existing = byId.get(problem.entry.id);
    if (existing && existing.path !== problem.entry.path) clashes.push(`${problem.entry.id} is already under ${existing.path}, not ${problem.entry.path}`);
    else if (existing && !overwrite) kept.push(problem.entry.id);
    else toWrite.push({ ...problem, replaces: Boolean(existing) });
  }
  if (clashes.length > 0) fail(`Nothing was written. The id is taken by another topic:\n  ${clashes.join("\n  ")}`);
  console.log(`In the bucket now: ${index.length} problem(s) under ${getConfig().indexKey}`);
  console.log(`To add: ${toWrite.filter((item) => !item.replaces).length}, to replace: ${toWrite.filter((item) => item.replaces).length}, left as they are: ${kept.length}`);
  if (dryRun || toWrite.length === 0) return console.log(dryRun ? "Dry run: nothing written." : "Nothing to upload.");
  let done = 0;
  await inParallel(toWrite, PARALLEL_UPLOADS, async ({ entry, dir }) => {
    const files = readFiles(dir);
    const prefix = `${getConfig().problemsRoot}${entry.path}/`;
    for (const name of FILES) {
      await store.putObject(`${prefix}${name}`, files[name], name.endsWith(".json") ? "application/json; charset=utf-8" : "text/plain; charset=utf-8");
    }
    done += 1;
    if (done % 25 === 0 || done === toWrite.length) console.log(`  uploaded ${done}/${toWrite.length}`);
  });
  // The index goes last, so a problem is never listed before its files are there
  const written = new Map(toWrite.map((item) => [item.entry.id, item.entry]));
  const next = [...index.map((item) => written.get(item.id) || item), ...toWrite.filter((item) => !item.replaces).map((item) => item.entry)];
  await store.putJson(getConfig().indexKey, next);
  console.log(`Done. The index now lists ${next.length} problem(s).`);
}
main().catch((error) => fail(`Failed: ${error.message}`));
