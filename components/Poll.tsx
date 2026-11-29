import React, { useState } from 'react';
import { PieChart } from 'react-minimal-pie-chart';
import { FiCheck, FiRotateCcw } from 'react-icons/fi';
import { useMutation, useQuery } from 'convex/react';
import type { OptimisticLocalStore } from 'convex/browser';
import { api } from '../convex/_generated/api';
import { convex } from '../lib/convex';
import { getVote, rememberVote, unmarkDone } from '../lib/voter';
import styles from './Poll.module.css';

interface PollProps {
  id: string;
  question: string;
  answers: string[];
  /** Shorter names for the answers, used in the results ("Tired" for "Oh my god, yes!") */
  labels?: string[];
}

type PollResults = Record<string, number>;

/** One colour per answer, from the site's palette: the orange first, then the sea, gold, violet and rose */
const COLORS = ['#ee6f37', '#58c4d2', '#d9a441', '#9c8fd6', '#e58aa0', '#7bb88f'];
const colorOf = (index: number) => COLORS[index % COLORS.length];

interface PollViewProps extends PollProps {
  /** Votes per answer index; undefined while they load */
  results: PollResults | undefined;
  /** The answer this reader picked, or null */
  selected: number | null;
  /** Absent when there is no backend to vote against */
  onVote?: (index: number) => void;
  onChangeVote?: () => void;
  error?: string | null;
}

/**
 * A one-question poll. Before voting: the answers, each with its colour. After: a donut chart of everyone's
 * votes next to a legend (shares only: the number of votes is never shown), the reader's pick marked, and a way to take the vote back and pick again.
 * Votes live in Convex (convex/polls.ts) and the results are live: other readers' votes move the slices.
 * The reader's choice is remembered in this browser, so a reload shows the results again.
 */
const LivePoll: React.FC<PollProps> = props => {
  const { id } = props;
  const key = `poll:${id}`;
  const results = useQuery(api.polls.results, { poll: id });
  const [selected, setSelected] = useState<number | null>(() => getVote(key));
  const [error, setError] = useState<string | null>(null);

  // Move the numbers on screen straight away; the server's replace them when they arrive
  const adjust = (delta: 1 | -1) => (store: OptimisticLocalStore, { poll, option }: { poll: string; option: number }) => {
    const current = store.getQuery(api.polls.results, { poll });
    if (!current) return;
    store.setQuery(api.polls.results, { poll }, { ...current, [option]: Math.max(0, (current[option] ?? 0) + delta) });
  };
  const castVote = useMutation(api.polls.vote).withOptimisticUpdate(adjust(1));
  const takeBack = useMutation(api.polls.unvote).withOptimisticUpdate(adjust(-1));

  const vote = async (index: number) => {
    if (selected !== null) return;
    setError(null);
    setSelected(index);
    try {
      await castVote({ poll: id, option: index });
      rememberVote(key, index);
    } catch (err) {
      console.error('Error voting:', err);
      // The vote didn't land: put the question back rather than show a result that isn't real
      setSelected(null);
      setError('That vote didn’t go through. Try again in a moment.');
    }
  };

  const changeVote = async () => {
    if (selected === null) return;
    const previous = selected;
    setError(null);
    setSelected(null);
    try {
      await takeBack({ poll: id, option: previous });
      unmarkDone(key);
    } catch (err) {
      console.error('Error taking the vote back:', err);
      setSelected(previous);
      setError('Couldn’t take that vote back just now.');
    }
  };

  return <PollView {...props} results={results} selected={selected} onVote={vote} onChangeVote={changeVote} error={error} />;
};

const PollView: React.FC<PollViewProps> = ({ question, answers, labels, results, selected, onVote, onChangeVote, error }) => {
  const counts = answers.map((_answer, index) => results?.[index] ?? 0);
  const total = counts.reduce((sum, n) => sum + n, 0);
  const share = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
  const answered = selected !== null && results !== undefined;
  // Only shares are shown, never vote counts. The hole of the donut holds the leading answer's share.
  const leader = total > 0 ? counts.indexOf(Math.max(...counts)) : null;

  const slices = counts
    .map((value, index) => ({ key: index, value, color: colorOf(index), title: labels?.[index] || answers[index] }))
    .filter(slice => slice.value > 0);

  return (
    <section className={styles.poll} aria-label={`Poll: ${question}`}>
      <p className={styles.kicker}>Poll</p>
      <h3 className={styles.question}>{question}</h3>

      {!answered ? (
        <ol className={`${styles.options} ${answers.length === 2 ? styles.pair : ''}`}>
          {answers.map((answer, index) => (
            <li key={index}>
              <button
                type="button"
                className={styles.option}
                style={{ '--answer': colorOf(index) } as React.CSSProperties}
                onClick={() => onVote?.(index)}
                disabled={!onVote || (onVote !== undefined && results === undefined)}
              >
                <span className={styles.swatch} aria-hidden="true" />
                <span>{answer}</span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <div className={styles.results}>
          <div className={styles.chart}>
            <PieChart
              data={slices}
              lineWidth={34}
              paddingAngle={slices.length > 1 ? 1.5 : 0}
              rounded={false}
              startAngle={-90}
              animate
              animationDuration={700}
              segmentsShift={index => (slices[index]?.key === selected ? 1.5 : 0)}
              radius={46}
              background="var(--color-background-hover)"
            />
            {leader !== null && (
              <div className={styles.total} aria-hidden="true">
                <span className={styles.totalNumber}>{share(counts[leader])}%</span>
                <span className={styles.totalLabel}>{labels?.[leader] || answers[leader]}</span>
              </div>
            )}
          </div>

          <ul className={styles.legend}>
            {answers.map((answer, index) => {
              const mine = selected === index;
              return (
                <li
                  key={index}
                  className={`${styles.row} ${mine ? styles.mine : ''}`}
                  style={{ '--answer': colorOf(index) } as React.CSSProperties}
                >
                  <span className={styles.swatch} aria-hidden="true">{mine && <FiCheck />}</span>
                  <span className={styles.rowText}>
                    {labels?.[index] || answer}
                    {mine && <span className={styles.yours}>your vote</span>}
                  </span>
                  <span className={styles.pct}>{share(counts[index])}%</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className={styles.footer} role="status">
        {error ? (
          <span className={styles.error}>{error}</span>
        ) : !onVote ? (
          'Voting is switched off on this copy of the site.'
        ) : answered ? (
          <button type="button" className={styles.change} onClick={onChangeVote}>
            <FiRotateCcw aria-hidden="true" /> Change my vote
          </button>
        ) : total === 0 && results !== undefined ? (
          'No votes yet. Be the first.'
        ) : (
          'Pick one to see what everyone else said.'
        )}
      </div>
    </section>
  );
};

/** Without a backend the poll still shows its question and answers, just not as working buttons */
const Poll: React.FC<PollProps> = props =>
  convex ? <LivePoll {...props} /> : <PollView {...props} results={undefined} selected={null} />;

export default Poll;
