import React from 'react';
import ProblemWorkspace from '../cohorts/student/problem/ProblemWorkspace';
import { sqlStudioSource } from './sqlStudioSource';
/**
 * The screen of one SQLStudio question (route /sql-studio/:problemId). It is the cohorts' problem screen
 * (statement, editor, sample tables, Run and Submit, submissions) given SQLStudio's questions;
 * sqlStudioSource.js says where they are and what differs.
 */
export default function SqlStudioProblemPage() {
  return <ProblemWorkspace source={sqlStudioSource} />;
}
