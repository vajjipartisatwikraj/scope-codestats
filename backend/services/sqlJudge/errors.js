/**
 * The error of the SQL judge. `status` is the HTTP answer the controllers send and `code` says what
 * went wrong; both are meant for the person using the screen, so nothing internal goes in the message.
 */
class SqlJudgeError extends Error {
  constructor(message, { status = 502, code = "SQLJUDGE_ERROR", details = null } = {}) {
    super(message);
    this.name = "SqlJudgeError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
module.exports = { SqlJudgeError };
