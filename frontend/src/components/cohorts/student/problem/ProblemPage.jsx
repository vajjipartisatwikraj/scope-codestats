import React from 'react';
import ProblemWorkspace from './ProblemWorkspace';
import { cohortSource } from './source/cohortSource';

/**
 * The problem screen of a cohort question (route /cohorts/:cohortId/modules/:moduleId/questions/:questionId).
 * The screen itself is ProblemWorkspace, which serves any source of problems; this gives it the
 * cohorts' (see source/cohortSource.js). The practice arena gives it its own
 * (components/PracticeArena/practiceSource.js).
 */
export default function ProblemPage() {
  return <ProblemWorkspace source={cohortSource} />;
}
