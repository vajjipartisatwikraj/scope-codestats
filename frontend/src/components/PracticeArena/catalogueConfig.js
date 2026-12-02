import { practiceArenaApi } from '../../services/practiceArenaApi';
import UploadDrawer from './UploadDrawer';
/**
 * What tells the catalogue screens (PracticeArena.jsx for students, PracticeArenaManagement.jsx for admins)
 * which catalogue they show. The practice arena's is below; SQLStudio has the same screens with its own
 * (components/SqlStudio/sqlStudioConfig.js).
 *
 *   api                  the client: list() and activity(month); for the admin screen also remove(id), and optionally
 *                        exportQuestion(id) (resolves the upload file of a question: the admin table then has a download button)
 *   title, description   the heading of the student screen and the line under it
 *   noun, plural, label  "problem", "problems" and the name of the list's first column ("Problem")
 *   basePath             a row opens `${basePath}/${id}`
 *   managePath, manageLabel   where an admin goes to manage the catalogue, and the name of the button
 *   calendarLabel        the accessible name of the streak calendar
 *   explorePath          where "Explore by topics" goes: the topic path (TopicPath.jsx). The list narrows to a topic with `?topic=<id>`
 *   topicOrder           optional: topic ids in the order they should be learnt; the others follow, easiest first
 *   topicPhases          optional: [{ name, topics: [topic id] }], the stages of the path with their topics in order (replaces
 *                        topicOrder, and the Beginner/Intermediate/Advanced stages, with "Phase 1" ...); other topics go last
 *   compact              smaller chips, tabs, search and filters and tighter rows (the `pa--compact` rules of practiceArena.css);
 *                        both catalogues use it
 *   emptyTitle, emptyText     what the student screen says when there is nothing yet
 *   management           the admin screen: { description, uploadLabel, Drawer, emptyTitle, emptyText, removeLabel, removeDescription }
 *                        `Drawer` is the component that adds questions ({ open, onClose, onUploaded })
 */
export const practiceArenaConfig = {
  api: practiceArenaApi,
  title: 'Practice arena',
  description: 'Pick any problem and solve it whenever you like. Solve one to unlock its hints and editorial.',
  noun: 'problem',
  plural: 'problems',
  label: 'Problem',
  basePath: '/practice-arena',
  managePath: '/admin/practice-arena',
  manageLabel: 'Manage problems',
  calendarLabel: 'Practice calendar',
  explorePath: '/topics/practice-arena',
  topicPhases: [
    { name: 'Fundamentals', topics: ['introductory-problems', 'mathematics', 'sorting-and-searching', 'bitwise-operations', 'string-algorithms'] },
    { name: 'Core problem-solving', topics: ['sliding-window-problems', 'interactive-problems', 'tree-algorithms', 'graph-algorithms', 'geometry'] },
    { name: 'Advanced algorithms', topics: ['dynamic-programming', 'range-queries', 'counting-problems', 'construction-problems', 'advanced-graph-problems'] },
    { name: 'Expert level', topics: ['additional-problems-i', 'additional-problems-ii', 'advanced-techniques'] },
  ],
  compact: true,
  emptyTitle: 'No problems yet',
  emptyText: 'Problems are added by the admins. Check back soon.',
  management: {
    description: 'The problems students solve whenever they like.',
    uploadLabel: 'Upload problems',
    Drawer: UploadDrawer,
    emptyTitle: 'No problems in the practice arena',
    emptyText: 'Upload a folder of problems and students can start solving them.',
    removeLabel: 'Delete problem',
    removeDescription: 'Students can no longer open it. Its files move to the storage trash, and the submissions already made stay in the database.',
  },
};
