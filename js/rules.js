// js/rules.js — Complete International Chess Rules Engine (Zero-dependency ES Module)

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const HANDICAP_PRESETS = {
  standard: {
    label: 'Standard Position',
    fenWhite: START_FEN,
    fenBlack: START_FEN,
  },
  pawn: {
    label: 'Pawn Odds (f-pawn)',
    // Player is White -> AI (Black) gives f7 pawn
    fenWhite: 'rnbqkbnr/ppppp1pp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    // Player is Black -> AI (White) gives f2 pawn
    fenBlack: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPP1PP/RNBQKBNR w KQkq - 0 1',
  },
  knight: {
    label: 'Knight Odds (b-knight)',
    fenWhite: 'r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    fenBlack: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/R1BQKBNR w KQkq - 0 1',
  },
  rook: {
    label: 'Rook Odds (a-rook)',
    fenWhite: '1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1',
    fenBlack: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/1NBQKBNR w Kkq - 0 1',
  },
};

export const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const FILES = 'abcdefgh';

export function rcToSq(r, c) {
  return FILES[c] + (8 - r);
}

export function sqToRC(sq) {
  if (!sq || sq.length !== 2) return null;
  const c = FILES.indexOf(sq[0]);
  const r = 8 - parseInt(sq[1], 10);
  if (c < 0 || c > 7 || Number.isNaN(r) || r < 0 || r > 7) return null;
  return { r, c };
}

export function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function opponent(color) {
  return color === 'w' ? 'b' : 'w';
}

export function cloneBoard(board) {
  return board.map(row => row.map(cell => (cell ? { type: cell.type, color: cell.color } : null)));
}

export function createStateFromFEN(fen = START_FEN) {
  const parts = fen.trim().split(/\s+/);
  if (parts.length < 4) {
    throw new Error('Invalid FEN: expected at least 4 space-separated fields.');
  }
  const [placement, turn, castlingStr, epStr, halfStr = '0', fullStr = '1'] = parts;
  const rows = placement.split('/');
  if (rows.length !== 8) {
    throw new Error('Invalid FEN: board must have 8 ranks.');
  }

  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  let wk = 0;
  let bk = 0;

  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') {
        c += parseInt(ch, 10);
      } else {
        const lower = ch.toLowerCase();
        if (!'pnbrqk'.includes(lower)) {
          throw new Error(`Invalid FEN piece character: "${ch}"`);
        }
        if (c > 7) throw new Error(`Invalid FEN rank ${8 - r}: too many squares.`);
        const color = ch === lower ? 'b' : 'w';
        if (lower === 'k') {
          if (color === 'w') wk++;
          else bk++;
        }
        board[r][c] = { type: lower, color };
        c++;
      }
    }
    if (c !== 8) {
      throw new Error(`Invalid FEN rank ${8 - r}: expected 8 files, got ${c}.`);
    }
  }

  if (wk !== 1 || bk !== 1) {
    throw new Error('Invalid FEN: each side must have exactly one King.');
  }
  if (turn !== 'w' && turn !== 'b') {
    throw new Error('Invalid FEN: active color must be "w" or "b".');
  }

  const castling = {
    K: castlingStr.includes('K'),
    Q: castlingStr.includes('Q'),
    k: castlingStr.includes('k'),
    q: castlingStr.includes('q'),
  };

  let enPassant = null;
  if (epStr && epStr !== '-') {
    const ep = sqToRC(epStr);
    if (!ep) throw new Error(`Invalid FEN en passant square: "${epStr}"`);
    enPassant = ep;
  }

  const halfmoveClock = Math.max(0, parseInt(halfStr, 10) || 0);
  const fullmoveNumber = Math.max(1, parseInt(fullStr, 10) || 1);

  const state = {
    board,
    turn,
    castling,
    enPassant,
    halfmoveClock,
    fullmoveNumber,
    positionCounts: {},
  };

  // Validate side not to move is not currently in check
  if (isKingInCheck(state.board, opponent(turn))) {
    throw new Error('Invalid FEN: opponent king is already in check.');
  }

  const key = getPositionKey(state);
  state.positionCounts[key] = 1;
  return state;
}

export function cloneState(state) {
  return {
    board: cloneBoard(state.board),
    turn: state.turn,
    castling: { ...state.castling },
    enPassant: state.enPassant ? { r: state.enPassant.r, c: state.enPassant.c } : null,
    halfmoveClock: state.halfmoveClock,
    fullmoveNumber: state.fullmoveNumber,
    positionCounts: { ...state.positionCounts },
  };
}

export function boardToPlacement(board) {
  const ranks = [];
  for (let r = 0; r < 8; r++) {
    let str = '';
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          str += empty;
          empty = 0;
        }
        str += p.color === 'w' ? p.type.toUpperCase() : p.type;
      }
    }
    if (empty > 0) str += empty;
    ranks.push(str);
  }
  return ranks.join('/');
}

export function castlingToStr(castling) {
  let s = '';
  if (castling.K) s += 'K';
  if (castling.Q) s += 'Q';
  if (castling.k) s += 'k';
  if (castling.q) s += 'q';
  return s || '-';
}

export function toFEN(state) {
  const placement = boardToPlacement(state.board);
  const cStr = castlingToStr(state.castling);
  const epStr = state.enPassant ? rcToSq(state.enPassant.r, state.enPassant.c) : '-';
  return `${placement} ${state.turn} ${cStr} ${epStr} ${state.halfmoveClock} ${state.fullmoveNumber}`;
}

export function getPositionKey(state) {
  const placement = boardToPlacement(state.board);
  const cStr = castlingToStr(state.castling);
  const epStr = state.enPassant ? rcToSq(state.enPassant.r, state.enPassant.c) : '-';
  return `${placement} ${state.turn} ${cStr} ${epStr}`;
}

export function findKing(board, color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type === 'k' && p.color === color) return { r, c };
    }
  }
  return null;
}

export function isSquareAttacked(board, r, c, byColor) {
  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1; // A white pawn attacking (r,c) sits at (r+1, c±1)
  for (const dc of [-1, 1]) {
    const pr = r + pawnDir;
    const pc = c + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === 'p') return true;
    }
  }

  // Knight attacks
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = r + dr;
    const nc = c + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = r + dr;
      const kc = c + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Orthogonal rays (Rook / Queen)
  const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of ortho) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal rays (Bishop / Queen)
  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diag) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isKingInCheck(board, color) {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king.r, king.c, opponent(color));
}

function generatePseudoMovesFrom(state, r, c) {
  const board = state.board;
  const piece = board[r][c];
  if (!piece || piece.color !== state.turn) return [];

  const moves = [];
  const color = piece.color;
  const enemy = opponent(color);

  if (piece.type === 'p') {
    const dir = color === 'w' ? -1 : 1;
    const startRow = color === 'w' ? 6 : 1;
    const promoRow = color === 'w' ? 0 : 7;

    const r1 = r + dir;
    if (inBounds(r1, c) && !board[r1][c]) {
      if (r1 === promoRow) {
        for (const promo of ['q', 'r', 'b', 'n']) {
          moves.push({ from: { r, c }, to: { r: r1, c }, piece: 'p', color, promotion: promo });
        }
      } else {
        moves.push({ from: { r, c }, to: { r: r1, c }, piece: 'p', color });
        const r2 = r + dir * 2;
        if (r === startRow && !board[r2][c]) {
          moves.push({ from: { r, c }, to: { r: r2, c }, piece: 'p', color, doublePawn: true });
        }
      }
    }

    for (const dc of [-1, 1]) {
      const nc = c + dc;
      if (!inBounds(r1, nc)) continue;
      const target = board[r1][nc];
      if (target && target.color === enemy) {
        if (r1 === promoRow) {
          for (const promo of ['q', 'r', 'b', 'n']) {
            moves.push({
              from: { r, c },
              to: { r: r1, c: nc },
              piece: 'p',
              color,
              captured: target.type,
              promotion: promo,
            });
          }
        } else {
          moves.push({
            from: { r, c },
            to: { r: r1, c: nc },
            piece: 'p',
            color,
            captured: target.type,
          });
        }
      } else if (state.enPassant && state.enPassant.r === r1 && state.enPassant.c === nc) {
        moves.push({
          from: { r, c },
          to: { r: r1, c: nc },
          piece: 'p',
          color,
          captured: 'p',
          enPassant: true,
        });
      }
    }
  } else if (piece.type === 'n') {
    const offsets = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of offsets) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const target = board[nr][nc];
      if (!target || target.color === enemy) {
        moves.push({
          from: { r, c },
          to: { r: nr, c: nc },
          piece: 'n',
          color,
          captured: target ? target.type : undefined,
        });
      }
    }
  } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
    const dirs = [];
    if (piece.type === 'b' || piece.type === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    if (piece.type === 'r' || piece.type === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!target) {
          moves.push({ from: { r, c }, to: { r: nr, c: nc }, piece: piece.type, color });
        } else {
          if (target.color === enemy) {
            moves.push({
              from: { r, c },
              to: { r: nr, c: nc },
              piece: piece.type,
              color,
              captured: target.type,
            });
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (piece.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const target = board[nr][nc];
        if (!target || target.color === enemy) {
          moves.push({
            from: { r, c },
            to: { r: nr, c: nc },
            piece: 'k',
            color,
            captured: target ? target.type : undefined,
          });
        }
      }
    }

    // Castling
    const homeRow = color === 'w' ? 7 : 0;
    if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, enemy)) {
      const canK = color === 'w' ? state.castling.K : state.castling.k;
      const canQ = color === 'w' ? state.castling.Q : state.castling.q;

      if (
        canK &&
        board[homeRow][7] &&
        board[homeRow][7].type === 'r' &&
        board[homeRow][7].color === color &&
        !board[homeRow][5] &&
        !board[homeRow][6] &&
        !isSquareAttacked(board, homeRow, 5, enemy) &&
        !isSquareAttacked(board, homeRow, 6, enemy)
      ) {
        moves.push({ from: { r: homeRow, c: 4 }, to: { r: homeRow, c: 6 }, piece: 'k', color, castle: 'K' });
      }

      if (
        canQ &&
        board[homeRow][0] &&
        board[homeRow][0].type === 'r' &&
        board[homeRow][0].color === color &&
        !board[homeRow][1] &&
        !board[homeRow][2] &&
        !board[homeRow][3] &&
        !isSquareAttacked(board, homeRow, 3, enemy) &&
        !isSquareAttacked(board, homeRow, 2, enemy)
      ) {
        moves.push({ from: { r: homeRow, c: 4 }, to: { r: homeRow, c: 2 }, piece: 'k', color, castle: 'Q' });
      }
    }
  }

  return moves;
}

export function applyMove(state, move) {
  const next = cloneState(state);
  const board = next.board;
  const { from, to } = move;
  const moving = board[from.r][from.c];

  // Clear origin
  board[from.r][from.c] = null;

  // Handle En Passant capture
  if (move.enPassant) {
    const capRow = moving.color === 'w' ? to.r + 1 : to.r - 1;
    board[capRow][to.c] = null;
  }

  // Handle Castling rook movement
  if (move.castle === 'K') {
    const row = moving.color === 'w' ? 7 : 0;
    board[row][5] = board[row][7];
    board[row][7] = null;
  } else if (move.castle === 'Q') {
    const row = moving.color === 'w' ? 7 : 0;
    board[row][3] = board[row][0];
    board[row][0] = null;
  }

  // Place piece (or promoted piece)
  board[to.r][to.c] = {
    type: move.promotion ? move.promotion : moving.type,
    color: moving.color,
  };

  // Update castling rights
  if (moving.type === 'k') {
    if (moving.color === 'w') {
      next.castling.K = false;
      next.castling.Q = false;
    } else {
      next.castling.k = false;
      next.castling.q = false;
    }
  }
  if ((from.r === 7 && from.c === 0) || (to.r === 7 && to.c === 0)) next.castling.Q = false;
  if ((from.r === 7 && from.c === 7) || (to.r === 7 && to.c === 7)) next.castling.K = false;
  if ((from.r === 0 && from.c === 0) || (to.r === 0 && to.c === 0)) next.castling.q = false;
  if ((from.r === 0 && from.c === 7) || (to.r === 0 && to.c === 7)) next.castling.k = false;

  // Update en passant square
  if (move.doublePawn) {
    next.enPassant = { r: (from.r + to.r) / 2, c: from.c };
  } else {
    next.enPassant = null;
  }

  // Halfmove clock & fullmove number
  if (moving.type === 'p' || move.captured) {
    next.halfmoveClock = 0;
  } else {
    next.halfmoveClock += 1;
  }
  if (state.turn === 'b') {
    next.fullmoveNumber += 1;
  }
  next.turn = opponent(state.turn);

  // Update repetition counter
  const key = getPositionKey(next);
  next.positionCounts[key] = (next.positionCounts[key] || 0) + 1;

  return next;
}

export function getLegalMoves(state, fromSq = null) {
  const legal = [];
  const startR = fromSq ? fromSq.r : 0;
  const endR = fromSq ? fromSq.r : 7;
  const startC = fromSq ? fromSq.c : 0;
  const endC = fromSq ? fromSq.c : 7;

  for (let r = startR; r <= endR; r++) {
    for (let c = startC; c <= endC; c++) {
      const p = state.board[r][c];
      if (!p || p.color !== state.turn) continue;
      const pseudo = generatePseudoMovesFrom(state, r, c);
      for (const m of pseudo) {
        const next = applyMove(state, m);
        if (!isKingInCheck(next.board, state.turn)) {
          legal.push(m);
        }
      }
    }
  }
  return legal;
}

export function isInsufficientMaterial(board) {
  const pieces = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type !== 'k') {
        pieces.push({ ...p, sqColor: (r + c) % 2 });
      }
    }
  }
  if (pieces.length === 0) return true; // K vs K
  if (pieces.length === 1 && (pieces[0].type === 'b' || pieces[0].type === 'n')) return true; // K+B/N vs K
  if (
    pieces.length === 2 &&
    pieces[0].type === 'b' &&
    pieces[1].type === 'b' &&
    pieces[0].color !== pieces[1].color &&
    pieces[0].sqColor === pieces[1].sqColor
  ) {
    return true; // K+B vs K+B on same-colored squares
  }
  return false;
}

export function getGameStatus(state) {
  const legal = getLegalMoves(state);
  const inCheck = isKingInCheck(state.board, state.turn);

  if (legal.length === 0) {
    if (inCheck) {
      const winner = opponent(state.turn);
      return {
        over: true,
        reason: 'checkmate',
        winner,
        result: winner === 'w' ? '1-0' : '0-1',
        label: `Checkmate — ${winner === 'w' ? 'White' : 'Black'} wins`,
      };
    }
    return {
      over: true,
      reason: 'stalemate',
      winner: null,
      result: '1/2-1/2',
      label: 'Draw by Stalemate',
    };
  }

  if (state.halfmoveClock >= 100) {
    return {
      over: true,
      reason: 'fifty-move',
      winner: null,
      result: '1/2-1/2',
      label: 'Draw by 50-Move Rule',
    };
  }

  const key = getPositionKey(state);
  if ((state.positionCounts[key] || 0) >= 3) {
    return {
      over: true,
      reason: 'repetition',
      winner: null,
      result: '1/2-1/2',
      label: 'Draw by Threefold Repetition',
    };
  }

  if (isInsufficientMaterial(state.board)) {
    return {
      over: true,
      reason: 'insufficient',
      winner: null,
      result: '1/2-1/2',
      label: 'Draw by Insufficient Material',
    };
  }

  return {
    over: false,
    inCheck,
    reason: null,
    winner: null,
    result: '*',
    label: inCheck ? `${state.turn === 'w' ? 'White' : 'Black'} is in check` : '',
  };
}

export function moveToUCI(move) {
  return rcToSq(move.from.r, move.from.c) + rcToSq(move.to.r, move.to.c) + (move.promotion || '');
}

export function uciToMove(state, uci) {
  if (!uci || uci.length < 4) return null;
  const from = sqToRC(uci.slice(0, 2));
  const to = sqToRC(uci.slice(2, 4));
  const promo = uci.length >= 5 ? uci[4].toLowerCase() : undefined;
  if (!from || !to) return null;
  const legal = getLegalMoves(state, from);
  return (
    legal.find(
      m => m.to.r === to.r && m.to.c === to.c && (!promo || m.promotion === promo)
    ) || null
  );
}

export function getMaterialSummary(board) {
  const startCounts = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const cur = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
  };
  let wScore = 0;
  let bScore = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'k') continue;
      cur[p.color][p.type]++;
      if (p.color === 'w') wScore += PIECE_VALUES[p.type];
      else bScore += PIECE_VALUES[p.type];
    }
  }

  // Pieces captured BY white are missing from black, and vice versa
  const order = ['q', 'r', 'b', 'n', 'p'];
  const capturedByWhite = [];
  const capturedByBlack = [];
  for (const t of order) {
    const missingB = Math.max(0, startCounts[t] - cur.b[t]);
    const missingW = Math.max(0, startCounts[t] - cur.w[t]);
    for (let i = 0; i < missingB; i++) capturedByWhite.push(t);
    for (let i = 0; i < missingW; i++) capturedByBlack.push(t);
  }

  return {
    whiteAdvantage: wScore - bScore,
    capturedByWhite,
    capturedByBlack,
  };
}

/**
 * Describe a recommended move with a concise Coach Mode tactical tag.
 */
export function describeTacticalHint(state, move) {
  if (!move) return 'Strong continuation';
  const next = applyMove(state, move);
  const status = getGameStatus(next);
  const enemy = opponent(move.color);

  if (status.over && status.reason === 'checkmate') return 'Deliver checkmate';
  if (move.promotion) return 'Promote pawn';
  if (move.castle) return 'Castle for king safety';
  if (status.inCheck) return 'Give check & seize initiative';

  // Check if moving a currently attacked piece to safety
  const wasAttacked = isSquareAttacked(state.board, move.from.r, move.from.c, enemy);
  const nowAttacked = isSquareAttacked(next.board, move.to.r, move.to.c, enemy);

  if (move.captured) {
    const capVal = PIECE_VALUES[move.captured] || 1;
    const myVal = PIECE_VALUES[move.piece] || 1;
    if (!nowAttacked) return 'Win free material';
    if (capVal > myVal) return 'Win favorable exchange';
    return 'Capture & simplify';
  }

  if (wasAttacked && !nowAttacked && PIECE_VALUES[move.piece] >= 3) {
    return 'Save threatened piece';
  }

  // Check if the moved piece now attacks 2+ valuable enemy pieces (fork)
  let attackedTargets = 0;
  const nextFakeTurn = { ...next, turn: move.color };
  const followUps = generatePseudoMovesFrom(nextFakeTurn, move.to.r, move.to.c);
  for (const fm of followUps) {
    if (fm.captured && PIECE_VALUES[fm.captured] >= 3) attackedTargets++;
  }
  if (attackedTargets >= 2) return 'Create fork threat';

  // Opening development check
  const backRank = move.color === 'w' ? 7 : 0;
  if (move.from.r === backRank && (move.piece === 'n' || move.piece === 'b')) {
    return 'Develop piece actively';
  }

  // Center control
  if ((move.to.r === 3 || move.to.r === 4) && (move.to.c === 3 || move.to.c === 4)) {
    return 'Control the center';
  }

  if (move.piece === 'r' && (move.to.c === 3 || move.to.c === 4)) {
    return 'Activate rook on central file';
  }

  return 'Improve piece activity';
}
