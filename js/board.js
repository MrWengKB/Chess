// js/board.js — Scalable SVG Chess Pieces, Interactive Board, Drag/Click Input & SVG Hint Arrows

import { findKing, isKingInCheck } from './rules.js';

// Classic Cburnett-inspired minimalist Staunton SVG pieces (45x45 viewBox)
export const PIECE_SVGS = {
  wp: `<svg viewBox="0 0 45 45" aria-hidden="true"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#fff" stroke="#18181b" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  wn: `<svg viewBox="0 0 45 45" aria-hidden="true"><g fill="none" fill-rule="evenodd" stroke="#18181b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="#fff"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="#fff"/><path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0zm5.433-9.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z" fill="#18181b"/></g></svg>`,
  wb: `<svg viewBox="0 0 45 45" aria-hidden="true"><g fill="none" fill-rule="evenodd" stroke="#18181b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g fill="#fff" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke-linejoin="miter"/></g></svg>`,
  wr: `<svg viewBox="0 0 45 45" aria-hidden="true"><g fill="#fff" fill-rule="evenodd" stroke="#18181b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" stroke-linecap="butt"/><path d="M34 14l-3 3H14l-3-3"/><path d="M31 17v12.5H14V17" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/><path d="M11 14h23" fill="none" stroke-linejoin="miter"/></g></svg>`,
  wq: `<svg viewBox="0 0 45 45" aria-hidden="true"><g fill="#fff" fill-rule="evenodd" stroke="#18181b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zm16.5-4.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0z"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14l2 12z" stroke-linecap="butt"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" stroke-linecap="butt"/><path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none"/></g></svg>`,
  wk: `<svg viewBox="0 0 45 45" aria-hidden="true"><g fill="none" fill-rule="evenodd" stroke="#18181b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#fff" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#fff"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/></g></svg>`,

  bp: `<svg viewBox="0 0 45 45" aria-hidden="true"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#232329" stroke="#111" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  bn: `<svg viewBox="0 0 45 45" aria-hidden="true"><g fill="none" fill-rule="evenodd" stroke="#111" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="#232329"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="#232329"/><path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0zm5.433-9.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z" fill="#ececec" stroke="#ececec"/><path d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.51-.1z" fill="#ececec" stroke="none"/></g></svg>`,
  bb: `<svg viewBox="0 0 45 45" aria-hidden="true"><g fill="none" fill-rule="evenodd" stroke="#111" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g fill="#232329" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke="#ececec" stroke-linejoin="miter"/></g></svg>`,
  br: `<svg viewBox="0 0 45 45" aria-hidden="true"><g fill="#232329" fill-rule="evenodd" stroke="#111" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12z" stroke-linecap="butt"/><path d="M14 29.5v-13h17v13H14z" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z" stroke-linecap="butt"/><path d="M12 35.5h21m-20-4h19m-18-2h17m-17-13h17M11 14h23" fill="none" stroke="#ececec" stroke-width="1.1" stroke-linejoin="miter"/></g></svg>`,
  bq: `<svg viewBox="0 0 45 45" aria-hidden="true"><g fill="#232329" fill-rule="evenodd" stroke="#111" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g stroke="none"><circle cx="6" cy="12" r="2.75"/><circle cx="14" cy="9" r="2.75"/><circle cx="22.5" cy="8" r="2.75"/><circle cx="31" cy="9" r="2.75"/><circle cx="39" cy="12" r="2.75"/></g><path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" stroke-linecap="butt"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" stroke-linecap="butt"/><path d="M11 38.5a35 35 1 0 0 23 0" fill="none" stroke-linecap="butt"/><path d="M11 29a35 35 1 0 1 23 0m-21.5 2.5h20m-21 3a35 35 1 0 0 22 0m-23 3a35 35 1 0 0 24 0" fill="none" stroke="#ececec"/></g></svg>`,
  bk: `<svg viewBox="0 0 45 45" aria-hidden="true"><g fill="none" fill-rule="evenodd" stroke="#111" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#232329" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#232329"/><path d="M20 8h5" stroke-linejoin="miter"/><path d="M32 29.5s8.5-4 6.03-9.65C34.15 14 25 18 22.5 24.5l.01 2.1-.01-2.1C20 18 9.906 14 6.997 19.85c-2.497 5.65 4.853 9 4.853 9M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" stroke="#ececec"/></g></svg>`,
};

const FILES = 'abcdefgh';

export class ChessBoardUI {
  constructor(boardEl, arrowSvgEl, { onSquareClick, onMoveAttempt }) {
    this.boardEl = boardEl;
    this.arrowSvgEl = arrowSvgEl;
    this.onSquareClick = onSquareClick;
    this.onMoveAttempt = onMoveAttempt;

    this.flipped = false;
    this.state = null;
    this.selected = null;
    this.legalTargets = [];
    this.lastMove = null;
    this.hintArrows = [];
    this.interactive = true;

    // Drag state
    this.dragInfo = null;
    this.dragGhost = null;

    this._buildSquares();
    this._bindEvents();
  }

  _buildSquares() {
    this.boardEl.innerHTML = '';
    this.squares = [];
    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const sq = document.createElement('div');
        sq.className = 'square ' + ((vr + vc) % 2 === 0 ? 'light' : 'dark');
        sq.dataset.vr = vr;
        sq.dataset.vc = vc;
        sq.setAttribute('role', 'button');
        this.boardEl.appendChild(sq);
        this.squares.push(sq);
      }
    }
  }

  _viewToBoard(vr, vc) {
    return this.flipped ? { r: 7 - vr, c: 7 - vc } : { r: vr, c: vc };
  }

  _boardToView(r, c) {
    return this.flipped ? { vr: 7 - r, vc: 7 - c } : { vr: r, vc: c };
  }

  _getSquareFromPoint(clientX, clientY) {
    const rect = this.boardEl.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return null;
    const vc = Math.floor((x / rect.width) * 8);
    const vr = Math.floor((y / rect.height) * 8);
    if (vr < 0 || vr > 7 || vc < 0 || vc > 7) return null;
    return this._viewToBoard(vr, vc);
  }

  _bindEvents() {
    this.boardEl.addEventListener('pointerdown', e => {
      if (!this.interactive || !this.state || e.button !== 0) return;
      const sq = this._getSquareFromPoint(e.clientX, e.clientY);
      if (!sq) return;

      const piece = this.state.board[sq.r][sq.c];
      const isOwnPiece = piece && piece.color === this.state.turn;

      // Always trigger click selection/move logic immediately on pointerdown if targeting a legal destination
      const isTarget = this.legalTargets.some(m => m.to.r === sq.r && m.to.c === sq.c);
      if (this.selected && isTarget) {
        this.onMoveAttempt(this.selected, sq);
        return;
      }

      if (isOwnPiece) {
        this.onSquareClick(sq);
        // Start potential drag
        const sqSize = this.boardEl.getBoundingClientRect().width / 8;
        this.dragInfo = {
          from: sq,
          piece,
          startX: e.clientX,
          startY: e.clientY,
          dragging: false,
          sqSize,
          pointerId: e.pointerId,
        };
        try {
          this.boardEl.setPointerCapture(e.pointerId);
        } catch (_) {}
      } else {
        this.onSquareClick(sq);
      }
    });

    this.boardEl.addEventListener('pointermove', e => {
      if (!this.dragInfo) return;
      const dx = e.clientX - this.dragInfo.startX;
      const dy = e.clientY - this.dragInfo.startY;
      if (!this.dragInfo.dragging && Math.hypot(dx, dy) > 6) {
        this.dragInfo.dragging = true;
        this._spawnDragGhost(this.dragInfo.piece, this.dragInfo.sqSize, e.clientX, e.clientY);
        // Dim source piece while dragging
        const { vr, vc } = this._boardToView(this.dragInfo.from.r, this.dragInfo.from.c);
        const srcEl = this.squares[vr * 8 + vc]?.querySelector('.piece');
        if (srcEl) srcEl.classList.add('dragging-origin');
      }
      if (this.dragInfo.dragging && this.dragGhost) {
        this.dragGhost.style.transform = `translate(${e.clientX - this.dragInfo.sqSize / 2}px, ${e.clientY - this.dragInfo.sqSize / 2}px)`;
      }
    });

    const finishDrag = e => {
      if (!this.dragInfo) return;
      const info = this.dragInfo;
      this.dragInfo = null;
      this._removeDragGhost();

      const { vr, vc } = this._boardToView(info.from.r, info.from.c);
      const srcEl = this.squares[vr * 8 + vc]?.querySelector('.piece');
      if (srcEl) srcEl.classList.remove('dragging-origin');

      if (info.dragging) {
        const dest = this._getSquareFromPoint(e.clientX, e.clientY);
        if (dest && (dest.r !== info.from.r || dest.c !== info.from.c)) {
          this.onMoveAttempt(info.from, dest);
        }
      }
    };

    this.boardEl.addEventListener('pointerup', finishDrag);
    this.boardEl.addEventListener('pointercancel', finishDrag);
  }

  _spawnDragGhost(piece, sqSize, x, y) {
    this._removeDragGhost();
    const ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    ghost.style.width = `${sqSize}px`;
    ghost.style.height = `${sqSize}px`;
    ghost.style.transform = `translate(${x - sqSize / 2}px, ${y - sqSize / 2}px)`;
    ghost.innerHTML = PIECE_SVGS[piece.color + piece.type];
    document.body.appendChild(ghost);
    this.dragGhost = ghost;
  }

  _removeDragGhost() {
    if (this.dragGhost) {
      this.dragGhost.remove();
      this.dragGhost = null;
    }
  }

  setFlipped(flag) {
    this.flipped = Boolean(flag);
    this.render();
  }

  setHints(arrows) {
    this.hintArrows = arrows || [];
    this.renderArrows();
  }

  update({ state, selected, legalTargets, lastMove, interactive = true }) {
    this.state = state;
    this.selected = selected;
    this.legalTargets = legalTargets || [];
    this.lastMove = lastMove || null;
    this.interactive = interactive;
    this.render();
  }

  render() {
    if (!this.state) return;

    const inCheckColor = isKingInCheck(this.state.board, this.state.turn) ? this.state.turn : null;
    const checkedKing = inCheckColor ? findKing(this.state.board, inCheckColor) : null;

    const targetMap = new Map();
    for (const m of this.legalTargets) {
      targetMap.set(`${m.to.r},${m.to.c}`, m);
    }

    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const sqEl = this.squares[vr * 8 + vc];
        const { r, c } = this._viewToBoard(vr, vc);
        const piece = this.state.board[r][c];
        const isLight = (r + c) % 2 === 0;

        sqEl.className = 'square ' + (isLight ? 'light' : 'dark');
        sqEl.setAttribute('aria-label', FILES[c] + (8 - r));

        if (
          this.lastMove &&
          ((this.lastMove.from.r === r && this.lastMove.from.c === c) ||
            (this.lastMove.to.r === r && this.lastMove.to.c === c))
        ) {
          sqEl.classList.add('last-move');
        }

        if (this.selected && this.selected.r === r && this.selected.c === c) {
          sqEl.classList.add('selected');
        }

        if (checkedKing && checkedKing.r === r && checkedKing.c === c) {
          sqEl.classList.add('in-check');
        }

        let html = '';

        // Rank & file coordinates along left and bottom edges
        if (vc === 0) {
          html += `<span class="coord coord-rank">${8 - r}</span>`;
        }
        if (vr === 7) {
          html += `<span class="coord coord-file">${FILES[c]}</span>`;
        }

        // Piece SVG
        if (piece) {
          html += `<div class="piece">${PIECE_SVGS[piece.color + piece.type]}</div>`;
        }

        // Legal move dot / capture ring
        const legalMove = targetMap.get(`${r},${c}`);
        if (legalMove) {
          if (legalMove.captured || piece) {
            html += `<span class="capture-ring"></span>`;
          } else {
            html += `<span class="move-dot"></span>`;
          }
        }

        sqEl.innerHTML = html;
      }
    }

    this.renderArrows();
  }

  renderArrows() {
    if (!this.arrowSvgEl) return;
    if (!this.hintArrows || this.hintArrows.length === 0) {
      this.arrowSvgEl.innerHTML = '';
      return;
    }

    const palette = [
      { fill: 'rgba(16, 185, 129, 0.82)', stroke: 'rgba(6, 95, 70, 0.4)' }, // Primary Coach Green
      { fill: 'rgba(245, 158, 11, 0.72)', stroke: 'rgba(146, 64, 14, 0.35)' }, // Secondary Coach Amber
    ];

    const parts = [];
    this.hintArrows.forEach((arrow, idx) => {
      const p = palette[idx % palette.length];
      const fromV = this._boardToView(arrow.from.r, arrow.from.c);
      const toV = this._boardToView(arrow.to.r, arrow.to.c);

      const x1 = fromV.vc * 100 + 50;
      const y1 = fromV.vr * 100 + 50;
      const x2 = toV.vc * 100 + 50;
      const y2 = toV.vr * 100 + 50;

      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 1) return;

      const ux = dx / len;
      const uy = dy / len;
      const px = -uy;
      const py = ux;

      // Start slightly off center, end slightly before destination center
      const startOff = 18;
      const headLen = 34;
      const headHalf = 22;
      const shaftHalf = 9.5;

      const sx = x1 + ux * startOff;
      const sy = y1 + uy * startOff;
      const ex = x2 - ux * 10;
      const ey = y2 - uy * 10;
      const bx = ex - ux * headLen;
      const by = ey - uy * headLen;

      const pts = [
        [sx + px * shaftHalf, sy + py * shaftHalf],
        [bx + px * shaftHalf, by + py * shaftHalf],
        [bx + px * headHalf, by + py * headHalf],
        [ex, ey],
        [bx - px * headHalf, by - py * headHalf],
        [bx - px * shaftHalf, by - py * shaftHalf],
        [sx - px * shaftHalf, sy - py * shaftHalf],
      ]
        .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
        .join(' ');

      parts.push(`<polygon points="${pts}" fill="${p.fill}" stroke="${p.stroke}" stroke-width="2" stroke-linejoin="round" />`);
    });

    this.arrowSvgEl.innerHTML = parts.join('');
  }
}
