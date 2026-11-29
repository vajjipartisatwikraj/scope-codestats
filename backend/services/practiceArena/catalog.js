/**
 * The catalogue of practice arena problems in S3: the list (index.json), one problem with its files,
 * and adding and removing problems. Nothing is kept in the database.
 *
 *   listEntries()            every problem of the catalogue, as the index describes it
 *   findEntry(id)            one entry, or a 404
 *   loadProblem(entry)       { problem, meta, visibleInput, visibleOutput }: what a student may be shown
 *                            and what a Run needs
 *   loadHidden(entry)        { input, output }: the hidden tests, for the engine only. They are never
 *                            sent to a browser.
 *   saveProblem(upload)      validate and write a problem, then add it to the index
 *   removeProblem(id)        move a problem to the bucket's trash and take it off the index
 *
 * Reading from S3 on every Run would be slow and costly, so the index is kept for a minute and a
 * problem for ten, and the (large) hidden files in a small least-recently-used cache. They are all
 * dropped when a problem is saved or removed.
 */
const { getConfig } = require("../../config/practiceArena");
const { ServiceError } = require("../../utils/ServiceError");
const { FILES, validateProblem } = require("./format");
const store = require("./store");

const INDEX_TTL_MS = 60 * 1000;
const PROBLEM_TTL_MS = 10 * 60 * 1000;
const HIDDEN_CACHE_BYTES = 96 * 1024 * 1024;

let indexCache = null; // { at, entries }
const problemCache = new Map(); // path -> { at, promise }
const hiddenCache = new Map(); // path -> promise of { input, output, bytes }, oldest first
let hiddenBytes = 0;

/** The index as the app reads it: one shape whatever the file said */
function normalizeEntry(raw) {
  const path = String(raw.path || "");
  return {
    id: raw.id,
    title: raw.title,
    difficulty: raw.difficulty || "medium",
    questionBank: raw.questionBank || "",
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    category: raw.category || "",
    categoryId: raw.categoryId || path.split("/")[0] || "",
    path,
    sourceId: raw.sourceId ?? null,
    marks: Number.isFinite(raw.marks) ? raw.marks : 0,
  };
}

const problemPrefix = (entry) => `${getConfig().problemsRoot}${entry.path}/`;

function dropCaches(entry) {
  indexCache = null;
  if (!entry) return;
  problemCache.delete(entry.path);
  const hidden = hiddenCache.get(entry.path);
  if (hidden) {
    hiddenCache.delete(entry.path);
    hidden.then((value) => (hiddenBytes -= value.bytes)).catch(() => {});
  }
}

async function listEntries() {
  if (indexCache && Date.now() - indexCache.at < INDEX_TTL_MS) return indexCache.entries;
  const raw = await store.tryGetJson(getConfig().indexKey);
  const entries = (Array.isArray(raw) ? raw : []).filter((item) => item && item.id && item.path).map(normalizeEntry);
  indexCache = { at: Date.now(), entries };
  return entries;
}

async function findEntry(id) {
  const entry = (await listEntries()).find((item) => item.id === id);
  if (!entry) throw new ServiceError(404, "That problem is not in the practice arena.", { code: "NOT_FOUND" });
  return entry;
}

/** The statement, the limits and the visible tests of a problem */
function loadProblem(entry) {
  const cached = problemCache.get(entry.path);
  if (cached && Date.now() - cached.at < PROBLEM_TTL_MS) return cached.promise;
  const prefix = problemPrefix(entry);
  const promise = Promise.all([
    store.getJson(`${prefix}problem.json`),
    store.getJson(`${prefix}meta.json`),
    store.getText(`${prefix}visible-input.txt`),
    store.getText(`${prefix}visible-output.txt`),
  ]).then(([problem, meta, visibleInput, visibleOutput]) => ({ problem, meta, visibleInput, visibleOutput }));
  problemCache.set(entry.path, { at: Date.now(), promise });
  // A failed read must not be remembered
  promise.catch(() => problemCache.delete(entry.path));
  return promise;
}

/** The hidden tests of a problem, from the cache when they are in it */
function loadHidden(entry) {
  const cached = hiddenCache.get(entry.path);
  if (cached) {
    // Touch it: it is now the most recently used
    hiddenCache.delete(entry.path);
    hiddenCache.set(entry.path, cached);
    return cached;
  }
  const prefix = problemPrefix(entry);
  const promise = Promise.all([store.getText(`${prefix}hidden-input.txt`), store.getText(`${prefix}hidden-output.txt`)]).then(([input, output]) => ({
    input,
    output,
    bytes: input.length + output.length,
  }));
  hiddenCache.set(entry.path, promise);
  promise
    .then((value) => {
      hiddenBytes += value.bytes;
      // Leave room: drop the least recently used problems (never the one just read)
      for (const [path, other] of hiddenCache) {
        if (hiddenBytes <= HIDDEN_CACHE_BYTES || path === entry.path) continue;
        hiddenCache.delete(path);
        other.then((gone) => (hiddenBytes -= gone.bytes)).catch(() => {});
      }
    })
    .catch(() => hiddenCache.delete(entry.path));
  return promise;
}

// ---- Writing --------------------------------------------------------------------------------------------

// One writer of index.json at a time in this process, so two uploads cannot overwrite each other
let indexQueue = Promise.resolve();
function withIndexLock(work) {
  const result = indexQueue.then(work, work);
  indexQueue = result.catch(() => {});
  return result;
}

/**
 * @param {{category: string, id: string, categoryName?: string, files: Record<string,string>, overwrite?: boolean}} upload
 * @returns the entry now in the index
 */
function saveProblem({ category, id, categoryName, files, overwrite = false }) {
  const { entry } = validateProblem({ category, id, categoryName, files });
  return withIndexLock(async () => {
    const raw = await store.tryGetJson(getConfig().indexKey);
    const index = (Array.isArray(raw) ? raw : []).filter((item) => item && item.id);
    const existing = index.find((item) => item.id === entry.id);
    if (existing && existing.path !== entry.path) {
      throw new ServiceError(409, `A problem called "${entry.id}" already exists under another topic (${existing.path}).`, { code: "ID_TAKEN" });
    }
    if (existing && !overwrite) {
      throw new ServiceError(409, `"${entry.id}" is already in the practice arena. Upload it again with "Replace" to overwrite it.`, { code: "ALREADY_EXISTS" });
    }
    // A topic keeps one display name
    const sameTopic = index.find((item) => item.path && item.path.split("/")[0] === category && item.category);
    if (sameTopic && !categoryName) entry.category = sameTopic.category;

    const prefix = `${getConfig().problemsRoot}${entry.path}/`;
    for (const name of FILES) {
      await store.putObject(`${prefix}${name}`, files[name], name.endsWith(".json") ? "application/json; charset=utf-8" : "text/plain; charset=utf-8");
    }
    const next = existing ? index.map((item) => (item.id === entry.id ? entry : item)) : [...index, entry];
    await store.putJson(getConfig().indexKey, next);
    dropCaches(entry);
    return { entry: normalizeEntry(entry), replaced: Boolean(existing) };
  });
}

/** Moves the problem's files to the trash and takes it off the index. Resolves with the entry removed. */
function removeProblem(id) {
  return withIndexLock(async () => {
    const raw = await store.tryGetJson(getConfig().indexKey);
    const index = (Array.isArray(raw) ? raw : []).filter((item) => item && item.id);
    const existing = index.find((item) => item.id === id);
    if (!existing) throw new ServiceError(404, "That problem is not in the practice arena.", { code: "NOT_FOUND" });
    const entry = normalizeEntry(existing);
    await store.moveToTrash(problemPrefix(entry));
    await store.putJson(getConfig().indexKey, index.filter((item) => item.id !== id));
    dropCaches(entry);
    return entry;
  });
}

module.exports = { listEntries, findEntry, loadProblem, loadHidden, saveProblem, removeProblem };
