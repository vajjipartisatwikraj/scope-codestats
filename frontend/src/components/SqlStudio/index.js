/**
 * SQLStudio: a catalogue of SQL questions students solve whenever they like, and the place admins add
 * them. The questions and their testcases are in S3 (backend/services/sqlStudio, built on the SQL judge);
 * the database only keeps submissions. The screens are the practice arena's, with SQLStudio's questions.
 *
 *   SqlStudio             the list of questions with the student's progress and streak (/sql-studio)
 *   SqlStudioProblemPage  one question, on the cohorts' problem screen (/sql-studio/:problemId)
 *   SqlStudioManagement   the admin's list, upload and removal (/admin/sql-studio)
 *
 * Its topic path (/topics/sql-studio) is the practice arena's TopicPath with `sqlStudioConfig`.
 *
 * Cohorts add SQLStudio questions through "Import from SQLStudio" in the question form
 * (components/cohort/QuestionForm/SqlStudioImport.jsx).
 */
export { default as SqlStudio } from './SqlStudio';
export { default as SqlStudioProblemPage } from './SqlStudioProblemPage';
export { default as SqlStudioManagement } from './SqlStudioManagement';
export { sqlStudioConfig } from './sqlStudioConfig';
