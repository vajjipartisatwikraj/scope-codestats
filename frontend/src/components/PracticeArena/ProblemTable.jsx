import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle';
import { CircleIcon } from '@phosphor-icons/react/dist/csr/Circle';
import { ClockCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ClockCounterClockwise';
import FrequencyLines from './FrequencyLines';
import { difficultyOf } from './practiceArenaModel';

const PROGRESS_MARK = {
  solved: { Icon: CheckCircleIcon, weight: 'fill', label: 'Solved' },
  attempted: { Icon: ClockCounterClockwiseIcon, weight: 'regular', label: 'Attempted' },
  todo: { Icon: CircleIcon, weight: 'regular', label: 'Not started' },
};

/** Where the person stands on a problem: an icon and a word, never colour alone */
function ProgressMark({ status }) {
  const { Icon, weight, label } = PROGRESS_MARK[status || 'todo'];
  return (
    <span className="pa-mark" data-status={status || 'todo'}>
      <Icon size={20} weight={weight} aria-hidden="true" />
      <span className="ui-sr">{label}</span>
    </span>
  );
}

/**
 * The labels of the list's columns. They sit in the fixed top of the page (the `below` slot of AdminTop),
 * so they stay in view while the rows scroll under them; the columns have the same widths as the rows
 * (--pa-col-* in practiceArena.css).
 */
export function ProblemColumns({ label = 'Problem' }) {
  return (
    <div className="pa-columns" aria-hidden="true">
      <span className="pa-columns__status" />
      <span>{label}</span>
      <span className="pa-table__acceptance">Acceptance</span>
      <span className="pa-table__difficulty">Difficulty</span>
      <span className="pa-table__freq">Frequency</span>
    </div>
  );
}

/**
 * The problem list: one line per problem on alternating tones, with no borders. From the left: where
 * you stand (an icon), the number and title, the acceptance rate, the difficulty as a word in its
 * colour, and how often students try it (a row of thin vertical lines, see FrequencyLines). A row opens
 * the problem in a new tab, so the list stays where it is.
 *
 *   problems   the rows to show, each with its `number` (see numbered in practiceArenaModel.js)
 *   max        the most students that attempted any problem, for the frequency lines
 *   basePath   where a row opens: `${basePath}/${id}` (the practice arena by default; SQLStudio passes its own)
 *   caption    the accessible name of the table
 *   label      the name of the first column, "Problem" by default
 */
export default function ProblemTable({ problems, max, basePath = '/practice-arena', caption = 'Practice arena problems', label = 'Problem' }) {
  return (
    <table className="pa-table">
      <caption className="ui-sr">{caption}</caption>
      {/* The labels are fixed above the list (ProblemColumns); these are the same names for assistive technology, in a header with no height */}
      <thead className="pa-table__head">
        <tr>
          <th scope="col" className="pa-table__status">Status</th>
          <th scope="col">{label}</th>
          <th scope="col" className="pa-table__acceptance">Acceptance</th>
          <th scope="col" className="pa-table__difficulty">Difficulty</th>
          <th scope="col" className="pa-table__freq">Frequency</th>
        </tr>
      </thead>
      <tbody>
        {problems.map((problem) => {
          const difficulty = difficultyOf(problem.difficultyLevel);
          const path = `${basePath}/${encodeURIComponent(problem._id)}`;
          return (
            <tr key={problem._id} className="pa-table__row" onClick={() => window.open(path, '_blank', 'noopener')}>
              <td className="pa-table__status">
                <ProgressMark status={problem.status} />
              </td>
              <td className="pa-table__problem">
                <span className="pa-table__number">{problem.number}.</span>
                <Link className="pa-table__title" to={path} target="_blank" rel="noopener" onClick={(event) => event.stopPropagation()}>
                  {problem.title}
                </Link>
              </td>
              <td className="pa-table__acceptance">{problem.acceptanceRate === null || problem.acceptanceRate === undefined ? '–' : `${problem.acceptanceRate.toFixed(1)}%`}</td>
              <td className="pa-table__difficulty">
                <span className="pa-difficulty" data-tone={difficulty.tone}>
                  {difficulty.label}
                </span>
              </td>
              <td className="pa-table__freq">
                <FrequencyLines solved={problem.solved} attempted={problem.attempted} max={max} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
