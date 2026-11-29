import React from 'react';
import ProblemWorkspace from '../cohorts/student/problem/ProblemWorkspace';
import { practiceSource } from './practiceSource';

/**
 * The screen of one practice arena problem (route /practice-arena/:problemId). It is the cohorts'
 * problem screen (statement, editor, test cases, Run and Submit, submissions) given the practice
 * arena's problems; practiceSource.js says where they are and what differs.
 */
export default function PracticeProblemPage() {
  return <ProblemWorkspace source={practiceSource} />;
}
