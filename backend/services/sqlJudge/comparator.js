/**
 * Strict comparison of a student's result with the expected one.
 *
 * The question text is the contract: it says which columns to return, how to name them, how to round
 * and how to order. So the comparator does not "help": it does not sort rows, does not ignore the case
 * of column names, and does not accept extra or missing columns.
 *
 * The one thing it normalises is how a number is written, because that comes from the driver and not
 * from the student: MySQL returns DECIMAL as a string ("65000.00") and JSON cannot keep trailing
 * zeros, so 65000.00, "65000.00" and 65000 are the same value. A real rounding difference (65000.33
 * against 65000.333333) still fails, which is what makes "round to 2 decimals" something a question
 * can ask for.
 *
 * Pure functions, no I/O.
 */
const NUMERIC = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;
/** A number as one canonical string, so trailing zeros and +0 or -0 do not matter; null when it is not a number */
function canonicalNumber(value) {
  let text = String(value).trim();
  if (!NUMERIC.test(text)) return null;
  let sign = "";
  if (text[0] === "+" || text[0] === "-") {
    sign = text[0] === "-" ? "-" : "";
    text = text.slice(1);
  }
  let [whole = "", fraction = ""] = text.split(".");
  whole = whole.replace(/^0+(?=\d)/, "") || "0";
  fraction = fraction.replace(/0+$/, "");
  const out = fraction ? `${whole}.${fraction}` : whole;
  return out === "0" ? "0" : `${sign}${out}`;
}
/** A cell from either side as something that can be compared */
function normaliseCell(value) {
  if (value === null || value === undefined) return { kind: "null" };
  if (typeof value === "boolean") return { kind: "number", value: value ? "1" : "0" };
  if (typeof value === "number" || typeof value === "bigint") {
    return { kind: "number", value: canonicalNumber(value.toString()) ?? value.toString() };
  }
  if (typeof value === "string") {
    const number = canonicalNumber(value);
    return number === null ? { kind: "string", value } : { kind: "number", value: number };
  }
  // A binary value arrives as { type, encoding, data }
  if (value && typeof value === "object" && value.type === "binary") return { kind: "string", value: value.data };
  return { kind: "string", value: JSON.stringify(value) };
}
function cellsEqual(expected, actual) {
  const left = normaliseCell(expected);
  const right = normaliseCell(actual);
  if (left.kind === "null" || right.kind === "null") return left.kind === right.kind;
  // A number never equals a string: "10" from a VARCHAR column is not 10
  if (left.kind !== right.kind) return false;
  return left.value === right.value;
}
function display(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") return JSON.stringify(value);
  return value;
}
/**
 * @param expected { columns: string[], rows: any[][] } as stored in expected.json
 * @param actual   one result of the executor: { columns, rows, truncated }
 * @returns {{pass: boolean, mismatch?: object}} `mismatch` explains the first difference
 */
function compare(expected, actual) {
  const expectedColumns = expected?.columns ?? [];
  const expectedRows = expected?.rows ?? [];
  const actualColumns = actual?.columns ?? [];
  const actualRows = actual?.rows ?? [];
  if (actual?.truncated) {
    return {
      pass: false,
      mismatch: { type: "TOO_MANY_ROWS", message: `The result was cut at ${actualRows.length} rows; ${expectedRows.length} were expected` },
    };
  }
  if (actualColumns.length !== expectedColumns.length) {
    return {
      pass: false,
      mismatch: {
        type: "COLUMN_COUNT",
        message: `Expected ${expectedColumns.length} column(s), got ${actualColumns.length}`,
        expectedColumns,
        actualColumns,
      },
    };
  }
  for (let i = 0; i < expectedColumns.length; i += 1) {
    if (String(expectedColumns[i]) !== String(actualColumns[i])) {
      return {
        pass: false,
        mismatch: {
          type: "COLUMN_NAME",
          message: `Column ${i + 1} should be named "${expectedColumns[i]}" but was "${actualColumns[i]}"`,
          position: i + 1,
          expectedColumns,
          actualColumns,
        },
      };
    }
  }
  if (actualRows.length !== expectedRows.length) {
    return {
      pass: false,
      mismatch: {
        type: "ROW_COUNT",
        message: `Expected ${expectedRows.length} row(s), got ${actualRows.length}`,
        expectedRowCount: expectedRows.length,
        actualRowCount: actualRows.length,
      },
    };
  }
  for (let r = 0; r < expectedRows.length; r += 1) {
    const expectedRow = expectedRows[r] ?? [];
    const actualRow = actualRows[r] ?? [];
    for (let c = 0; c < expectedColumns.length; c += 1) {
      if (!cellsEqual(expectedRow[c], actualRow[c])) {
        return {
          pass: false,
          mismatch: {
            type: "CELL_VALUE",
            message: `Row ${r + 1}, column "${expectedColumns[c]}": expected ${JSON.stringify(display(expectedRow[c]))}, got ${JSON.stringify(display(actualRow[c]))}`,
            row: r + 1,
            column: expectedColumns[c],
            expected: display(expectedRow[c]),
            actual: display(actualRow[c]),
          },
        };
      }
    }
  }
  return { pass: true };
}
module.exports = { compare, canonicalNumber, cellsEqual };
