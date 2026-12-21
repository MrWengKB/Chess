// js/engine-worker.js — UCI Web Worker (Stockfish WASM loader + Pure JS UCI Fallback Engine)
/* eslint-disable no-restricted-globals */

let stockfishEngine = null;
let usingStockfish = false;

// Attempt to load a local single-threaded Stockfish JS/WASM bundle if present at ../assets/engine/stockfish.js
function tryLoadLocalStockfish() {
  try {
    // Check synchronously if local stockfish asset exists before importScripts
    const xhr = new XMLHttpRequest();
    xhr.open('HEAD', '../assets/engine/stockfish.js', false);
    xhr.send();
    if (xhr.status >= 200 && xhr.status < 300) {
      importScripts('../assets/engine/stockfish.js');
      if (typeof self.Stockfish === 'function') {
        const res = self.Stockfish();
        if (res && typeof res.then === 'function') {
          res.then(sf => {
            stockfishEngine = sf;
            usingStockfish = true;
            sf.addMessageListener(line => self.postMessage(line));
            self.postMessage('info string Loaded Stockfish WASM');
          });
          return true;
        }
      }
    }
  } catch (_) {
    // Expected when no local Stockfish WASM bundle is installed; use built-in UCI engine
  }
  return false;
}

tryLoadLocalStockfish();

// ============================================================================
// Built-in Pure JS UCI Chess Engine (Alpha-Beta + Quiescence + PeSTO PST + MultiPV)
// ============================================================================

const FILES = 'abcdefgh';
const PIECE_VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
const MATE_SCORE = 30000;

// Piece-Square Tables (from White's perspective, index 0 = a8, 63 = h1)
const PST = {
  p: [
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    12, 12, 22, 32, 32, 22, 12, 12,
     6,  6, 12, 27, 27, 12,  6,  6,
     0,  0,  4, 24, 24,  4,  0,  0,
     5, -4, -8,  2,  2, -8, -4,  5,
     5, 10, 10,-22,-22, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0,
  ],
  n: [
   -50,-40,-30,-30,-30,-30,-40,-50,
   -40,-20,  0,  4,  4,  0,-20,-40,
   -30,  4, 12, 16, 16, 12,  4,-30,
   -30,  6, 16, 22, 22, 16,  6,-30,
   -30,  2, 16, 22, 22, 16,  2,-30,
   -30,  6, 12, 16, 16, 12,  6,-30,
   -40,-20,  0,  6,  6,  0,-20,-40,
   -50,-40,-30,-30,-30,-30,-40,-50,
  ],
  b: [
   -20,-10,-10,-10,-10,-10,-10,-20,
   -10,  2,  0,  0,  0,  0,  2,-10,
   -10,  4,  8, 12, 12,  8,  4,-10,
   -10,  6,  8, 12, 12,  8,  6,-10,
   -10,  2, 12, 12, 12, 12,  2,-10,
   -10, 10, 10, 10, 10, 10, 10,-10,
   -10,  6,  0,  0,  0,  0,  6,-10,
   -20,-10,-10,-10,-10,-10,-10,-20,
  ],
  r: [
     0,  0,  2,  6,  6,  2,  0,  0,
     6, 12, 12, 12, 12, 12, 12,  6,
    -4,  0,  0,  0,  0,  0,  0, -4,
    -4,  0,  0,  0,  0,  0,  0, -4,
    -4,  0,  0,  0,  0,  0,  0, -4,
    -4,  0,  0,  0,  0,  0,  0, -4,
    -4,  0,  0,  0,  0,  0,  0, -4,
     0,  0,  4, 10, 10,  4,  0,  0,
  ],
  q: [
   -20,-10,-10, -5, -5,-10,-10,-20,
   -10,  0,  0,  0,  0,  0,  0,-10,
   -10,  0,  6,  6,  6,  6,  0,-10,
    -5,  0,  6,  6,  6,  6,  0, -5,
     0,  0,  6,  6,  6,  6,  0, -5,
   -10,  5,  6,  6,  6,  6,  0,-10,
   -10,  0,  5,  0,  0,  0,  0,-10,
   -20,-10,-10, -5, -5,-10,-10,-20,
  ],
  k: [
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -20,-30,-30,-40,-40,-30,-30,-20,
   -10,-20,-20,-20,-20,-20,-20,-10,
    20, 22,  0,  0,  0,  0, 22, 20,
    20, 32, 12,  0,  0, 12, 32, 20,
  ],
  kEnd: [
   -50,-40,-30,-20,-20,-30,-40,-50,
   -30,-20,-10,  0,  0,-10,-20,-30,
   -30,-10, 20, 30, 30, 20,-10,-30,
   -30,-10, 30, 40, 40, 30,-10,-30,
   -30,-10, 30, 40, 40, 30,-10,-30,
   -30,-10, 20, 30, 30, 20,-10,-30,
   -30,-30,  0,  0,  0,  0,-30,-30,
   -50,-30,-30,-30,-30,-30,-30,-50,
  ],
};

// Engine state
let pos = null;
const options = {
  MultiPV: 1,
  UCI_LimitStrength: false,
  UCI_Elo: 1800,
};
let stopRequested = false;
let searchDeadline = 0;
let nodes = 0;

function parseFEN(fen) {
  const parts = fen.trim().split(/\s+/);
  const board = new Array(64).fill(null);
  const rows = parts[0].split('/');
  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') {
        c += parseInt(ch, 10);
      } else {
        const lower = ch.toLowerCase();
        board[r * 8 + c] = { type: lower, color: ch === lower ? 'b' : 'w' };
        c++;
      }
    }
  }
  const turn = parts[1] === 'b' ? 'b' : 'w';
  const cStr = parts[2] || '-';
  const castling = {
    K: cStr.includes('K'),
    Q: cStr.includes('Q'),
    k: cStr.includes('k'),
    q: cStr.includes('q'),
  };
  let ep = -1;
  if (parts[3] && parts[3] !== '-') {
    const fc = FILES.indexOf(parts[3][0]);
    const rr = 8 - parseInt(parts[3][1], 10);
    if (fc >= 0 && rr >= 0 && rr < 8) ep = rr * 8 + fc;
  }
  return { board, turn, castling, ep };
}

function sqToUCI(idx) {
  return FILES[idx & 7] + (8 - (idx >> 3));
}

function moveToUCI(m) {
  return sqToUCI(m.from) + sqToUCI(m.to) + (m.promo || '');
}

function isAttacked(board, sq, byColor) {
  const r = sq >> 3;
  const c = sq & 7;

  // Pawns
  const pRow = byColor === 'w' ? r + 1 : r - 1;
  if (pRow >= 0 && pRow < 8) {
    if (c > 0) {
      const p = board[pRow * 8 + c - 1];
      if (p && p.color === byColor && p.type === 'p') return true;
    }
    if (c < 7) {
      const p = board[pRow * 8 + c + 1];
      if (p && p.color === byColor && p.type === 'p') return true;
    }
  }

  // Knights
  const kOff = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  for (let i = 0; i < 8; i++) {
    const nr = r + kOff[i][0], nc = c + kOff[i][1];
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // King
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[nr * 8 + nc];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Rook/Queen
  const ortho = [[-1,0],[1,0],[0,-1],[0,1]];
  for (let i = 0; i < 4; i++) {
    let nr = r + ortho[i][0], nc = c + ortho[i][1];
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      nr += ortho[i][0];
      nc += ortho[i][1];
    }
  }

  // Bishop/Queen
  const diag = [[-1,-1],[-1,1],[1,-1],[1,1]];
  for (let i = 0; i < 4; i++) {
    let nr = r + diag[i][0], nc = c + diag[i][1];
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      nr += diag[i][0];
      nc += diag[i][1];
    }
  }
  return false;
}

function findKing(board, color) {
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.color === color && p.type === 'k') return i;
  }
  return -1;
}

function makeMove(state, m) {
  const board = state.board.slice();
  const moving = board[m.from];
  board[m.from] = null;
  if (m.epCapture) {
    const capSq = moving.color === 'w' ? m.to + 8 : m.to - 8;
    board[capSq] = null;
  }
  if (m.castle === 'K') {
    const row = moving.color === 'w' ? 56 : 0;
    board[row + 5] = board[row + 7];
    board[row + 7] = null;
  } else if (m.castle === 'Q') {
    const row = moving.color === 'w' ? 56 : 0;
    board[row + 3] = board[row];
    board[row] = null;
  }
  board[m.to] = m.promo ? { type: m.promo, color: moving.color } : moving;

  const castling = { ...state.castling };
  if (moving.type === 'k') {
    if (moving.color === 'w') { castling.K = false; castling.Q = false; }
    else { castling.k = false; castling.q = false; }
  }
  if (m.from === 56 || m.to === 56) castling.Q = false;
  if (m.from === 63 || m.to === 63) castling.K = false;
  if (m.from === 0 || m.to === 0) castling.q = false;
  if (m.from === 7 || m.to === 7) castling.k = false;

  const ep = m.doublePawn ? (m.from + m.to) >> 1 : -1;
  return {
    board,
    turn: state.turn === 'w' ? 'b' : 'w',
    castling,
    ep,
  };
}

function generateLegalMoves(state, capturesOnly = false) {
  const moves = [];
  const board = state.board;
  const color = state.turn;
  const enemy = color === 'w' ? 'b' : 'w';

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p || p.color !== color) continue;
    const r = sq >> 3, c = sq & 7;

    if (p.type === 'p') {
      const dir = color === 'w' ? -1 : 1;
      const startRow = color === 'w' ? 6 : 1;
      const promoRow = color === 'w' ? 0 : 7;
      const r1 = r + dir;

      if (!capturesOnly && r1 >= 0 && r1 < 8 && !board[r1 * 8 + c]) {
        if (r1 === promoRow) {
          for (const pr of ['q', 'r', 'b', 'n']) {
            moves.push({ from: sq, to: r1 * 8 + c, piece: 'p', promo: pr });
          }
        } else {
          moves.push({ from: sq, to: r1 * 8 + c, piece: 'p' });
          const r2 = r + dir * 2;
          if (r === startRow && !board[r2 * 8 + c]) {
            moves.push({ from: sq, to: r2 * 8 + c, piece: 'p', doublePawn: true });
          }
        }
      }

      for (const dc of [-1, 1]) {
        const nc = c + dc;
        if (r1 < 0 || r1 > 7 || nc < 0 || nc > 7) continue;
        const tSq = r1 * 8 + nc;
        const target = board[tSq];
        if (target && target.color === enemy) {
          if (r1 === promoRow) {
            for (const pr of ['q', 'r', 'b', 'n']) {
              moves.push({ from: sq, to: tSq, piece: 'p', captured: target.type, promo: pr });
            }
          } else {
            moves.push({ from: sq, to: tSq, piece: 'p', captured: target.type });
          }
        } else if (state.ep === tSq) {
          moves.push({ from: sq, to: tSq, piece: 'p', captured: 'p', epCapture: true });
        }
      }
    } else if (p.type === 'n') {
      const kOff = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
      for (let i = 0; i < 8; i++) {
        const nr = r + kOff[i][0], nc = c + kOff[i][1];
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
        const tSq = nr * 8 + nc;
        const t = board[tSq];
        if (!t) {
          if (!capturesOnly) moves.push({ from: sq, to: tSq, piece: 'n' });
        } else if (t.color === enemy) {
          moves.push({ from: sq, to: tSq, piece: 'n', captured: t.type });
        }
      }
    } else if (p.type === 'b' || p.type === 'r' || p.type === 'q') {
      const dirs = [];
      if (p.type === 'b' || p.type === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
      if (p.type === 'r' || p.type === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
      for (let i = 0; i < dirs.length; i++) {
        let nr = r + dirs[i][0], nc = c + dirs[i][1];
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const tSq = nr * 8 + nc;
          const t = board[tSq];
          if (!t) {
            if (!capturesOnly) moves.push({ from: sq, to: tSq, piece: p.type });
          } else {
            if (t.color === enemy) {
              moves.push({ from: sq, to: tSq, piece: p.type, captured: t.type });
            }
            break;
          }
          nr += dirs[i][0];
          nc += dirs[i][1];
        }
      }
    } else if (p.type === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
          const tSq = nr * 8 + nc;
          const t = board[tSq];
          if (!t) {
            if (!capturesOnly) moves.push({ from: sq, to: tSq, piece: 'k' });
          } else if (t.color === enemy) {
            moves.push({ from: sq, to: tSq, piece: 'k', captured: t.type });
          }
        }
      }

      if (!capturesOnly) {
        const homeSq = color === 'w' ? 60 : 4;
        if (sq === homeSq && !isAttacked(board, homeSq, enemy)) {
          const canK = color === 'w' ? state.castling.K : state.castling.k;
          const canQ = color === 'w' ? state.castling.Q : state.castling.q;
          if (
            canK &&
            board[homeSq + 3]?.type === 'r' && board[homeSq + 3]?.color === color &&
            !board[homeSq + 1] && !board[homeSq + 2] &&
            !isAttacked(board, homeSq + 1, enemy) && !isAttacked(board, homeSq + 2, enemy)
          ) {
            moves.push({ from: homeSq, to: homeSq + 2, piece: 'k', castle: 'K' });
          }
          if (
            canQ &&
            board[homeSq - 4]?.type === 'r' && board[homeSq - 4]?.color === color &&
            !board[homeSq - 1] && !board[homeSq - 2] && !board[homeSq - 3] &&
            !isAttacked(board, homeSq - 1, enemy) && !isAttacked(board, homeSq - 2, enemy)
          ) {
            moves.push({ from: homeSq, to: homeSq - 2, piece: 'k', castle: 'Q' });
          }
        }
      }
    }
  }

  const legal = [];
  for (let i = 0; i < moves.length; i++) {
    const next = makeMove(state, moves[i]);
    const kSq = findKing(next.board, color);
    if (kSq !== -1 && !isAttacked(next.board, kSq, enemy)) {
      legal.push(moves[i]);
    }
  }
  return legal;
}

function evaluate(state) {
  const board = state.board;
  let score = 0;
  let wBishops = 0;
  let bBishops = 0;
  let nonPawnMaterial = 0;

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p) continue;
    if (p.type !== 'p' && p.type !== 'k') nonPawnMaterial += PIECE_VAL[p.type];
    if (p.type === 'b') {
      if (p.color === 'w') wBishops++;
      else bBishops++;
    }
  }
  const isEndgame = nonPawnMaterial <= 2600;

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p) continue;
    const pstSq = p.color === 'w' ? sq : ((7 - (sq >> 3)) * 8 + (sq & 7));
    const table = p.type === 'k' && isEndgame ? PST.kEnd : PST[p.type];
    const val = PIECE_VAL[p.type] + table[pstSq];
    if (p.color === 'w') score += val;
    else score -= val;
  }

  if (wBishops >= 2) score += 30;
  if (bBishops >= 2) score -= 30;

  return state.turn === 'w' ? score : -score;
}

function scoreMoveOrder(m) {
  let s = 0;
  if (m.captured) s += 10 * PIECE_VAL[m.captured] - PIECE_VAL[m.piece] + 10000;
  if (m.promo) s += PIECE_VAL[m.promo] + 9000;
  if (m.castle) s += 600;
  return s;
}

function quiesce(state, alpha, beta, qDepth = 0) {
  nodes++;
  if ((nodes & 2047) === 0 && performance.now() >= searchDeadline) {
    stopRequested = true;
    return 0;
  }

  const standPat = evaluate(state);
  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;
  if (qDepth >= 4) return alpha;

  const caps = generateLegalMoves(state, true);
  caps.sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));

  for (let i = 0; i < caps.length; i++) {
    const next = makeMove(state, caps[i]);
    const score = -quiesce(next, -beta, -alpha, qDepth + 1);
    if (stopRequested) return 0;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function negamax(state, depth, alpha, beta, ply) {
  nodes++;
  if ((nodes & 2047) === 0 && performance.now() >= searchDeadline) {
    stopRequested = true;
    return 0;
  }

  const moves = generateLegalMoves(state, false);
  const enemy = state.turn === 'w' ? 'b' : 'w';
  const kSq = findKing(state.board, state.turn);
  const inCheck = kSq !== -1 && isAttacked(state.board, kSq, enemy);

  if (moves.length === 0) {
    return inCheck ? -MATE_SCORE + ply : 0;
  }
  if (depth <= 0) {
    return quiesce(state, alpha, beta, 0);
  }

  moves.sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));

  let best = -Infinity;
  for (let i = 0; i < moves.length; i++) {
    const next = makeMove(state, moves[i]);
    const score = -negamax(next, depth - 1, -beta, -alpha, ply + 1);
    if (stopRequested) return 0;
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

function formatScoreUCI(score) {
  if (Math.abs(score) > MATE_SCORE - 500) {
    const plies = MATE_SCORE - Math.abs(score);
    const movesToMate = Math.max(1, Math.ceil(plies / 2));
    return `mate ${score > 0 ? movesToMate : -movesToMate}`;
  }
  return `cp ${Math.round(score)}`;
}

function runSearch({ maxDepth = 4, movetime = 600 }) {
  if (!pos) return;
  stopRequested = false;
  nodes = 0;
  const start = performance.now();
  searchDeadline = start + movetime;

  const legalMoves = generateLegalMoves(pos, false);
  if (legalMoves.length === 0) {
    self.postMessage('bestmove (none)');
    return;
  }

  legalMoves.sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));
  const multiPV = Math.min(Math.max(1, options.MultiPV), legalMoves.length);

  let bestResults = legalMoves.slice(0, multiPV).map(m => ({ move: m, score: 0 }));

  for (let depth = 1; depth <= maxDepth; depth++) {
    const scored = [];
    for (let i = 0; i < legalMoves.length; i++) {
      const m = legalMoves[i];
      const next = makeMove(pos, m);
      const score = -negamax(next, depth - 1, -MATE_SCORE, MATE_SCORE, 1);
      if (stopRequested) break;
      scored.push({ move: m, score });
    }
    if (stopRequested) break;

    scored.sort((a, b) => b.score - a.score);
    // Reorder root moves for next depth iteration
    for (let i = 0; i < scored.length; i++) legalMoves[i] = scored[i].move;
    bestResults = scored.slice(0, multiPV);

    const elapsed = Math.max(1, Math.round(performance.now() - start));
    for (let k = 0; k < bestResults.length; k++) {
      const item = bestResults[k];
      self.postMessage(
        `info depth ${depth} multipv ${k + 1} score ${formatScoreUCI(item.score)} nodes ${nodes} time ${elapsed} pv ${moveToUCI(item.move)}`
      );
    }

    // Stop early if forced mate found at top
    if (Math.abs(bestResults[0].score) > MATE_SCORE - 500 && depth >= 2) break;
    if (performance.now() >= searchDeadline) break;
  }

  const chosen = bestResults[0]?.move || legalMoves[0];
  self.postMessage(`bestmove ${moveToUCI(chosen)}`);
}

// ============================================================================
// UCI Command Router
// ============================================================================

self.onmessage = function onMessage(e) {
  const cmd = String(e.data || '').trim();
  if (!cmd) return;

  if (usingStockfish && stockfishEngine) {
    stockfishEngine.postMessage(cmd);
    return;
  }

  if (cmd === 'uci') {
    self.postMessage('id name PureChess Built-in UCI Engine');
    self.postMessage('id author PureChess');
    self.postMessage('option name MultiPV type spin default 1 min 1 max 10');
    self.postMessage('option name UCI_LimitStrength type check default false');
    self.postMessage('option name UCI_Elo type spin default 1800 min 800 max 2800');
    self.postMessage('uciok');
  } else if (cmd === 'isready') {
    self.postMessage('readyok');
  } else if (cmd.startsWith('setoption')) {
    const match = cmd.match(/setoption\s+name\s+(.+?)\s+value\s+(.+)/i);
    if (match) {
      const name = match[1].trim();
      const val = match[2].trim();
      if (name === 'MultiPV') options.MultiPV = Math.max(1, Math.min(10, parseInt(val, 10) || 1));
      if (name === 'UCI_LimitStrength') options.UCI_LimitStrength = val === 'true';
      if (name === 'UCI_Elo') options.UCI_Elo = parseInt(val, 10) || 1800;
    }
  } else if (cmd.startsWith('position')) {
    const fenIdx = cmd.indexOf('fen ');
    if (fenIdx !== -1) {
      const rest = cmd.slice(fenIdx + 4);
      const movesIdx = rest.indexOf(' moves ');
      const fenStr = movesIdx === -1 ? rest : rest.slice(0, movesIdx);
      pos = parseFEN(fenStr);
    } else if (cmd.includes('startpos')) {
      pos = parseFEN('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    }
  } else if (cmd.startsWith('go')) {
    const depthMatch = cmd.match(/depth\s+(\d+)/);
    const timeMatch = cmd.match(/movetime\s+(\d+)/);
    const maxDepth = depthMatch ? Math.min(6, parseInt(depthMatch[1], 10)) : 4;
    const movetime = timeMatch ? Math.min(2500, parseInt(timeMatch[1], 10)) : 700;
    runSearch({ maxDepth, movetime });
  } else if (cmd === 'stop') {
    stopRequested = true;
  }
};
