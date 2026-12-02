import { sqlStudioApi } from '../../services/sqlStudioApi';
import SqlStudioUploadDrawer from './SqlStudioUploadDrawer';
/**
 * SQLStudio as a catalogue for the practice arena's screens (PracticeArena/catalogueConfig.js says what each
 * entry means): the same list, filters, calendar and admin table, with SQL questions in them.
 */
export const sqlStudioConfig = {
  api: sqlStudioApi,
  title: 'SQLStudio',
  description: 'Pick any SQL question and solve it whenever you like. Solve one to unlock its hints and editorial.',
  noun: 'question',
  plural: 'questions',
  label: 'Question',
  basePath: '/sql-studio',
  managePath: '/admin/sql-studio',
  manageLabel: 'Manage questions',
  calendarLabel: 'SQL practice calendar',
  explorePath: '/topics/sql-studio',
  topicOrder: ['basic-queries', 'joins', 'aggregation', 'subqueries', 'window-functions'],
  compact: true,
  emptyTitle: 'No questions yet',
  emptyText: 'Questions are added by the admins. Check back soon.',
  management: {
    description: 'The SQL questions students solve whenever they like.',
    uploadLabel: 'Upload questions',
    Drawer: SqlStudioUploadDrawer,
    emptyTitle: 'No questions in SQLStudio',
    emptyText: 'Upload a question and students can start solving it.',
    removeLabel: 'Remove question',
    removeDescription: 'Students can no longer open it. Cohorts that imported it keep it, and the submissions already made stay in the database.',
  },
};
