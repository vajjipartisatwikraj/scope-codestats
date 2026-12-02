/**
 * Which paths are a problem screen: a cohort question (/cohorts/:cohortId/modules/:moduleId/questions/:questionId)
 * a practice arena problem (/practice-arena/:problemId) or a SQLStudio question (/sql-studio/:problemId). A problem screen has its own rail and top
 * strip, so the app's navbar, sidebar and footer are left out for it.
 */
const COHORT_QUESTION = /^\/cohorts\/[^/]+\/modules\/[^/]+\/questions\/[^/]+$/;
const PRACTICE_PROBLEM = /^\/(practice-arena|sql-studio)\/[^/]+$/;

export const isProblemPath = (pathname) => COHORT_QUESTION.test(pathname) || PRACTICE_PROBLEM.test(pathname);
