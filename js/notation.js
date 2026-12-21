// js/notation.js — SAN Move Notation & PGN Export

import {
  START_FEN,
  applyMove,
  getGameStatus,
  getLegalMoves,
  rcToSq,
} from './rules.js';

const PIECE_LETTER = { p: '', n: 'N', b: 'B', r: 'R', q: 'Q', k: 'K' };

/**
 * Convert a legal move (evaluated BEFORE applying it to `state`) into SAN.
 */
export function moveToSAN(state, move) {
  let san = '';

  if (move.castle === 'K') {
    san = 'O-O';
  } else if (move.castle === 'Q') {
    san = 'O-O-O';
  } else {
    const dest = rcToSq(move.to.r, move.to.c);
    if (move.piece === 'p') {
      if (move.captured) {
        san += 'abcdefgh'[move.from.c] + 'x' + dest;
      } else {
        san += dest;
      }
      if (move.promotion) {
        san += '=' + move.promotion.toUpperCase();
      }
    } else {
      san += PIECE_LETTER[move.piece];
      // Disambiguation against other legal moves of the same piece type to the same square
      const peers = getLegalMoves(state).filter(
        m =>
          m.piece === move.piece &&
          m.to.r === move.to.r &&
          m.to.c === move.to.c &&
          (m.from.r !== move.from.r || m.from.c !== move.from.c)
      );
      if (peers.length > 0) {
        const sameFile = peers.some(m => m.from.c === move.from.c);
        const sameRank = peers.some(m => m.from.r === move.from.r);
        if (!sameFile) {
          san += 'abcdefgh'[move.from.c];
        } else if (!sameRank) {
          san += String(8 - move.from.r);
        } else {
          san += rcToSq(move.from.r, move.from.c);
        }
      }
      if (move.captured) san += 'x';
      san += dest;
    }
  }

  const next = applyMove(state, move);
  const status = getGameStatus(next);
  if (status.over && status.reason === 'checkmate') {
    san += '#';
  } else if (status.inCheck) {
    san += '+';
  }

  return san;
}

/**
 * Export game record to PGN string.
 */
export function exportPGN({
  initialFEN = START_FEN,
  history = [],
  whiteName = 'Player',
  blackName = 'AI Coach',
  result = '*',
  openingName = '',
}) {
  const now = new Date();
  const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;

  const headers = [
    `[Event "Pure Chess & AI Coach"]`,
    `[Site "chess.mrwengkb.com"]`,
    `[Date "${dateStr}"]`,
    `[White "${whiteName}"]`,
    `[Black "${blackName}"]`,
    `[Result "${result}"]`,
  ];

  if (openingName) {
    headers.push(`[Opening "${openingName}"]`);
  }
  if (initialFEN && initialFEN !== START_FEN) {
    headers.push(`[SetUp "1"]`);
    headers.push(`[FEN "${initialFEN}"]`);
  }

  const tokens = [];
  for (let i = 0; i < history.length; i++) {
    const entry = history[i];
    if (entry.color === 'w') {
      tokens.push(`${entry.moveNumber}. ${entry.san}`);
    } else if (i === 0) {
      tokens.push(`${entry.moveNumber}... ${entry.san}`);
    } else {
      tokens.push(entry.san);
    }
  }
  tokens.push(result);

  return `${headers.join('\n')}\n\n${tokens.join(' ')}\n`;
}
