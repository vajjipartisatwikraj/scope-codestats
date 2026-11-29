/**
 * Running a practice arena problem on the code execution engine (CodeJudge, Judge0) and turning what
 * comes back into an answer.
 *
 * The problem's files are in S3, in the "T on the first line, then T inputs" format, so a whole group
 * of tests is ONE run of the student's program: the input file goes to the engine as it is, and the
 * output is cut into one answer per test with the line counts of meta.json (format.js). A Run feeds
 * the visible tests; a Submit feeds the hidden ones, which only this server ever sees.
 *
 *   execute({ kind, meta, input, expected, examples, language, code })
 *     kind       "visible" (a Run) or "hidden" (a Submit)
 *     examples   the visible tests as shown to students ({input, output}), to put the input on a row
 *   -> { execution, outcome }
 *     execution  what the problem page reads (the shape of the cohort questions' runs: success, error,
 *                results[], summary, execution{status,time,memory}). A row of a hidden test carries
 *                no input, expected output or output: only whether it passed.
 *     outcome    what is stored: { status, passed, total, failedCase, timeMs, memoryKb, message }
 */
const { codeJudge } = require("../judges");
const { getConfig } = require("../../config/practiceArena");
const log = require("../../utils/logger").scope("PRACTICE-ARENA");
const { significantLines, splitByCounts } = require("./format");

/** The most rows a hidden group shows; the summary always has the true counts */
const MAX_HIDDEN_ROWS = 50;
const MAX_MESSAGE = 2000;

const clip = (text) => {
  const value = String(text || "").trim();
  return value.length > MAX_MESSAGE ? `${value.slice(0, MAX_MESSAGE)}\n...` : value;
};

/** What a failed execution says, and the status to store for it */
function describeFailure(result, memoryLimitKb) {
  const { statusId, stderr, compileOutput, message } = result;
  const detail = clip(stderr || message);
  if (statusId === 5) return { status: "time_limit", text: "Time Limit Exceeded" };
  if (statusId === 6) return { status: "compile_error", text: `Compilation Error:\n${clip(compileOutput || stderr || message) || "The code did not compile."}` };
  if (statusId >= 7 && statusId <= 12) {
    // The engine has no status for "out of memory": the program is killed after reaching the limit
    if (result.memory >= memoryLimitKb * 0.95) return { status: "memory_limit", text: "Memory Limit Exceeded" };
    return { status: "runtime_error", text: `Runtime Error (${result.status.replace(/^Runtime Error\s*\(?|\)$/g, "") || "Other"}):\n${detail}`.trim() };
  }
  return { status: "error", text: "The code execution engine failed to run this program. Try again in a moment." };
}

async function execute({ kind, meta, input, expected, examples = [], language, code }) {
  const hidden = kind === "hidden";
  const group = meta[kind];
  const total = group.T;
  const config = getConfig();

  const timeLimit = Math.min(config.maxCpuSeconds, Math.max(1, (meta.timePerTestMs / 1000) * total));
  const wallTimeLimit = Math.min(config.maxWallSeconds, Math.max(timeLimit * 2, timeLimit + 2));
  const memoryLimit = Math.min(config.maxMemoryKb, meta.memoryMb * 1024);

  const rowBase = (index) => ({
    case: index + 1,
    input: hidden ? "" : examples[index]?.input ?? "",
    expected: "",
    got: "",
    hidden,
    time: 0,
    memory: 0,
  });
  const rowCount = hidden ? Math.min(total, MAX_HIDDEN_ROWS) : total;

  const failedRun = (text, status, result) => ({
    execution: {
      success: false,
      error: text,
      mode: hidden ? "submit" : "run",
      execution: { status: result?.status || text, time: result?.time ?? 0, memory: result?.memory ?? 0 },
      results: Array.from({ length: rowCount }, (_, index) => ({ ...rowBase(index), status: "error", error: text })),
      summary: { total, passed: 0, failed: total },
    },
    outcome: { status, passed: 0, total, failedCase: null, timeMs: Math.round((result?.time ?? 0) * 1000), memoryKb: result?.memory ?? 0, message: status === "error" ? "" : clip(text) },
  });

  let result;
  try {
    result = await codeJudge.execute(language, code, input, { timeLimit, wallTimeLimit, memoryLimit });
  } catch (error) {
    log.error("The execution engine failed:", error?.response?.data || error.message);
    return failedRun("The code execution engine is not available right now. Try again in a moment.", "error");
  }

  if (result.statusId !== 3) {
    const failure = describeFailure(result, memoryLimit);
    return failedRun(failure.text, failure.status, result);
  }

  // The run finished: one answer per test, in order
  const counts = group.outputLines;
  const expectedLines = significantLines(expected);
  const actualLines = significantLines(result.stdout);
  const expectedParts = splitByCounts(expectedLines, counts);
  const actualParts = splitByCounts(actualLines, counts);
  // Lines after the last expected one are extra output: they spoil the last test
  const extraOutput = actualLines.length > expectedLines.length;

  const passes = expectedParts.map((part, index) => {
    const same = part.length === actualParts[index].length && part.every((line, at) => line === actualParts[index][at]);
    return same && !(extraOutput && index === total - 1);
  });
  const passed = passes.filter(Boolean).length;
  const firstFailed = passes.indexOf(false);

  const timeMs = Math.round(result.time * 1000);
  const results = [];
  for (let index = 0; index < rowCount; index += 1) {
    const base = rowBase(index);
    const ok = passes[index];
    if (hidden) {
      results.push({ ...base, status: ok ? "passed" : "failed", error: "" });
    } else {
      const want = expectedParts[index].join("\n");
      const got = actualParts[index].join("\n") + (extraOutput && index === total - 1 ? "\n..." : "");
      results.push({ ...base, expected: want, got, status: ok ? "passed" : "failed", error: ok ? "" : `Expected:\n${want}\n\nGot:\n${got}` });
    }
  }

  return {
    execution: {
      success: true,
      mode: hidden ? "submit" : "run",
      execution: { status: result.status, time: String(result.time), memory: result.memory },
      results,
      summary: { total, passed, failed: total - passed },
    },
    outcome: {
      status: passed === total ? "accepted" : "wrong_answer",
      passed,
      total,
      failedCase: firstFailed === -1 ? null : firstFailed + 1,
      timeMs,
      memoryKb: result.memory,
      message: "",
    },
  };
}

module.exports = { execute };
