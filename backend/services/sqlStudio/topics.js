/**
 * The topics SQLStudio groups its questions by. A question has exactly one topic, and any number of
 * free tags on top of it. The topic is stored as its id, the name is what students read.
 */
const TOPICS = [
  { id: "basic-queries", name: "Basic queries" },
  { id: "joins", name: "Joins" },
  { id: "aggregation", name: "Aggregation" },
  { id: "subqueries", name: "Subqueries" },
  { id: "window-functions", name: "Window functions" },
];
const findTopic = (id) => TOPICS.find((topic) => topic.id === String(id || "").trim()) || null;
module.exports = { TOPICS, findTopic };
