/**
 * The format of a practice arena problem, and the checks an uploaded one must pass. No S3, no
 * database, no network: text in, text or a ServiceError out.
 *
 * A problem is a folder of six files (the export layout):
 *
 *   problem.json         statement, hints, editorial, starting code and solutions per language, the
 *                        visible test cases as shown to students
 *   meta.json            { sourceId, timePerTestMs, memoryMb,
 *                          visible: { T, outputLines: [...] }, hidden: { T, outputLines: [...] } }
 *   visible-input.txt    T on the first line, then the T inputs: what a Run feeds the program
 *   visible-output.txt   the expected output of those T tests, one after the other
 *   hidden-input.txt     the same for what a Submit feeds the program (private)
 *   hidden-output.txt
 *
 * `outputLines[i]` is how many lines test i prints, which is how one run's output is cut into one
 * answer per test. Lines are compared trimmed, and blank lines are ignored (the same rule as
 * CodeJudge's combined run).
 */
const { ServiceError } = require("../../utils/ServiceError");

const FILES = ["problem.json", "meta.json", "visible-input.txt", "visible-output.txt", "hidden-input.txt", "hidden-output.txt"];
const LANGUAGES = ["c", "cpp", "java", "python", "javascript"];
const DIFFICULTIES = ["easy", "medium", "hard"];
const SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;

const isSlug = (value) => typeof value === "string" && SLUG.test(value);

/** The lines of a text that count: trimmed, blank ones dropped */
const significantLines = (text) =>
  String(text || "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

/** T, the number on the first line of an input file, or null when it is not a whole number */
function leadingCount(text) {
  const end = text.indexOf("\n");
  const first = (end === -1 ? text : text.slice(0, end)).trim();
  return /^\d+$/.test(first) ? Number(first) : null;
}

/** "introductory-problems" becomes "Introductory Problems" */
const titleOfSlug = (slug) =>
  String(slug)
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

/** `lines` cut into one list per test, by how many lines each test prints */
function splitByCounts(lines, counts) {
  const parts = [];
  let at = 0;
  for (const count of counts) {
    parts.push(lines.slice(at, at + count));
    at += count;
  }
  return parts;
}

function parseJson(name, text, problems) {
  try {
    return JSON.parse(text);
  } catch {
    problems.push(`${name} is not valid JSON.`);
    return null;
  }
}

/** The checks of one group of tests (visible or hidden); pushes what is wrong to `problems` */
function checkTests(label, meta, input, output, problems) {
  const group = meta?.[label];
  if (!group || !Number.isInteger(group.T) || group.T < 1) return;
  const counts = group.outputLines;
  if (!Array.isArray(counts) || counts.length !== group.T || counts.some((count) => !Number.isInteger(count) || count < 0)) {
    problems.push(`meta.json: ${label}.outputLines must list ${group.T} numbers, one per test.`);
    return;
  }
  const given = leadingCount(input);
  if (given !== group.T) problems.push(`${label}-input.txt starts with ${given === null ? "no number" : given} but meta.json says ${label}.T is ${group.T}.`);
  const lines = significantLines(output).length;
  const expected = counts.reduce((sum, count) => sum + count, 0);
  if (lines !== expected) problems.push(`${label}-output.txt has ${lines} lines but ${label}.outputLines adds up to ${expected}.`);
}

/**
 * Checks an uploaded problem and builds its entry for index.json. Throws a 422 ServiceError that
 * lists everything wrong at once.
 *
 * @param {{category: string, id: string, categoryName?: string, files: Record<string, string>}} upload
 *   `files` holds the text of each of the six files by name
 * @returns {{problem: object, meta: object, entry: object}}
 */
function validateProblem({ category, id, categoryName, files }) {
  const problems = [];
  if (!isSlug(id)) problems.push("The problem folder name must be lowercase letters, numbers and hyphens (for example fair-token-boost).");
  if (!isSlug(category)) problems.push("The topic folder name must be lowercase letters, numbers and hyphens (for example sorting-and-searching).");
  const missing = FILES.filter((name) => typeof files[name] !== "string" || files[name].length === 0);
  if (missing.length > 0) problems.push(`Missing or empty: ${missing.join(", ")}.`);
  if (problems.length > 0) throw new ServiceError(422, problems[0], { problems });

  const problem = parseJson("problem.json", files["problem.json"], problems);
  const meta = parseJson("meta.json", files["meta.json"], problems);
  if (!problem || !meta) throw new ServiceError(422, problems[0], { problems });

  if (typeof problem.title !== "string" || !problem.title.trim()) problems.push("problem.json: title is required.");
  if (typeof problem.description !== "string" || !problem.description.trim()) problems.push("problem.json: description is required.");
  if (problem.type && problem.type !== "programming") problems.push('problem.json: type must be "programming".');
  if (!DIFFICULTIES.includes(problem.difficulty)) problems.push(`problem.json: difficulty must be one of ${DIFFICULTIES.join(", ")}.`);
  if (problem.marks !== undefined && (typeof problem.marks !== "number" || problem.marks < 0)) problems.push("problem.json: marks must be a number from 0 up.");
  if (problem.tags !== undefined && !(Array.isArray(problem.tags) && problem.tags.every((tag) => typeof tag === "string"))) problems.push("problem.json: tags must be a list of words.");

  const languages = Array.isArray(problem.languages) ? problem.languages : [];
  if (languages.length === 0) problems.push("problem.json: languages must list at least one language with its starting code.");
  languages.forEach((entry) => {
    if (!LANGUAGES.includes(entry?.name)) problems.push(`problem.json: "${entry?.name}" is not a language the engine runs (${LANGUAGES.join(", ")}).`);
    else if (typeof entry.boilerplateCode !== "string") problems.push(`problem.json: ${entry.name} needs boilerplateCode.`);
  });
  if (problem.defaultLanguage && !languages.some((entry) => entry?.name === problem.defaultLanguage)) problems.push("problem.json: defaultLanguage is not one of the languages.");

  if (!Number.isFinite(meta.timePerTestMs) || meta.timePerTestMs < 1) problems.push("meta.json: timePerTestMs must be a number of milliseconds.");
  if (!Number.isFinite(meta.memoryMb) || meta.memoryMb < 1) problems.push("meta.json: memoryMb must be a number of megabytes.");
  checkTests("visible", meta, files["visible-input.txt"], files["visible-output.txt"], problems);
  checkTests("hidden", meta, files["hidden-input.txt"], files["hidden-output.txt"], problems);
  if (!meta.visible || !meta.hidden) problems.push("meta.json: visible and hidden are both required.");

  // The examples students read must be the visible tests
  const examples = Array.isArray(problem.testCases) ? problem.testCases : [];
  if (examples.length === 0) problems.push("problem.json: testCases must list the visible tests (input, output and an explanation each).");
  if (meta.visible && examples.length > 0 && examples.length !== meta.visible.T) problems.push(`problem.json lists ${examples.length} visible test cases but meta.json says visible.T is ${meta.visible.T}.`);

  if (problems.length > 0) throw new ServiceError(422, problems[0], { problems });

  const entry = {
    id,
    title: problem.title.trim(),
    difficulty: problem.difficulty,
    questionBank: problem.questionBank || "",
    tags: problem.tags || [],
    category: categoryName || titleOfSlug(category),
    categoryId: category,
    path: `${category}/${id}`,
    sourceId: meta.sourceId ?? null,
    marks: problem.marks ?? 0,
  };
  return { problem, meta, entry };
}

module.exports = { FILES, LANGUAGES, isSlug, significantLines, leadingCount, splitByCounts, titleOfSlug, validateProblem };
