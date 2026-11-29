import React, { useState } from 'react';
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown';
import { Button, Chip } from '../ui';

/**
 * The tags of the catalogue as chips, each with how many problems carry it, the most common first.
 * Pressing a chip filters by that tag and pressing it again clears the filter. Only the first few show
 * until "Expand" is pressed.
 *
 *   tags      [{ tag, count }]
 *   value     the tag chosen, or ''
 *   onChange(tag)   the tag to filter by, or '' to clear
 *   limit     how many show before Expand (10)
 */
export default function TagChips({ tags, value, onChange, limit = 10 }) {
  const [expanded, setExpanded] = useState(false);
  if (tags.length === 0) return null;

  // The chosen tag always shows, even when it is past the limit
  const shown = expanded ? tags : tags.filter((entry, index) => index < limit || entry.tag === value);
  const hidden = tags.length - shown.length;

  return (
    <div className="pa-tags" role="group" aria-label="Filter by tag">
      <ul className="pa-tags__list" data-expanded={expanded ? 'true' : 'false'}>
        {shown.map(({ tag, count }) => (
          <li key={tag}>
            <Chip selected={value === tag} onClick={() => onChange(value === tag ? '' : tag)}>
              {tag}
              <span className="pa-tags__count">{count}</span>
            </Chip>
          </li>
        ))}
      </ul>
      {tags.length > limit ? (
        <Button variant="ghost" size="sm" onClick={() => setExpanded((open) => !open)} endIcon={<CaretDownIcon className="pa-tags__caret" data-open={expanded ? 'true' : 'false'} size={14} weight="bold" aria-hidden="true" />}>
          {expanded ? 'Collapse' : `Expand${hidden > 0 ? ` (${hidden} more)` : ''}`}
        </Button>
      ) : null}
    </div>
  );
}
