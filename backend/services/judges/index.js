/**
 * The two execution engines this backend talks to.
 *
 *   codeJudge  Judge0, for programming questions   (services/judges/codeJudge.js)
 *   sqlJudge   SQL judge, for SQL questions        (services/sqlJudge/: questions in S3, SQL run by a Lambda function)
 *
 * Only these two know where the engines are and how to reach them. Controllers and
 * other services call them and never contact an engine themselves.
 */
module.exports = {
  codeJudge: require("./codeJudge"),
  sqlJudge: require("../sqlJudge"),
};
