/**
 * The learning path of a catalogue (TopicPath.jsx): its topics from beginner to advanced, with the
 * student's progress in each. Computed from the list the catalogue screen already loads, so there is no
 * extra request.
 *
 *   topicPath(problems, { order, phases })   -> { topics, levels, solved, total, completed, next }
 *     problems  the catalogue's problems ({ categoryId, category, difficultyLevel, status })
 *     order     optional array of topic ids that fixes the order (SQLStudio's `topicOrder`); topics it does not
 *               name follow, easiest first. Without it, topics are ordered by the average difficulty of their problems.
 *     phases    optional [{ name, topics: [topic id] }] (the practice arena's `topicPhases`): the stages of the path and the
 *               topics in each, in order. It replaces `order`; a topic it does not name goes in a last stage, "More topics".
 *     topics    [{ id, label, total, solved, attempted, easy, medium, hard, state, level, number }]
 *               state is 'completed', 'progress' or 'todo'; level indexes `levels`; number counts from 1
 *     levels    [{ name, short }] what marks the start of each stage: "Beginner" (short the same), or a phase's
 *               name ("Fundamentals") with its short label ("Phase 1")
 *     next      the first topic that is not completed (or null)
 *
 * Without phases the stages are thirds of the ordered topics (Beginner, Intermediate, Advanced), so a
 * catalogue with three topics has one in each.
 */
export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

const RANK = { easy: 0, medium: 1, hard: 2 };

export function topicPath(problems = [], { order = [], phases } = {}) {
  const byId = new Map();
  problems.forEach((problem, position) => {
    if (!problem.categoryId) return;
    let topic = byId.get(problem.categoryId);
    if (!topic) {
      topic = { id: problem.categoryId, label: problem.category || problem.categoryId, total: 0, solved: 0, attempted: 0, easy: 0, medium: 0, hard: 0, rank: 0, first: position };
      byId.set(problem.categoryId, topic);
    }
    topic.total += 1;
    if (problem.status === 'solved') topic.solved += 1;
    else if (problem.status === 'attempted') topic.attempted += 1;
    if (problem.difficultyLevel in RANK) {
      topic[problem.difficultyLevel] += 1;
      topic.rank += RANK[problem.difficultyLevel];
    }
  });

  const fixedOrder = phases ? phases.flatMap((phase) => phase.topics) : order;
  const position = (topic) => {
    const fixed = fixedOrder.indexOf(topic.id);
    return fixed === -1 ? fixedOrder.length : fixed;
  };
  const average = (topic) => topic.rank / topic.total;
  const sorted = [...byId.values()].sort((a, b) => position(a) - position(b) || average(a) - average(b) || a.first - b.first);

  const count = sorted.length;
  let levels = LEVELS.map((name) => ({ name, short: name }));
  let levelOf = (topic, index) => Math.min(LEVELS.length - 1, Math.floor((index * LEVELS.length) / count));
  if (phases) {
    levels = phases.map((phase, number) => ({ name: phase.name, short: `Phase ${number + 1}` }));
    if (sorted.some((topic) => position(topic) === fixedOrder.length)) levels.push({ name: 'More topics', short: `Phase ${levels.length + 1}` });
    levelOf = (topic) => {
      const found = phases.findIndex((phase) => phase.topics.includes(topic.id));
      return found === -1 ? levels.length - 1 : found;
    };
  }
  const topics = sorted.map(({ rank, first, ...topic }, index) => ({
    ...topic,
    number: index + 1,
    level: levelOf(topic, index),
    state: topic.solved === topic.total ? 'completed' : topic.solved + topic.attempted > 0 ? 'progress' : 'todo',
  }));

  return {
    topics,
    levels,
    solved: topics.reduce((sum, topic) => sum + topic.solved, 0),
    total: topics.reduce((sum, topic) => sum + topic.total, 0),
    completed: topics.filter((topic) => topic.state === 'completed').length,
    next: topics.find((topic) => topic.state !== 'completed') || null,
  };
}
