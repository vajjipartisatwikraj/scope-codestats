/**
 * Practice arena: a catalogue of programming problems students solve whenever they like. The problems
 * and their test cases are in S3 (backend/services/practiceArena); the database only keeps
 * submissions.
 *
 *   PracticeArena            the list of problems with the student's progress (/practice-arena)
 *   PracticeProblemPage      one problem, on the cohorts' problem screen (/practice-arena/:problemId)
 *   PracticeArenaManagement  the admin's list, upload and delete (/admin/practice-arena)
 */
export { default as PracticeArena } from './PracticeArena';
export { default as PracticeProblemPage } from './PracticeProblemPage';
export { default as PracticeArenaManagement } from './PracticeArenaManagement';
