import React, { useState } from 'react';
import { ReactionData } from '../data/ReactionData';
import { hasDone, markDone } from '../lib/voter';
import styles from './Reaction.module.css';

interface ReactionProps {
  id: string;
  item: ReactionData;
  /** Current total, from the live query in Reactions.tsx */
  count: number;
  /** Called on every press: each one adds one to the count */
  onReact: () => void;
}

/**
 * One reaction button. Every press adds one: a reader who loved a post can say so five times over.
 * It remembers in this browser that the reader pressed it (lib/voter.ts), to keep it highlighted.
 */
const Reaction = ({ id, item, count, onReact }: ReactionProps) => {
  const storageKey = `reaction:${id}:${item.name}`;
  const [showTooltip, setShowTooltip] = useState(false);
  const [pulse, setPulse] = useState(false);
  // Client-only (ssr: false via PostFooter), so reading storage up front is safe
  const [reacted, setReacted] = useState(() => hasDone(storageKey));

  const react = () => {
    setReacted(true);
    markDone(storageKey);
    onReact();

    setPulse(true);
    window.setTimeout(() => setPulse(false), 400);
  };

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        className={`${styles.reactionButton} ${reacted ? styles.reacted : ''}`}
        onClick={react}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        onFocus={() => setShowTooltip(true)}
        onBlur={() => setShowTooltip(false)}
        aria-label={`${item.tooltip} (${count})`}
      >
        <span className={styles.emojiContainer}>
          <span className={`${styles.emoji} ${pulse ? styles.pulse : ''}`} aria-hidden="true">
            {item.icon}
          </span>
        </span>
        <span className={styles.count}>{count}</span>
      </button>

      {showTooltip && (
        <div className={styles.tooltip} role="tooltip">
          {item.tooltip}
        </div>
      )}
    </div>
  );
};

export default Reaction;
