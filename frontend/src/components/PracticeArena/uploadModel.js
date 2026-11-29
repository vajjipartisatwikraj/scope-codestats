/**
 * Sorting the files of a folder the admin picked into problems, before anything is sent. No React and
 * no network in this file.
 *
 * A problem is a folder with six files (see backend/services/practiceArena/format.js). The admin can
 * pick a topic folder, the whole `problems` folder of the export, or one problem folder; every folder
 * that holds a problem file is one problem. Its id is its folder name and its topic the folder above
 * it. A problem picked on its own has no topic in its path, so the admin types it.
 */
export const REQUIRED_FILES = ['problem.json', 'meta.json', 'visible-input.txt', 'visible-output.txt', 'hidden-input.txt', 'hidden-output.txt'];

const nameOf = (path) => path.split('/').pop();

/**
 * @param {File[]} files  the files of the picked folder (each with a webkitRelativePath)
 * @returns {Array<{ key: string, id: string, topic: string, files: File[], missing: string[], folder: string }>}
 *   `topic` is '' when the path has none; `missing` lists the required files that are not there
 */
export function groupProblems(files) {
  const groups = new Map();
  for (const file of files) {
    const path = file.webkitRelativePath || '';
    if (!path.includes('/') || !REQUIRED_FILES.includes(nameOf(path))) continue;
    const folders = path.split('/').slice(0, -1);
    const key = folders.join('/');
    if (!groups.has(key)) {
      const id = folders[folders.length - 1];
      const above = folders.length >= 2 ? folders[folders.length - 2] : '';
      groups.set(key, { key, id, topic: above === 'problems' ? '' : above, folder: key, found: new Map() });
    }
    groups.get(key).found.set(nameOf(path), file);
  }
  return [...groups.values()]
    .map(({ found, ...group }) => ({
      ...group,
      files: REQUIRED_FILES.filter((name) => found.has(name)).map((name) => found.get(name)),
      missing: REQUIRED_FILES.filter((name) => !found.has(name)),
    }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

/** The topic a problem is sent with: its own, else the one typed for the problems that have none */
export const topicFor = (problem, typed) => problem.topic || typed.trim();

/** Why this problem cannot be sent yet, or '' */
export function blockerOf(problem, typed) {
  if (problem.missing.length > 0) return `Missing ${problem.missing.join(', ')}`;
  if (!topicFor(problem, typed)) return 'Needs a topic';
  return '';
}
