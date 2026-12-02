import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight';
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check';
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle';
import { FlagIcon } from '@phosphor-icons/react/dist/csr/Flag';
import { PlayCircleIcon } from '@phosphor-icons/react/dist/csr/PlayCircle';
import { RocketLaunchIcon } from '@phosphor-icons/react/dist/csr/RocketLaunch';
import { SignpostIcon } from '@phosphor-icons/react/dist/csr/Signpost';
import { AdminTop, Badge, Button, EmptyState, Notice, Page, Skeleton, formatNumber, pluralize } from '../ui';
import { ProgressBar } from '../custom-components';
import { practiceArenaConfig } from './catalogueConfig';
import { topicPath } from './topicPathModel';
import usePracticeArena from './usePracticeArena';
import './topicPath.css';

/**
 * Explore by topics (routes /topics/practice-arena and /topics/sql-studio): the catalogue's topics laid
 * out as one winding path from beginner to advanced. Each topic is a card with the student's progress in
 * it; it opens the catalogue's list narrowed to that topic (`${basePath}?topic=<id>`).
 *
 * Above the path, a section between two hairlines (no container) that stays fixed under the breadcrumb while the path scrolls (the `below` slot of AdminTop) gives the figure the student came for (topics completed) and a
 * button to the next topic that is not finished. The path is a flat list of rows, a marker at the start of each level and then its topics. From 900px the rows alternate left and right of a centre line; under
 * that the line is at the left. A curve joins each node to the next and draws itself once, when its row
 * first scrolls into view (the accent part is the finished stretch); with reduced motion everything is
 * simply there. The order and the levels are worked out in topicPathModel.js.
 *
 * `config` is the catalogue (catalogueConfig.js): `explorePath`, `topicOrder`, `basePath`, `api`, `title`.
 * The top has only the breadcrumb (no title, count or tagline; a hidden h1 names the page). Its first crumb goes back to the list, so the screen has no back button (it is in `hasAdminTop` in App.jsx).
 */

const STATE = {
  completed: { label: 'Completed', tone: 'success', Icon: CheckCircleIcon },
  progress: { label: 'In progress', tone: 'info', Icon: PlayCircleIcon },
  next: { label: 'Up next', tone: 'info', Icon: RocketLaunchIcon },
  todo: { label: 'Not started', tone: 'neutral', Icon: null },
};

/** true once the element has been on screen (and stays true: the entrance plays once) */
function useSeen() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const node = ref.current;
    if (seen || !node) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [seen]);
  return [ref, seen];
}

/**
 * The dotted trail from this row's node to the next. Two drawings: the wide layout swings from one end of
 * the centre column to the other (the nodes sit at x=22 and x=82 of 104), the narrow one is a straight line.
 * `done` draws the accent dots over the grey ones.
 */
const SWING = { left: 'M22 0 C 22 56, 82 44, 82 100', right: 'M82 0 C 82 56, 22 44, 22 100' };
function Connector({ side, done }) {
  const line = 'M12 0 L12 100';
  return (
    <>
      <svg className="tp-connector tp-connector--wide" viewBox="0 0 104 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className="tp-connector__track" d={SWING[side]} />
        {done ? <path className="tp-connector__done" d={SWING[side]} /> : null}
      </svg>
      <svg className="tp-connector tp-connector--narrow" viewBox="0 0 24 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className="tp-connector__track" d={line} />
        {done ? <path className="tp-connector__done" d={line} /> : null}
      </svg>
    </>
  );
}

function LevelRow({ info, topics, last, side }) {
  const [ref, seen] = useSeen();
  const done = topics.filter((topic) => topic.state === 'completed').length;
  return (
    <li ref={ref} className="tp-row tp-row--level" data-side={side} data-seen={seen ? 'true' : 'false'} style={{ '--tp-i': 0 }}>
      <div className="tp-side">
        <p className="tp-level">
          <span className="tp-level__name">{info.name}</span>
          <span className="tp-level__count">
            {info.short !== info.name ? `${info.short} · ` : ''}
            {done} of {pluralize(topics.length, 'topic')} completed
          </span>
        </p>
      </div>
      <span className="tp-node tp-node--level" aria-hidden="true">
        <FlagIcon size={20} weight="fill" />
      </span>
      {!last ? <Connector side={side} done={done === topics.length && topics.length > 0} /> : null}
    </li>
  );
}

function TopicRow({ topic, last, side, upNext, basePath, noun }) {
  const [ref, seen] = useSeen();
  const status = STATE[topic.state === 'todo' && upNext ? 'next' : upNext && topic.state === 'progress' ? 'progress' : topic.state];
  const { Icon } = status;
  const finished = topic.state === 'completed';
  const mix = [
    ['Easy', topic.easy],
    ['Medium', topic.medium],
    ['Hard', topic.hard],
  ].filter(([, count]) => count > 0);
  return (
    <li ref={ref} className="tp-row" data-side={side} data-state={topic.state} data-next={upNext ? 'true' : 'false'} data-seen={seen ? 'true' : 'false'} style={{ '--tp-i': 0 }}>
      <div className="tp-side">
        <Link className="tp-card" to={`${basePath}?topic=${encodeURIComponent(topic.id)}`}>
          <span className="tp-card__top">
            <Badge tone={status.tone} icon={Icon ? <Icon size={16} weight="fill" aria-hidden="true" /> : undefined}>
              {status.label}
            </Badge>
            <span className="tp-card__figure">
              <strong>{formatNumber(topic.solved)}</strong> of {formatNumber(topic.total)} solved
            </span>
          </span>
          <span className="tp-card__title">{topic.label}</span>
          <ProgressBar value={topic.solved} max={topic.total} label={`${topic.label}: ${topic.solved} of ${topic.total} ${noun}s solved`} hideLabel size="sm" tone={finished ? 'success' : 'accent'} />
          <span className="tp-card__bottom">
            <span className="tp-card__mix">{mix.map(([name, count]) => `${name} ${count}`).join(' · ')}</span>
            <span className="tp-card__go">
              {finished ? 'Review' : topic.solved + topic.attempted > 0 ? 'Continue' : 'Start'}
              <ArrowRightIcon size={16} weight="bold" aria-hidden="true" />
            </span>
          </span>
        </Link>
      </div>
      <span className="tp-node" aria-hidden="true">
        {finished ? <CheckIcon size={20} weight="bold" /> : topic.number}
      </span>
      {!last ? <Connector side={side} done={finished} /> : null}
    </li>
  );
}

function Summary({ path, noun, onNext }) {
  const { topics, completed, solved, total, next } = path;
  const perLevel = path.levels.map(({ short }, level) => {
    const inLevel = topics.filter((topic) => topic.level === level);
    return { name: short, done: inLevel.filter((topic) => topic.state === 'completed').length, count: inLevel.length };
  }).filter((entry) => entry.count > 0);
  return (
    <section className="tp-summary" aria-label="Your progress through the topics">
      <div className="tp-summary__lead">
        <span className="tp-summary__numeral">{completed}</span>
        <p className="tp-summary__text">
          <span className="tp-summary__label">of {topics.length} topics completed</span>
          <span className="tp-summary__sub">
            {formatNumber(solved)} of {pluralize(total, noun)} solved
          </span>
        </p>
      </div>
      <ul className="tp-summary__levels">
        {perLevel.map((entry) => (
          <li key={entry.name}>
            <span className="tp-summary__level-name">{entry.name}</span>
            <span className="tp-summary__level-figure">
              {entry.done}/{entry.count}
            </span>
          </li>
        ))}
      </ul>
      <div className="tp-summary__next">
        {next ? (
          <>
            <p className="tp-summary__next-text">
              {next.state === 'progress' ? 'Pick up where you left off' : completed === 0 ? 'Start at the beginning' : 'Next on the path'}
              <strong>{next.label}</strong>
            </p>
            <Button variant="primary" endIcon={<ArrowRightIcon size={18} weight="bold" aria-hidden="true" />} onClick={() => onNext(next)}>
              {next.state === 'progress' ? 'Continue' : 'Start'}
            </Button>
          </>
        ) : (
          <p className="tp-summary__next-text">
            Every topic is complete
            <strong>Revisit any of them below</strong>
          </p>
        )}
      </div>
    </section>
  );
}

export default function TopicPath({ config = practiceArenaConfig }) {
  const navigate = useNavigate();
  const { problems, loading, error, reload } = usePracticeArena(config.api);
  const path = useMemo(() => topicPath(problems, { order: config.topicOrder, phases: config.topicPhases }), [problems, config.topicOrder, config.topicPhases]);

  const rows = useMemo(() => {
    const list = [];
    path.topics.forEach((topic, position) => {
      if (position === 0 || topic.level !== path.topics[position - 1].level) {
        list.push({ kind: 'level', level: topic.level, topics: path.topics.filter((entry) => entry.level === topic.level) });
      }
      list.push({ kind: 'topic', topic });
    });
    return list;
  }, [path.topics]);

  const crumbs = [{ label: config.title, to: config.basePath }, { label: 'Explore by topics' }];
  const openTopic = (topic) => navigate(`${config.basePath}?topic=${encodeURIComponent(topic.id)}`);
  const ready = !loading && !error && path.topics.length > 0;

  let body;
  if (loading) {
    body = (
      <div className="tp-loading" aria-busy="true">
        <Skeleton height={132} radius="var(--ds-radius-xl)" />
        <Skeleton height={132} radius="var(--ds-radius-xl)" />
      </div>
    );
  } else if (error) {
    body = (
      <Notice
        tone="danger"
        title="The topics did not load"
        action={
          <Button variant="ghost" size="sm" onClick={reload}>
            Retry
          </Button>
        }
      >
        {error}
      </Notice>
    );
  } else if (!ready) {
    body = <EmptyState icon={<SignpostIcon size={28} weight="regular" />} title="No topics yet" text={`Topics appear here once ${config.plural} are added.`} />;
  } else {
    body = (
      <>
        <ol className="tp-path" aria-label="Topics from beginner to advanced">
          {rows.map((row, index) => {
            const side = index % 2 === 0 ? 'left' : 'right';
            const last = index === rows.length - 1;
            return row.kind === 'level' ? (
              <LevelRow key={`level-${row.level}`} info={path.levels[row.level]} topics={row.topics} last={last} side={side} />
            ) : (
              <TopicRow key={row.topic.id} topic={row.topic} last={last} side={side} upNext={path.next?.id === row.topic.id} basePath={config.basePath} noun={config.noun} />
            );
          })}
        </ol>
      </>
    );
  }

  return (
    <Page className="tp">
      <AdminTop crumbs={crumbs} below={ready ? <Summary path={path} noun={config.noun} onNext={openTopic} /> : null} />
      <h1 className="ui-sr">Explore by topics</h1>
      {body}
    </Page>
  );
}
