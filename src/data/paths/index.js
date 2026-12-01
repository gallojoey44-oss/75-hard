/**
 * The Path library.
 *
 * Calm Mind is the one Path built so far. The other two launch Paths are
 * listed so the library reads as what it will be, and are not yet startable.
 */
import { CALM_MIND } from './calmMind.js';

export const PATH_LIBRARY = [
  { ...CALM_MIND, available: true },
  { id: 'recovery', name: 'The Art of Recovery', emoji: '🔋', available: false },
  { id: 'wisdom', name: 'The Pursuit of Wisdom', emoji: '📜', available: false },
];

/** How Paths differ from Challenges, in one line. */
export const PATHS_LINE = 'Challenges test. Paths cultivate.';
