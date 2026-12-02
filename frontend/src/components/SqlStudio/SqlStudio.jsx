import React from 'react';
import PracticeArena from '../PracticeArena/PracticeArena';
import { sqlStudioConfig } from './sqlStudioConfig';
/**
 * SQLStudio (route /sql-studio): every SQL question in one list, open to solve whenever you like. It is the
 * practice arena's screen (tags, topics, search, the list with acceptance and frequency, and the streak
 * calendar) with SQLStudio's questions; see PracticeArena/PracticeArena.jsx. A row opens the question
 * (/sql-studio/:problemId) in a new tab.
 */
export default function SqlStudio() {
  return <PracticeArena config={sqlStudioConfig} />;
}
