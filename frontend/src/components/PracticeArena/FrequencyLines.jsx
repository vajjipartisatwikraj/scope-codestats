import React from 'react';
import { formatNumber } from '../ui';
import { FREQUENCY_LINES, frequencyLevels } from './practiceArenaModel';

/**
 * How often a problem is tried, as a row of thin vertical lines (the way a coding site shows how
 * frequent a question is). The more lines are lit, the more students attempted it, measured against
 * the most attempted problem of the catalogue; the first lines, in the accent, are the share that
 * solved it. The exact numbers are in the hover text and in the label read aloud.
 *
 *   solved, attempted   how many students solved it and attempted it
 *   max                 the most students that attempted any problem
 */
export default function FrequencyLines({ solved, attempted, max }) {
  const levels = frequencyLevels(attempted, solved, max);
  const words = attempted > 0 ? `${formatNumber(solved)} of ${formatNumber(attempted)} ${attempted === 1 ? 'student' : 'students'} solved it` : 'No student has attempted it yet';
  return (
    <span className="pa-lines" role="img" aria-label={words} title={words}>
      {Array.from({ length: FREQUENCY_LINES }, (_, index) => (
        <span key={index} className="pa-lines__line" data-state={index < levels.solved ? 'solved' : index < levels.attempted ? 'attempted' : 'empty'} aria-hidden="true" />
      ))}
    </span>
  );
}
