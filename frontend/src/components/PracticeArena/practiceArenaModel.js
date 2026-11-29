/**
 * What the practice arena screens work out from the catalogue of GET /api/practice-arena/problems:
 * the filters, the sort, the figures of a student's progress and the options of the dropdowns. No
 * React and no network in this file.
 *
 *   problem   { _id, title, difficultyLevel, category, categoryId, tags, marks, status, attempted, solved, acceptanceRate }
 *             status is the signed-in person's: 'solved', 'attempted' or null. attempted and solved are how
 *             many students attempted and solved it; acceptanceRate is the percentage of its submissions
 *             that were accepted (null when it has none).
 */
export const DIFFICULTIES = [
  { value: 'easy', label: 'Easy', tone: 'success' },
  { value: 'medium', label: 'Medium', tone: 'warning' },
  { value: 'hard', label: 'Hard', tone: 'danger' },
];

export const difficultyOf = (value) => DIFFICULTIES.find((entry) => entry.value === value) || { value, label: value || 'Unknown', tone: 'neutral' };

export const STATUS_FILTERS = [
  { value: 'solved', label: 'Solved' },
  { value: 'attempted', label: 'Attempted' },
  { value: 'todo', label: 'Not started' },
];

export const SORTS = [
  { value: 'default', label: 'Default order' },
  { value: 'easiest', label: 'Easiest first' },
  { value: 'hardest', label: 'Hardest first' },
  { value: 'most-solved', label: 'Most solved' },
  { value: 'least-solved', label: 'Least solved' },
  { value: 'title', label: 'Title A to Z' },
];

export const EMPTY_FILTERS = { search: '', difficulty: '', status: '', category: '', tag: '' };

export const hasFilters = (filters) => Object.values(filters).some(Boolean);

const statusOf = (problem) => problem.status || 'todo';
const rankOf = (problem) => DIFFICULTIES.findIndex((entry) => entry.value === problem.difficultyLevel);

/** The problems with their place in the whole catalogue, so a filtered list keeps its numbers */
export const numbered = (problems) => problems.map((problem, index) => ({ ...problem, number: index + 1 }));

/** The problems that pass every filter that is set; the order of the catalogue is kept */
export function filterProblems(problems, filters) {
  const words = filters.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return problems.filter((problem) => {
    if (filters.difficulty && problem.difficultyLevel !== filters.difficulty) return false;
    if (filters.status && statusOf(problem) !== filters.status) return false;
    if (filters.category && problem.categoryId !== filters.category) return false;
    if (filters.tag && !problem.tags.includes(filters.tag)) return false;
    if (words.length > 0) {
      const text = `${problem.title} ${problem.category} ${problem.tags.join(' ')}`.toLowerCase();
      if (!words.every((word) => text.includes(word))) return false;
    }
    return true;
  });
}

/** A sorted copy; the catalogue's own order is the tie-break, so the sort is steady */
export function sortProblems(problems, sort) {
  if (sort === 'default') return problems;
  const compare = {
    easiest: (a, b) => rankOf(a) - rankOf(b),
    hardest: (a, b) => rankOf(b) - rankOf(a),
    'most-solved': (a, b) => b.solved - a.solved,
    'least-solved': (a, b) => a.solved - b.solved,
    title: (a, b) => a.title.localeCompare(b.title),
  }[sort];
  return compare ? [...problems].sort((a, b) => compare(a, b) || a.number - b.number) : problems;
}

/** How many problems the person has solved, out of how many there are: { total, solved } */
export const summarize = (problems) => ({ total: problems.length, solved: problems.filter((problem) => problem.status === 'solved').length });

/** The number of lines of a frequency indicator */
export const FREQUENCY_LINES = 10;

/**
 * How many of the lines are lit for a problem: { attempted, solved } line counts. The longest
 * indicator is the problem the most students attempted; any problem somebody attempted lights at
 * least one line, and a problem somebody solved lights at least one line of the solved colour.
 */
export function frequencyLevels(attempted, solved, max) {
  if (!(attempted > 0) || !(max > 0)) return { attempted: 0, solved: 0 };
  const lit = Math.min(FREQUENCY_LINES, Math.max(1, Math.round((attempted / max) * FREQUENCY_LINES)));
  const done = solved > 0 ? Math.min(lit, Math.max(1, Math.round((solved / max) * FREQUENCY_LINES))) : 0;
  return { attempted: lit, solved: done };
}

/** The topics of the catalogue as [{ value, label, count }], by name */
export function topicOptions(problems) {
  const seen = new Map();
  problems.forEach((problem) => {
    if (!problem.categoryId) return;
    const known = seen.get(problem.categoryId);
    seen.set(problem.categoryId, { label: problem.category || problem.categoryId, count: (known?.count || 0) + 1 });
  });
  return [...seen].map(([value, { label, count }]) => ({ value, label, count })).sort((a, b) => a.label.localeCompare(b.label));
}

/** The tags of the catalogue with how many problems carry each, the most common first */
export function tagCounts(problems) {
  const counts = new Map();
  problems.forEach((problem) => problem.tags.forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1)));
  return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/** The most students that attempted any problem: the length every frequency bar is measured against */
export const mostAttempted = (problems) => problems.reduce((most, problem) => Math.max(most, problem.attempted || 0), 0);

/** "search "graph", Easy and the tag dp" for the sentence of an empty result */
export function describeFilters(filters, problems) {
  const parts = [];
  if (filters.search.trim()) parts.push(`"${filters.search.trim()}"`);
  if (filters.difficulty) parts.push(difficultyOf(filters.difficulty).label);
  if (filters.status) parts.push(STATUS_FILTERS.find((entry) => entry.value === filters.status)?.label || filters.status);
  if (filters.category) parts.push(topicOptions(problems).find((entry) => entry.value === filters.category)?.label || filters.category);
  if (filters.tag) parts.push(`the tag ${filters.tag}`);
  return parts;
}
