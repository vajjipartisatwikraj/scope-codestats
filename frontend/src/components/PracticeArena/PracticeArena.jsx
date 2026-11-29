import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FunnelXIcon } from '@phosphor-icons/react/dist/csr/FunnelX';
import { SlidersHorizontalIcon } from '@phosphor-icons/react/dist/csr/SlidersHorizontal';
import { TargetIcon } from '@phosphor-icons/react/dist/csr/Target';
import { useAuth } from '../../contexts/AuthContext';
import { AdminTop, Button, EmptyState, Notice, Page, Pagination, SearchField, SelectField, SkeletonRows, formatNumber, pluralize } from '../ui';
import { PillTabs } from '../custom-components';
import ActivityCard from './ActivityCard';
import ProblemTable, { ProblemColumns } from './ProblemTable';
import TagChips from './TagChips';
import { DIFFICULTIES, EMPTY_FILTERS, SORTS, STATUS_FILTERS, describeFilters, filterProblems, hasFilters, mostAttempted, numbered, sortProblems, summarize, tagCounts, topicOptions } from './practiceArenaModel';
import usePracticeArena from './usePracticeArena';
import './practiceArena.css';

/** "search "graph", Easy and the tag dp" */
function joinWords(parts) {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/**
 * The practice arena (route /practice-arena): every problem in one list, open to solve whenever you
 * like. At the left, kept in place at the top while only the list scrolls: the heading, the tags as
 * chips with their counts, the topics as pills, a toolbar (search, sort, difficulty, status and how
 * many you have solved) and the labels of the list's columns; under them the problems, one line each
 * with its acceptance rate, its difficulty and how often students try it. At the right, kept in view
 * from the top of the page, your streak on a calendar. A row opens the problem screen
 * (/practice-arena/:problemId) in a new tab; it is the cohorts' problem screen with the practice arena's
 * problems.
 *
 * Follows design/screens.md section 10. The fixed top is the kit's AdminTop (with its intro and below
 * slots), so the route is in `hasAdminTop` in App.jsx, which makes the shell as tall as the window and
 * leaves out the footer. The list is loaded once (usePracticeArena) and filtered and sorted here;
 * below 1100px the streak moves under the list.
 */
export default function PracticeArena() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { problems, loading, error, reload } = usePracticeArena();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sort, setSort] = useState('default');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const catalogue = useMemo(() => numbered(problems), [problems]);
  const figures = useMemo(() => summarize(catalogue), [catalogue]);
  const topics = useMemo(() => topicOptions(catalogue), [catalogue]);
  const tags = useMemo(() => tagCounts(catalogue), [catalogue]);
  const most = useMemo(() => mostAttempted(catalogue), [catalogue]);
  const visible = useMemo(() => sortProblems(filterProblems(catalogue, filters), sort), [catalogue, filters, sort]);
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

  const showCount = !loading && !error;
  const count = showCount ? (filtersOn ? `${formatNumber(visible.length)} of ${pluralize(problems.length, 'problem')}` : pluralize(problems.length, 'problem')) : undefined;
  const hasList = !loading && !error && visible.length > 0;

  let results;
  if (loading) {
    results = <SkeletonRows count={10} height={44} />;
  } else if (error) {
    results = (
      <Notice
        tone="danger"
        title="The problems did not load"
        action={
          <Button variant="ghost" size="sm" onClick={reload}>
            Retry
          </Button>
        }
      >
        {error}
      </Notice>
    );
  } else if (problems.length === 0) {
    results = <EmptyState icon={<TargetIcon size={28} weight="regular" />} title="No problems yet" text="Problems are added by the admins. Check back soon." />;
  } else if (visible.length === 0) {
    results = (
      <EmptyState
        icon={<FunnelXIcon size={28} weight="regular" />}
        title="No problems match"
        text={`Nothing fits ${joinWords(describeFilters(filters, problems))}. Try a different search or clear the filters.`}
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
        <ProblemTable problems={rows} max={most} />
        <Pagination page={page} pageSize={pageSize} total={visible.length} sizes={[25, 50, 100]} onPage={setPage} onPageSize={(size) => { setPageSize(size); setPage(1); }} />
      </>
    );
  }

  const controls = !error && !loading;
  return (
    <Page className="pa">
      <div className="pa-layout">
        <div className="pa-main">
          <AdminTop
            title="Practice arena"
            count={count}
            description="Pick any problem and solve it whenever you like. Solve one to unlock its hints and editorial."
            actions={
              user?.userType === 'admin' ? (
                <Button variant="secondary" startIcon={<SlidersHorizontalIcon size={18} weight="regular" aria-hidden="true" />} onClick={() => navigate('/admin/practice-arena')}>
                  Manage problems
                </Button>
              ) : null
            }
            intro={
              controls ? (
                <>
                  <TagChips tags={tags} value={filters.tag} onChange={(tag) => setFilter('tag', tag)} />
                  {topics.length > 0 ? (
                    <div className="pa-topics">
                      <PillTabs
                        role="radiogroup"
                        label="Topic"
                        items={[{ key: 'all', label: 'All topics' }, ...topics.map((topic) => ({ key: topic.value, label: topic.label }))]}
                        value={filters.category || 'all'}
                        onChange={(key) => setFilter('category', key === 'all' ? '' : key)}
                      />
                    </div>
                  ) : null}
                </>
              ) : null
            }
            search={controls ? <SearchField value={filters.search} onChange={(value) => setFilter('search', value)} placeholder="Search problems" label="Search problems by title, topic or tag" /> : null}
            filters={
              controls ? (
                <>
                  <SelectField variant="pill" aria-label="Sort by" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
                    {SORTS.map((entry) => (
                      <option key={entry.value} value={entry.value}>
                        {entry.label}
                      </option>
                    ))}
                  </SelectField>
                  <SelectField variant="pill" aria-label="Difficulty" value={filters.difficulty} onChange={(event) => setFilter('difficulty', event.target.value)}>
                    <option value="">All difficulties</option>
                    {DIFFICULTIES.map((entry) => (
                      <option key={entry.value} value={entry.value}>
                        {entry.label}
                      </option>
                    ))}
                  </SelectField>
                  <SelectField variant="pill" aria-label="Status" value={filters.status} onChange={(event) => setFilter('status', event.target.value)}>
                    <option value="">All statuses</option>
                    {STATUS_FILTERS.map((entry) => (
                      <option key={entry.value} value={entry.value}>
                        {entry.label}
                      </option>
                    ))}
                  </SelectField>
                  {filtersOn ? (
                    <Button variant="ghost" size="sm" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ) : null}
                  <span className="pa-counter">
                    <strong>{formatNumber(figures.solved)}</strong>/{formatNumber(figures.total)} solved
                  </span>
                </>
              ) : null
            }
            below={hasList ? <ProblemColumns /> : null}
          />

          {results}
        </div>

        <aside className="pa-rail" aria-label="Your streak">
          <ActivityCard />
        </aside>
      </div>
    </Page>
  );
}
