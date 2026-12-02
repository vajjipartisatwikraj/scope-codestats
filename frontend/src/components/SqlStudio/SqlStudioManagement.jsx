import React from 'react';
import PracticeArenaManagement from '../PracticeArena/PracticeArenaManagement';
import { sqlStudioConfig } from './sqlStudioConfig';
/**
 * SQLStudio management (route /admin/sql-studio, admins only): the SQL questions students solve whenever
 * they like. An admin uploads questions (the JSON of a question, with "Generate outputs" to read the
 * expected rows before publishing), opens one to see it as a student does, or removes it from the
 * catalogue. It is the practice arena's management screen; see PracticeArena/PracticeArenaManagement.jsx.
 */
export default function SqlStudioManagement() {
  return <PracticeArenaManagement config={sqlStudioConfig} />;
}
