// js/openings.js — Lightweight Local Opening Recognition Dictionary (UCI prefix lookup)

const OPENINGS = [
  // 1. e4 e5
  ['e2e4', 'King\'s Pawn Opening'],
  ['e2e4 e7e5', 'Open Game (King\'s Pawn)'],
  ['e2e4 e7e5 g1f3', 'King\'s Knight Opening'],
  ['e2e4 e7e5 g1f3 b8c6', 'King\'s Knight: 2...Nc6'],
  ['e2e4 e7e5 g1f3 b8c6 f1c4', 'Italian Game'],
  ['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5', 'Italian Game: Giuoco Piano'],
  ['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3', 'Italian Game: Giuoco Piano Main Line'],
  ['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 d2d3', 'Italian Game: Giuoco Pianissimo'],
  ['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 b2b4', 'Evans Gambit'],
  ['e2e4 e7e5 g1f3 b8c6 f1c4 g8f6', 'Italian Game: Two Knights Defense'],
  ['e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5', 'Two Knights: Fried Liver / Knight Attack'],
  ['e2e4 e7e5 g1f3 b8c6 f1b5', 'Ruy Lopez (Spanish Opening)'],
  ['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6', 'Ruy Lopez: Morphy Defense'],
  ['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6', 'Ruy Lopez: Morphy Defense (3...Nf6)'],
  ['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5c6', 'Ruy Lopez: Exchange Variation'],
  ['e2e4 e7e5 g1f3 b8c6 f1b5 g8f6', 'Ruy Lopez: Berlin Defense'],
  ['e2e4 e7e5 g1f3 b8c6 d2d4', 'Scotch Game'],
  ['e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4', 'Scotch Game: Main Line'],
  ['e2e4 e7e5 g1f3 b8c6 b1c3 g8f6', 'Four Knights Game'],
  ['e2e4 e7e5 g1f3 g8f6', 'Petrov\'s Defense (Russian Game)'],
  ['e2e4 e7e5 g1f3 d7d6', 'Philidor Defense'],
  ['e2e4 e7e5 f2f4', 'King\'s Gambit'],
  ['e2e4 e7e5 f2f4 e5f4', 'King\'s Gambit Accepted'],
  ['e2e4 e7e5 f2f4 f8c5', 'King\'s Gambit Declined'],
  ['e2e4 e7e5 b1c3', 'Vienna Game'],
  ['e2e4 e7e5 f1c4', 'Bishop\'s Opening'],
  ['e2e4 e7e5 d1h5', 'Wayward Queen Attack'],

  // 1. e4 c5 (Sicilian)
  ['e2e4 c7c5', 'Sicilian Defense'],
  ['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6', 'Sicilian Defense: Najdorf'],
  ['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6', 'Sicilian Defense: Dragon'],
  ['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 b8c6', 'Sicilian Defense: Classical'],
  ['e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4', 'Sicilian Defense: Open'],
  ['e2e4 c7c5 g1f3 e7e6 d2d4 c5d4 f3d4', 'Sicilian Defense: Taimanov / Kan'],
  ['e2e4 c7c5 c2c3', 'Sicilian Defense: Alapin Variation'],
  ['e2e4 c7c5 b1c3', 'Sicilian Defense: Closed'],
  ['e2e4 c7c5 f1b5', 'Sicilian Defense: Rossolimo / Moscow'],
  ['e2e4 c7c5 d2d4 c5d4 c2c3', 'Sicilian Defense: Smith-Morra Gambit'],

  // Other 1. e4 responses
  ['e2e4 e7e6', 'French Defense'],
  ['e2e4 e7e6 d2d4 d7d5', 'French Defense: Main Line'],
  ['e2e4 e7e6 d2d4 d7d5 e4e5', 'French Defense: Advance Variation'],
  ['e2e4 e7e6 d2d4 d7d5 e4d5', 'French Defense: Exchange Variation'],
  ['e2e4 e7e6 d2d4 d7d5 b1c3', 'French Defense: Classical / Winawer'],
  ['e2e4 e7e6 d2d4 d7d5 b1d2', 'French Defense: Tarrasch Variation'],
  ['e2e4 c7c6', 'Caro-Kann Defense'],
  ['e2e4 c7c6 d2d4 d7d5', 'Caro-Kann Defense: Main Line'],
  ['e2e4 c7c6 d2d4 d7d5 e4e5', 'Caro-Kann: Advance Variation'],
  ['e2e4 c7c6 d2d4 d7d5 e4d5 c6d5', 'Caro-Kann: Exchange Variation'],
  ['e2e4 d7d5', 'Scandinavian Defense'],
  ['e2e4 d7d5 e4d5 d8d5', 'Scandinavian Defense: Main Line'],
  ['e2e4 g8f6', 'Alekhine\'s Defense'],
  ['e2e4 d7d6 d2d4 g8f6 b1c3 g7g6', 'Pirc Defense'],
  ['e2e4 g7g6', 'Modern Defense'],

  // 1. d4 d5 (Queen's Pawn)
  ['d2d4', 'Queen\'s Pawn Opening'],
  ['d2d4 d7d5', 'Closed Game (Queen\'s Pawn)'],
  ['d2d4 d7d5 c2c4', 'Queen\'s Gambit'],
  ['d2d4 d7d5 c2c4 d5c4', 'Queen\'s Gambit Accepted'],
  ['d2d4 d7d5 c2c4 e7e6', 'Queen\'s Gambit Declined'],
  ['d2d4 d7d5 c2c4 c7c6', 'Slav Defense'],
  ['d2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 e7e6', 'Semi-Slav Defense'],
  ['d2d4 d7d5 c1f4', 'London System'],
  ['d2d4 d7d5 g1f3 g8f6 c1f4', 'London System'],
  ['d2d4 g8f6 c1f4', 'London System'],
  ['d2d4 d7d5 b1c3 g8f6 c1f4', 'Jobava London System'],
  ['d2d4 d7d5 e2e3', 'Colle System'],

  // 1. d4 Nf6 (Indian Defenses)
  ['d2d4 g8f6', 'Indian Defense'],
  ['d2d4 g8f6 c2c4 g7g6 b1c3 f8g7', 'King\'s Indian Defense'],
  ['d2d4 g8f6 c2c4 g7g6 b1c3 d7d5', 'Grünfeld Defense'],
  ['d2d4 g8f6 c2c4 e7e6 b1c3 f8b4', 'Nimzo-Indian Defense'],
  ['d2d4 g8f6 c2c4 e7e6 g1f3 b7b6', 'Queen\'s Indian Defense'],
  ['d2d4 g8f6 c2c4 e7e6 g2g3', 'Catalan Opening'],
  ['d2d4 g8f6 c2c4 c7c5 d4d5', 'Benoni Defense'],
  ['d2d4 g8f6 c2c4 c7c5 d4d5 b7b5', 'Benko Gambit'],
  ['d2d4 f7f5', 'Dutch Defense'],

  // Flank Openings
  ['c2c4', 'English Opening'],
  ['c2c4 e7e5', 'English Opening: Reversed Sicilian'],
  ['c2c4 c7c5', 'English Opening: Symmetrical'],
  ['g1f3', 'Réti Opening'],
  ['g1f3 d7d5 c2c4', 'Réti Opening: Main Line'],
  ['f2f4', 'Bird\'s Opening'],
  ['b2b3', 'Nimzo-Larsen Attack'],
  ['g2g3', 'King\'s Fianchetto Opening'],
];

const OPENING_MAP = new Map(OPENINGS);

/**
 * Given an array of UCI moves (from the standard starting position),
 * returns the most specific matching opening name, or null.
 */
export function detectOpening(uciMoves) {
  if (!uciMoves || uciMoves.length === 0) return null;
  let best = null;
  let prefix = '';
  const limit = Math.min(uciMoves.length, 16);
  for (let i = 0; i < limit; i++) {
    prefix = i === 0 ? uciMoves[i] : `${prefix} ${uciMoves[i]}`;
    const name = OPENING_MAP.get(prefix);
    if (name) best = name;
  }
  return best;
}
