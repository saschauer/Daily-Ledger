import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs';

/**
 * Spaced repetition with FSRS (ts-fsrs). Used for piano pieces and vocabulary.
 * A card is stored as JSON; dates come back from the database as strings.
 */
const scheduler = fsrs({ enable_fuzz: true });
export const GRADES: [Grade, string, string][] = [
  [Rating.Again, 'Again', 'Fell apart / forgot it'],
  [Rating.Hard, 'Hard', 'Got through with real effort'],
  [Rating.Good, 'Good', 'Solid with small slips'],
  [Rating.Easy, 'Easy', 'Effortless'],
];
export type StoredCard = Omit<Card, 'due' | 'last_review'> & { due: string; last_review?: string | null };

export const newCard = (): StoredCard => toStored(createEmptyCard(new Date()));
function toStored(c: Card): StoredCard { return { ...c, due: c.due.toISOString(), last_review: c.last_review ? c.last_review.toISOString() : null }; }
function fromStored(c: StoredCard): Card { return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined } as Card; }

/** Applies a review; returns the new card and the next due date. */
export function review(c: StoredCard | null, grade: Grade, now = new Date()) {
  const next = scheduler.next(fromStored(c ?? newCard()), now, grade).card;
  return { card: toStored(next), due: next.due.toISOString() };
}
/** "in 3 days", "today" — for buttons that preview the interval. */
export function preview(c: StoredCard | null, grade: Grade, now = new Date()) {
  const due = new Date(review(c, grade, now).due);
  const days = Math.round((due.getTime() - now.getTime()) / 86400000);
  return days <= 0 ? 'today' : days === 1 ? 'tomorrow' : days < 31 ? `${days} days` : `${Math.round(days / 30)} mo`;
}
