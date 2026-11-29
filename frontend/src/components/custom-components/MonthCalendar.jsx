import React, { useId } from 'react';
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft';
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight';
import './shared.css';
import './MonthCalendar.css';
import { cx } from './chartUtils';

/**
 * MonthCalendar: one month as a grid of days, with the days that matter marked: a filled circle for a
 * day something was achieved on, a ring for a day something was only started, and an outline round
 * today. Use it for a streak or a record of days (practice, attendance, logins).
 *
 * It works on calendar dates, not moments in time, so it never shifts a day because of a time zone.
 * Months are 'YYYY-MM' and days are 'YYYY-MM-DD'.
 *
 * Props
 *   month               the month shown (controlled)
 *   onMonthChange(m)    called with the month before or after; leave it out for a fixed month (no buttons)
 *   today               the day to outline; default the browser's calendar day
 *   marks               { 'YYYY-MM-DD': { label, tone, filled } } the days to mark
 *                         label   what the day means in words, read by assistive technology ("2 solved")
 *                         tone    'accent' (default) | 'success' | 'warning' | 'danger' | 'neutral'
 *                         filled  true: a filled circle; false (default): a ring
 *   earliestMonth       the first month the previous button may open (default: no limit)
 *   latestMonth         the last month the next button may open (default: the month of `today`)
 *   weekStartsOn (0)    0 = Sunday, 1 = Monday ...
 *   label               the accessible name of the calendar ("Practice calendar"); the month is added
 *   className, style    passed to the root element
 *
 * Accessibility: the grid is a table named by the month; every marked day says what it means in text, so
 * the mark is never only a colour, and the previous and next buttons are named.
 *
 * CSS variables: --mcal-cell (the size of a day, 32px) --mcal-font (the type of a day and the weekdays)
 * --mcal-title-font (the month) --mcal-text --mcal-muted --mcal-today --mcal-on-fill
 */
const TONES = {
  accent: 'var(--ds-accent)',
  success: 'var(--ds-success)',
  warning: 'var(--ds-warning)',
  danger: 'var(--ds-danger)',
  neutral: 'var(--ds-muted)',
};

const pad = (value) => String(value).padStart(2, '0');
const toMonth = (year, monthIndex) => `${year}-${pad(monthIndex + 1)}`;
const parseMonth = (month) => {
  const [year, number] = String(month).split('-').map(Number);
  return { year, monthIndex: number - 1 };
};
/** The month before (-1) or after (+1) */
const shiftMonth = (month, step) => {
  const { year, monthIndex } = parseMonth(month);
  const moved = new Date(Date.UTC(year, monthIndex + step, 1));
  return toMonth(moved.getUTCFullYear(), moved.getUTCMonth());
};
const browserToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

export default function MonthCalendar({ month, onMonthChange, today, marks = {}, earliestMonth, latestMonth, weekStartsOn = 0, label = 'Calendar', className, style }) {
  const titleId = useId();
  const day = today || browserToday();
  const { year, monthIndex } = parseMonth(month);
  const title = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, monthIndex, 1)));

  const last = latestMonth || day.slice(0, 7);
  const canGoBack = Boolean(onMonthChange) && (!earliestMonth || month > earliestMonth);
  const canGoForward = Boolean(onMonthChange) && month < last;

  // The weekday names, from the first day of the week; the same Intl names the month uses
  const weekdays = Array.from({ length: 7 }, (_, index) => {
    const reference = new Date(Date.UTC(2023, 0, 1 + ((weekStartsOn + index) % 7))); // 1 Jan 2023 was a Sunday
    return {
      short: new Intl.DateTimeFormat(undefined, { weekday: 'narrow', timeZone: 'UTC' }).format(reference),
      long: new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' }).format(reference),
    };
  });

  // The weeks: leading blanks, the days, trailing blanks
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const lead = (firstWeekday - weekStartsOn + 7) % 7;
  const length = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells = [...Array.from({ length: lead }, () => null), ...Array.from({ length: length }, (_, index) => index + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));

  return (
    <div className={cx('cc', 'mcal', className)} style={style}>
      <div className="mcal__head">
        <h3 className="mcal__title" id={titleId}>
          {title}
        </h3>
        {onMonthChange ? (
          <div className="mcal__nav">
            <button type="button" className="mcal__button" onClick={() => onMonthChange(shiftMonth(month, -1))} disabled={!canGoBack} aria-label="Previous month">
              <CaretLeftIcon size={16} weight="bold" aria-hidden="true" />
            </button>
            <button type="button" className="mcal__button" onClick={() => onMonthChange(shiftMonth(month, 1))} disabled={!canGoForward} aria-label="Next month">
              <CaretRightIcon size={16} weight="bold" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
      <table className="mcal__grid" aria-label={`${label}, ${title}`}>
        <thead>
          <tr>
            {weekdays.map((weekday) => (
              <th key={weekday.long} scope="col" abbr={weekday.long}>
                <span aria-hidden="true">{weekday.short}</span>
                <span className="mcal__sr">{weekday.long}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, weekIndex) => (
            <tr key={weekIndex}>
              {week.map((number, index) => {
                if (number === null) return <td key={index} />;
                const date = `${month}-${pad(number)}`;
                const mark = marks[date];
                const isToday = date === day;
                return (
                  <td key={index}>
                    <span
                      className="mcal__day"
                      data-today={isToday ? 'true' : undefined}
                      data-mark={mark ? (mark.filled ? 'filled' : 'ring') : undefined}
                      style={mark ? { '--mcal-mark': TONES[mark.tone] || TONES.accent } : undefined}
                    >
                      {number}
                      {mark || isToday ? <span className="mcal__sr">{[isToday ? 'today' : null, mark ? mark.label : null].filter(Boolean).join(', ')}</span> : null}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
