/**
 * The catalogue of SQLStudio: which of the SQL questions in S3 are part of it. It is one file,
 * sql-questions/studio/index.json, so the list loads in one read. The questions themselves (schema,
 * seeds, expected rows) are the SQL judge's files (services/sqlJudge/questionStore.js); this file only
 * says which of them students browse, in which topic, and which version is current.
 *
 *   listEntries()            every question of the catalogue, as the index describes it
 *   findEntry(id)            one entry, or a 404
 *   saveEntry(entry)         add a question, or replace its entry when it has a new version
 *   removeEntry(id)          take a question off the catalogue (its files stay: cohorts may use them)
 *
 * The index is kept for half a minute, and dropped whenever it is written.
 */
const { getConfig } = require("../../config/sqlJudge");
const { ServiceError } = require("../../utils/ServiceError");
const { SqlJudgeError } = require("../sqlJudge/errors");
const store = require("../sqlJudge/store");
const INDEX_TTL_MS = 30 * 1000;
let cached = null; // { at, entries }
/** The index as the app reads it: one shape whatever the file said */
function normalizeEntry(raw) {
  return {
    id: raw.id,
    version: Number(raw.version) || 1,
    title: raw.title,
    difficulty: raw.difficulty || "medium",
    topic: raw.topic || "",
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    marks: Number.isFinite(raw.marks) ? raw.marks : 0,
    publishedAt: raw.publishedAt || null,
  };
}
/** The raw list in S3: [] when there is no index yet */
async function readIndex() {
  try {
    const raw = await store.getJson(getConfig().studioIndexKey, { cached: false });
    return (Array.isArray(raw) ? raw : []).filter((item) => item && item.id);
  } catch (error) {
    if (error instanceof SqlJudgeError && error.status === 404) return [];
    throw error;
  }
}
async function listEntries() {
  if (cached && Date.now() - cached.at < INDEX_TTL_MS) return cached.entries;
  const entries = (await readIndex()).map(normalizeEntry);
  cached = { at: Date.now(), entries };
  return entries;
}
async function findEntry(id) {
  const entry = (await listEntries()).find((item) => item.id === id);
  if (!entry) throw new ServiceError(404, "That question is not in SQLStudio.", { code: "NOT_FOUND" });
  return entry;
}
// One writer of the index at a time in this process, so two publishes cannot overwrite each other
let queue = Promise.resolve();
function locked(work) {
  const result = queue.then(work, work);
  queue = result.catch(() => {});
  return result;
}
function saveEntry(entry) {
  return locked(async () => {
    const index = await readIndex();
    const next = index.some((item) => item.id === entry.id) ? index.map((item) => (item.id === entry.id ? entry : item)) : [...index, entry];
    await store.putJson(getConfig().studioIndexKey, next);
    cached = null;
    return normalizeEntry(entry);
  });
}
function removeEntry(id) {
  return locked(async () => {
    const index = await readIndex();
    const existing = index.find((item) => item.id === id);
    if (!existing) throw new ServiceError(404, "That question is not in SQLStudio.", { code: "NOT_FOUND" });
    await store.putJson(getConfig().studioIndexKey, index.filter((item) => item.id !== id));
    cached = null;
    return normalizeEntry(existing);
  });
}
module.exports = { listEntries, findEntry, saveEntry, removeEntry };
