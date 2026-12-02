import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/csr/ArrowSquareOut';
import { DownloadSimpleIcon } from '@phosphor-icons/react/dist/csr/DownloadSimple';
import { FunnelXIcon } from '@phosphor-icons/react/dist/csr/FunnelX';
import { TargetIcon } from '@phosphor-icons/react/dist/csr/Target';
import { TrashIcon } from '@phosphor-icons/react/dist/csr/Trash';
import { UploadSimpleIcon } from '@phosphor-icons/react/dist/csr/UploadSimple';
import { AdminTop, Badge, Button, ConfirmDialog, EmptyState, IconButton, Notice, Page, Pagination, SearchField, SelectField, SkeletonRows, formatNumber, pluralize } from '../ui';
import { apiErrorMessage } from '../../services/practiceArenaApi';
import { downloadJson } from '../../utils/downloadJson';
import { DIFFICULTIES, EMPTY_FILTERS, describeFilters, difficultyOf, filterProblems, hasFilters, topicOptions } from './practiceArenaModel';
import { practiceArenaConfig } from './catalogueConfig';
import usePracticeArena from './usePracticeArena';
import './practiceArena.css';

/**
 * Practice arena management (route /admin/practice-arena, admins only): the problems students solve
 * whenever they like. The problems and their test cases live in S3, so there is nothing to edit here:
 * an admin uploads a problem folder (Upload problems), opens a problem to see it as a student does, or
 * deletes it (it goes to the bucket's trash); where the catalogue can export (SQLStudio), a download button gives the question's JSON file. Replacing a problem is uploading it again.
 *
 * The fixed admin top (design/screens.md section 16), then the band table of the kit. Students'
 * submissions are not touched by anything here: a problem that is deleted keeps its submissions.
 *
 * `config` says which catalogue it manages (catalogueConfig.js): the practice arena by default, and SQLStudio
 * passes its own, with the drawer that adds its questions.
 */
export default function PracticeArenaManagement({ config = practiceArenaConfig }) {
  const { Drawer, ...admin } = config.management;
  const navigate = useNavigate();
  const { problems, loading, error, reload } = usePracticeArena(config.api);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const topics = useMemo(() => topicOptions(problems), [problems]);
  const visible = useMemo(() => filterProblems(problems, filters), [problems, filters]);
  const filtersOn = hasFilters(filters);
  const rows = visible.slice((page - 1) * pageSize, page * pageSize);

  const setFilter = useCallback((key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  }, []);
  const clearFilters = useCallback(() => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
  }, []);

  // The upload file of a question (SQLStudio): what the admin uploaded, ready to edit and upload again
  const download = async (problem) => {
    try {
      downloadJson(`${problem._id}.json`, await config.api.exportQuestion(problem._id));
    } catch (failure) {
      toast.error(apiErrorMessage(failure, `The ${config.noun} could not be downloaded`));
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      const result = await config.api.remove(removing._id);
      toast.success(result.message || `The ${config.noun} was removed`);
      setRemoving(null);
      reload();
    } catch (failure) {
      toast.error(apiErrorMessage(failure, `The ${config.noun} could not be removed`));
    } finally {
      setBusy(false);
    }
  };

  const showCount = !loading && !error;
  const count = showCount ? (filtersOn ? `${formatNumber(visible.length)} of ${pluralize(problems.length, config.noun)}` : pluralize(problems.length, config.noun)) : undefined;

  let results;
  if (loading) {
    results = <SkeletonRows count={8} height={56} />;
  } else if (error) {
    results = null;
  } else if (problems.length === 0) {
    results = <EmptyState icon={<TargetIcon size={28} weight="regular" />} title={admin.emptyTitle} text={admin.emptyText} />;
  } else if (visible.length === 0) {
    results = (
      <EmptyState
        icon={<FunnelXIcon size={28} weight="regular" />}
        title={`No ${config.plural} match`}
        text={`Nothing fits ${describeFilters(filters, problems).join(', ')}. Try a different search or clear the filters.`}
        action={
          <Button variant="primary" onClick={clearFilters}>
            Clear filters
          </Button>
        }
      />
    );
  } else {
    results = (
      <>
        <div className="ui-table-wrap">
          <table className="ui-table">
            <caption className="ui-sr">{`${config.title} ${config.plural}`}</caption>
            <thead>
              <tr>
                <th scope="col">{config.label}</th>
                <th scope="col">Topic</th>
                <th scope="col">Difficulty</th>
                <th scope="col" className="ui-num">
                  Points
                </th>
                <th scope="col" className="ui-sr">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((problem) => {
                const difficulty = difficultyOf(problem.difficultyLevel);
                return (
                  <tr key={problem._id}>
                    <td>
                      <span className="ui-table__cell-text">
                        <span className="ui-table__title">{problem.title}</span>
                        <span className="pa-admin-id">{problem._id}</span>
                      </span>
                    </td>
                    <td>{problem.category}</td>
                    <td>
                      <Badge tone={difficulty.tone}>{difficulty.label}</Badge>
                    </td>
                    <td className="ui-num">{formatNumber(problem.marks)}</td>
                    <td>
                      <span className="ui-table__actions">
                        <IconButton label={`Open ${problem.title}`} size="sm" tone="plain" onClick={() => navigate(`${config.basePath}/${encodeURIComponent(problem._id)}`)}>
                          <ArrowSquareOutIcon size={20} weight="regular" aria-hidden="true" />
                        </IconButton>
                        {config.api.exportQuestion ? (
                          <IconButton label={`Download ${problem.title} as JSON`} size="sm" tone="plain" onClick={() => download(problem)}>
                            <DownloadSimpleIcon size={20} weight="regular" aria-hidden="true" />
                          </IconButton>
                        ) : null}
                        <IconButton label={`Delete ${problem.title}`} size="sm" tone="danger" onClick={() => setRemoving(problem)}>
                          <TrashIcon size={20} weight="regular" aria-hidden="true" />
                        </IconButton>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={pageSize} total={visible.length} onPage={setPage} onPageSize={(size) => { setPageSize(size); setPage(1); }} />
      </>
    );
  }

  return (
    <Page className={config.compact ? 'pa pa--compact' : 'pa'}>
      <AdminTop
        title={config.title}
        count={count}
        description={admin.description}
        actions={
          <Button variant="primary" startIcon={<UploadSimpleIcon size={18} weight="bold" aria-hidden="true" />} onClick={() => setUploading(true)}>
            {admin.uploadLabel}
          </Button>
        }
        search={<SearchField value={filters.search} onChange={(value) => setFilter('search', value)} placeholder={`Search ${config.plural}`} label={`Search ${config.plural} by title, topic or tag`} />}
        filters={
          <>
            <SelectField variant="pill" aria-label="Difficulty" value={filters.difficulty} onChange={(event) => setFilter('difficulty', event.target.value)} disabled={loading}>
              <option value="">All difficulties</option>
              {DIFFICULTIES.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </SelectField>
            <SelectField variant="pill" aria-label="Topic" value={filters.category} onChange={(event) => setFilter('category', event.target.value)} disabled={loading || topics.length === 0}>
              <option value="">All topics</option>
              {topics.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </SelectField>
          </>
        }
      />

      {error ? (
        <Notice
          tone="danger"
          title={`The ${config.plural} did not load`}
          action={
            <Button variant="ghost" size="sm" onClick={reload}>
              Retry
            </Button>
          }
        >
          {error}
        </Notice>
      ) : null}

      {results}

      <Drawer open={uploading} onClose={() => setUploading(false)} onUploaded={reload} />
      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => !busy && setRemoving(null)}
        title={removing ? `Delete ${removing.title}?` : admin.removeLabel + '?'}
        description={admin.removeDescription}
        confirmLabel={admin.removeLabel}
        danger
        busy={busy}
        onConfirm={remove}
      />
    </Page>
  );
}
