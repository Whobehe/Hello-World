import { LEVELS } from './levels.ts';
import { generateDeck, type Deck } from './gen.ts';

export const TOTAL_DECKS = 100;

const cache = new Map<number, Deck>();

/** Deck by 0-based index: the three hand-built intro decks, then generated ones. */
export function getDeck(index: number): Deck {
  let d = cache.get(index);
  if (!d) {
    d = index < LEVELS.length ? { name: LEVELS[index].name, rows: LEVELS[index].rows, section: 0 } : generateDeck(index + 1);
    cache.set(index, d);
  }
  return d;
}
