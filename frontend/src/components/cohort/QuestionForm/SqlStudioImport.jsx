import React, { useEffect, useMemo, useState } from 'react';
import { DatabaseIcon } from '@phosphor-icons/react/dist/csr/Database';
import { Badge, Button, Dialog, EmptyState, Notice, SearchField, SkeletonRows } from '../../ui';
import { apiErrorMessage, sqlStudioApi } from '../../../services/sqlStudioApi';
import { difficultyOf } from '../../PracticeArena/practiceArenaModel';
/**
 * "Import from SQLStudio": adds a question of SQLStudio to the module instead of writing one. It is offered at
 * the top of the SQL setup of a new question. Choosing a question closes the form: the question is added to the
 * module (and to every cohort that shares it) at once.
 *
 * Nothing is published again, and the SQL judge is not called: the cohort's question points at the same files and
 * the same version. A later new version in SQLStudio never changes a question that is already in a cohort.
 *
 *   onImport(problemId)   adds the question; resolves true when it was added (the form is closed by its owner)
 */
export default function SqlStudioImport({ onImport }) {
  const [open, setOpen] = useState(false);
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [importing, setImporting] = useState('');
  useEffect(() => {
    if (!open) return;
    let current = true;
    setLoading(true);
    setError('');
    sqlStudioApi
      .list()
      .then((data) => current && setProblems(data.problems || []))
      .catch((failure) => current && setError(apiErrorMessage(failure, 'The SQLStudio questions could not be loaded')))
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [open]);
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const visible = useMemo(
    () => problems.filter((problem) => words.every((word) => `${problem.title} ${problem.category} ${problem.tags.join(' ')}`.toLowerCase().includes(word))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [problems, search]
  );
  const choose = async (problem) => {
    setImporting(problem._id);
    const added = await onImport(problem._id);
    setImporting('');
    if (added) setOpen(false);
  };
  let body;
  if (loading) body = <SkeletonRows count={6} height={48} />;
  else if (error) body = <Notice tone="danger" title="Could not load" >{error}</Notice>;
  else if (problems.length === 0) body = <EmptyState compact icon={<DatabaseIcon size={28} weight="regular" />} title="SQLStudio has no questions yet" text="An admin adds them in SQLStudio, under Manage questions." />;
  else if (visible.length === 0) body = <EmptyState compact icon={<DatabaseIcon size={28} weight="regular" />} title="No question matches" text="Try a different search." />;
  else {
    body = (
      <div className="ui-table-wrap">
        <table className="ui-table">
          <caption className="ui-sr">SQLStudio questions</caption>
          <thead>
            <tr>
              <th scope="col">Question</th>
              <th scope="col">Topic</th>
              <th scope="col">Difficulty</th>
              <th scope="col" className="ui-sr">
                Import
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((problem) => {
              const difficulty = difficultyOf(problem.difficultyLevel);
              return (
                <tr key={problem._id}>
                  <td>
                    <span className="ui-table__cell-text">
                      <span className="ui-table__title">{problem.title}</span>
                    </span>
                  </td>
                  <td>{problem.category}</td>
                  <td>
                    <Badge tone={difficulty.tone}>{difficulty.label}</Badge>
                  </td>
                  <td>
                    <Button variant="secondary" size="sm" onClick={() => choose(problem)} loading={importing === problem._id} disabled={Boolean(importing)}>
                      Import
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <>
      <Notice
        tone="info"
        title="Use a question from SQLStudio"
        action={
          <Button variant="secondary" size="sm" startIcon={<DatabaseIcon size={18} weight="regular" aria-hidden="true" />} onClick={() => setOpen(true)}>
            Import from SQLStudio
          </Button>
        }
      >
        Add a question that is already in SQLStudio to this module. To write your own, fill in the form below.
      </Notice>
      <Dialog
        open={open}
        onClose={() => !importing && setOpen(false)}
        busy={Boolean(importing)}
        size="xl"
        title="Import from SQLStudio"
        description="The question is added to this module as it is now. A later new version in SQLStudio does not change it."
        actions={
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={Boolean(importing)}>
            Cancel
          </Button>
        }
      >
        <SearchField value={search} onChange={setSearch} placeholder="Search questions" label="Search SQLStudio questions by title, topic or tag" />
        {body}
      </Dialog>
    </>
  );
}
