import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowLeft';
import { ClockCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ClockCounterClockwise';
import { toast } from 'react-toastify';
import { EmptyState, IconButton, Notice, Pagination, PillTabs, SelectField, SkeletonRows } from '../../../../ui';
import { ProgressBar } from '../../../../custom-components';
import SectionFrame from '../shared/SectionFrame';
import { languageName } from '../model/languages';
import { SUBMISSION_LIMIT, acceptedShare, arrangeSubmissions, distinct, isAccepted, nextSort } from '../model/submissions';
import SubmissionDetail from './SubmissionDetail';
import SubmissionTable from './SubmissionTable';
import './sections.css';

const NO_SORT = { field: null, direction: 'asc' };

/** Submissions, accepted, and the share accepted, in one line of figures */
function Overview({ list, label }) {
  const accepted = list.filter(isAccepted).length;
  const share = acceptedShare(list);
  return (
    <div className="ps-overview">
      <p className="ps-overview__figures">
        <span><strong>{list.length}</strong> {label}</span>
        <span><strong>{accepted}</strong> accepted</span>
      </p>
      <ProgressBar value={share} max={100} label="Acceptance rate" valueLabel={`${share}%`} tone={share >= 80 ? 'success' : share >= 50 ? 'warning' : 'danger'} size="sm" />
    </div>
  );
}

/** Your own submissions: a notice when the limit (if there is one) is near, then the table */
function MySubmissions({ list, mcq, limit, onOpen }) {
  const [sort, setSort] = useState(NO_SORT);
  const rows = useMemo(() => arrangeSubmissions(list, { sort }), [list, sort]);
  if (list.length === 0) {
    return <EmptyState compact icon={<ClockCounterClockwiseIcon size={28} weight="regular" />} title="No submissions yet" text="Submit your solution and it will appear here." />;
  }
  const left = limit ? limit - list.length : Infinity;
  return (
    <div className="ps-stack">
      {!mcq && limit && list.length >= limit - 1 ? (
        <Notice tone={left <= 0 ? 'warning' : 'info'} title={left <= 0 ? `Submission limit reached (${limit} of ${limit})` : `${list.length} of ${limit} submissions used`}>
          {left <= 0 ? 'Your next submission replaces the oldest one.' : `You have ${left} submission${left === 1 ? '' : 's'} left.`}
        </Notice>
      ) : null}
      <Overview list={list} label="submissions" />
      <SubmissionTable rows={rows} mcq={mcq} sort={sort} onSort={(field) => setSort((current) => nextSort(current, field))} onOpen={onOpen} />
    </div>
  );
}

/** Everyone's submissions, with a language and a status filter */
function AllSubmissions({ list, mcq, onOpen }) {
  const [sort, setSort] = useState(NO_SORT);
  const [language, setLanguage] = useState('all');
  const [status, setStatus] = useState('all');
  const rows = useMemo(() => arrangeSubmissions(list, { sort, language, status }), [list, sort, language, status]);
  if (list.length === 0) return <EmptyState compact icon={<ClockCounterClockwiseIcon size={28} weight="regular" />} title="No submissions from other students yet" text="Check back later." />;
  const languages = distinct(list, 'language');
  const statuses = distinct(list, 'status');
  return (
    <div className="ps-stack">
      <Overview list={rows} label="shown" />
      <div className="ps-filters">
        {mcq ? null : (
          <SelectField variant="pill" aria-label="Language" value={language} onChange={(event) => setLanguage(event.target.value)}>
            <option value="all">All languages</option>
            {languages.map((key) => (
              <option key={key} value={key}>{languageName(key)}</option>
            ))}
          </SelectField>
        )}
        <SelectField variant="pill" aria-label="Status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="all">All statuses</option>
          {statuses.map((key) => (
            <option key={key} value={key}>{key.replace('_', ' ')}</option>
          ))}
        </SelectField>
      </div>
      {rows.length === 0 ? (
        <EmptyState compact title="No submissions match" text="Try a different language or status." />
      ) : (
        <SubmissionTable rows={rows} showUser mcq={mcq} sort={sort} onSort={(field) => setSort((current) => nextSort(current, field))} onOpen={onOpen} />
      )}
    </div>
  );
}

/** The statuses a submission can have, for the filter of a list the server pages */
const STATUS_OPTIONS = ['accepted', 'wrong_answer', 'time_limit', 'memory_limit', 'runtime_error', 'compile_error'];

/**
 * Everyone's submissions when the server sends them a page at a time: the language and status filters,
 * the time and memory sort and the page are all asked of the server (the list has no code, so a page
 * stays small), and a row opens through `onOpen`, which reads that submission with its code.
 */
function PagedSubmissions({ data, languages, mcq, onOpen }) {
  const { items, total, loading, loaded, query, setQuery } = data;
  if (!loaded || (loading && items.length === 0)) return <SkeletonRows count={5} height={44} />;
  const filtered = query.language !== 'all' || query.status !== 'all';
  return (
    <div className="ps-stack">
      <p className="ps-overview__figures">
        <span><strong>{total}</strong> {total === 1 ? 'submission' : 'submissions'}{filtered ? ' match' : ''}</span>
      </p>
      <div className="ps-filters">
        <SelectField variant="pill" aria-label="Language" value={query.language} onChange={(event) => setQuery({ language: event.target.value, page: 1 })}>
          <option value="all">All languages</option>
          {languages.map((key) => (
            <option key={key} value={key}>{languageName(key)}</option>
          ))}
        </SelectField>
        <SelectField variant="pill" aria-label="Status" value={query.status} onChange={(event) => setQuery({ status: event.target.value, page: 1 })}>
          <option value="all">All statuses</option>
          {STATUS_OPTIONS.map((key) => (
            <option key={key} value={key}>{key.replace('_', ' ')}</option>
          ))}
        </SelectField>
      </div>
      {items.length === 0 ? (
        <EmptyState compact icon={<ClockCounterClockwiseIcon size={28} weight="regular" />} title={filtered ? 'No submissions match' : 'No submissions yet'} text={filtered ? 'Try a different language or status.' : 'Check back later.'} />
      ) : (
        <div aria-busy={loading ? 'true' : undefined}>
          <SubmissionTable rows={items} showUser mcq={mcq} sort={query.sort} onSort={(field) => setQuery({ sort: nextSort(query.sort, field), page: 1 })} onOpen={onOpen} />
          <Pagination page={query.page} pageSize={query.pageSize} total={total} onPage={(page) => setQuery({ page })} onPageSize={(pageSize) => setQuery({ pageSize, page: 1 })} />
        </div>
      )}
    </div>
  );
}

/**
 * The Submissions section: your submissions, and (once you have solved the question, or if you are
 * staff) everyone's, each opening in full with its code. The list of all students is read the first
 * time that tab opens.
 *
 *   question      the question (its type and options)
 *   submissions   your submissions
 *   allUsers      the result of useAllSubmissions (the whole list, or one page at a time when `allUsers.paged`)
 *   unlocked      the student may see the others' submissions
 *   allStudents   this source has the list of all students at all (the practice arena has none)
 *   limit         how many submissions a student keeps (null: no limit, no notice)
 *   embedded      inside the statement pane (a phone)
 */
export default function SubmissionsSection({ question, submissions, allUsers, unlocked, allStudents = true, limit = SUBMISSION_LIMIT, embedded }) {
  const [tab, setTab] = useState('mine');
  const [open, setOpen] = useState(null);
  const mcq = question.type === 'mcq';

  useEffect(() => {
    if (tab === 'all') allUsers.load();
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const chooseTab = (key) => {
    setOpen(null);
    setTab(key);
  };

  // A row of everyone's list may be without its code: read the submission, then show it
  const openFromAll = async (row) => {
    try {
      setOpen(await allUsers.read(row));
    } catch (error) {
      console.error('Error reading the submission:', error);
      toast.error('Could not open that submission');
    }
  };

  const lead = open ? (
    <>
      <IconButton label="Back to the submissions" size="sm" tone="plain" onClick={() => setOpen(null)}>
        <ArrowLeftIcon size={20} weight="regular" aria-hidden="true" />
      </IconButton>
      <h2 className="ps-pane__title">Submission details</h2>
    </>
  ) : allStudents ? (
    <PillTabs
      items={[
        { key: 'mine', label: 'My submissions' },
        { key: 'all', label: 'All students', disabled: !unlocked },
      ]}
      value={tab}
      onChange={chooseTab}
      label="Whose submissions"
      size="sm"
    />
  ) : (
    <h2 className="ps-pane__title">My submissions</h2>
  );

  return (
    <SectionFrame label="Submissions" lead={lead} embedded={embedded}>
      {open ? (
        <SubmissionDetail submission={open} mcq={mcq} options={question.options} />
      ) : (
        <div className="ps-stack">
          {allStudents && !unlocked ? (
            <Notice tone="info" title="Solve this question first">
              The list of all students unlocks once you have an accepted solution.
            </Notice>
          ) : null}
          {tab === 'mine' ? (
            <MySubmissions list={submissions} mcq={mcq} limit={limit} onOpen={setOpen} />
          ) : allUsers.paged ? (
            <PagedSubmissions data={allUsers} languages={(question.languages || []).map((entry) => entry.name)} mcq={mcq} onOpen={openFromAll} />
          ) : (
            <AllSubmissions list={allUsers.items} mcq={mcq} onOpen={setOpen} />
          )}
        </div>
      )}
    </SectionFrame>
  );
}
