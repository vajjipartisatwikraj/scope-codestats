import React, { useMemo } from 'react';
import { FlameIcon } from '@phosphor-icons/react/dist/csr/Flame';
import { Button, Card, Notice, Skeleton, formatNumber, pluralize } from '../ui';
import { MonthCalendar } from '../custom-components';
import useActivity from './useActivity';

/**
 * The person's streak and their month on a calendar. A filled day is a day they solved a problem on, a
 * ring a day they submitted but did not solve; the streak is the run of days with something solved,
 * ending today or yesterday. The calendar moves month by month, never past this one.
 *
 *   api     the client that has `activity(month)` (the practice arena's by default)
 *   label   the accessible name of the calendar
 */
export default function ActivityCard({ api, label = 'Practice calendar' }) {
  const { data, loading, error, month, setMonth } = useActivity(api);

  const marks = useMemo(() => {
    const result = {};
    (data?.days || []).forEach((day) => {
      result[day.date] = day.solved > 0 ? { filled: true, label: `${pluralize(day.solved, 'problem')} solved` } : { filled: false, label: `${pluralize(day.submissions, 'submission')}, none solved` };
    });
    return result;
  }, [data]);

  let body;
  if (error && !data) {
    body = (
      <Notice
        tone="danger"
        title="The calendar did not load"
        action={
          <Button variant="ghost" size="sm" onClick={() => setMonth(month || undefined)}>
            Retry
          </Button>
        }
      >
        Your streak could not be read.
      </Notice>
    );
  } else if (!data) {
    body = <Skeleton height={260} radius={18} />;
  } else {
    const { streak } = data;
    body = (
      <>
        <div className="pa-streak">
          <div className="pa-streak__main">
            <FlameIcon className="pa-streak__flame" size={22} weight="fill" data-lit={streak.current > 0 ? 'true' : 'false'} aria-hidden="true" />
            <p className="pa-streak__figure">
              <span className="pa-streak__number">{formatNumber(streak.current)}</span>
              <span className="pa-streak__unit">day streak</span>
            </p>
          </div>
          <p className="pa-streak__facts">
            Longest {formatNumber(streak.longest)} {streak.longest === 1 ? 'day' : 'days'} · {formatNumber(streak.activeDays)} {streak.activeDays === 1 ? 'day' : 'days'} in all
          </p>
        </div>
        <div aria-busy={loading ? 'true' : undefined} className="pa-calendar" data-loading={loading ? 'true' : 'false'}>
          <MonthCalendar label={label} month={data.month} today={data.today} marks={marks} onMonthChange={setMonth} />
        </div>
        <ul className="pa-legend" aria-label="What the marks mean">
          <li>
            <span className="pa-legend__mark" data-kind="filled" aria-hidden="true" /> Solved something
          </li>
          <li>
            <span className="pa-legend__mark" data-kind="ring" aria-hidden="true" /> Submitted only
          </li>
        </ul>
      </>
    );
  }

  return (
    <Card className="pa-card" title="Your streak">
      {body}
    </Card>
  );
}
