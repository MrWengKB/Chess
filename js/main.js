// js/main.js — Application State, Coach Mode Orchestration & UI Bindings

import {
  HANDICAP_PRESETS,
  START_FEN,
  applyMove,
  cloneState,
  createStateFromFEN,
  describeTacticalHint,
  getGameStatus,
  getLegalMoves,
  getMaterialSummary,
  moveToUCI,
  toFEN,
  uciToMove,
} from './rules.js';
import { exportPGN, moveToSAN } from './notation.js';
import { detectOpening } from './openings.js';
import { EngineClient, DIFFICULTY_TIERS } from './engine-client.js';
import { ChessBoardUI, PIECE_SVGS } from './board.js';
import { sound } from './sound.js';

const STORAGE_KEY = 'purechess_prefs_v1';

const DEFAULT_PREFS = {
  mode: 'coach', // 'coach' | 'standard' | 'local'
  theme: 'wood', // 'wood' | 'green' | 'slate'
  sound: true,
  difficulty: 'casual',
  playerSide: 'w', // 'w' | 'b' | 'random'
  handicap: 'standard',
  showEvalBar: true,
  blunderWarning: true,
  blunderThreshold: 200,
};

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch (_) {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch (_) {}
}

class ChessApp {
  constructor() {
    this.prefs = loadPrefs();
    this.engine = new EngineClient();

    // Game state
    this.initialFEN = START_FEN;
    this.state = createStateFromFEN(START_FEN);
    this.history = []; // [{ stateBefore, stateAfter, move, san, uci, color, moveNumber }]
    this.viewIndex = -1; // -1 = live position, 0..history.length-1 = historical ply
    this.humanColor = 'w';
    this.manualResult = null; // { result, label } for resign / draw

    // Interaction state
    this.selected = null;
    this.legalTargets = [];
    this.pendingPromotion = null;
    this.pendingBlunder = null;
    this.aiThinking = false;
    this.generationId = 0; // Guards against stale async AI/coach callbacks

    // Coach state
    this.currentEval = { scoreCp: 0, scoreMate: null };
    this.currentOpening = null;

    this._cacheDOM();
    this.boardUI = new ChessBoardUI(this.dom.board, this.dom.arrowOverlay, {
      onSquareClick: sq => this._handleSquareClick(sq),
      onMoveAttempt: (from, to) => this._handleMoveAttempt(from, to),
    });

    this._applyPrefsToUI();
    this._bindUI();
    this._initEngine();
    this.startNewGame();
  }

  _cacheDOM() {
    const $ = id => document.getElementById(id);
    this.dom = {
      board: $('chessBoard'),
      arrowOverlay: $('arrowOverlay'),
      boardWrap: $('boardWrap'),
      // Header
      modeTabs: document.querySelectorAll('.mode-tab'),
      btnSound: $('btnSound'),
      btnMobileDrawer: $('btnMobileDrawer'),
      btnCloseDrawer: $('btnCloseDrawer'),
      sidePanel: $('sidePanel'),
      drawerBackdrop: $('drawerBackdrop'),
      // Eval Bar
      evalColumn: $('evalColumn'),
      evalFillDesktop: $('evalFillDesktop'),
      evalLabelDesktop: $('evalLabelDesktop'),
      evalStripMobile: $('evalStripMobile'),
      evalFillMobile: $('evalFillMobile'),
      evalLabelMobile: $('evalLabelMobile'),
      // Player bars
      topPlayerName: $('topPlayerName'),
      topPlayerCaptures: $('topPlayerCaptures'),
      topPlayerAdv: $('topPlayerAdv'),
      topTurnDot: $('topTurnDot'),
      bottomPlayerName: $('bottomPlayerName'),
      bottomPlayerCaptures: $('bottomPlayerCaptures'),
      bottomPlayerAdv: $('bottomPlayerAdv'),
      bottomTurnDot: $('bottomTurnDot'),
      // Status & Coach
      statusTitle: $('statusTitle'),
      statusSub: $('statusSub'),
      engineBadge: $('engineBadge'),
      openingPill: $('openingPill'),
      openingName: $('openingName'),
      coachBanner: $('coachBanner'),
      coachBannerText: $('coachBannerText'),
      reviewBanner: $('reviewBanner'),
      btnReturnLive: $('btnReturnLive'),
      // Quick Actions
      btnHint: $('btnHint'),
      btnUndo: $('btnUndo'),
      btnFlip: $('btnFlip'),
      btnNewGame: $('btnNewGame'),
      // Move List
      moveList: $('moveList'),
      btnNavStart: $('btnNavStart'),
      btnNavPrev: $('btnNavPrev'),
      btnNavNext: $('btnNavNext'),
      btnNavEnd: $('btnNavEnd'),
      // Settings
      selectSide: $('selectSide'),
      selectDifficulty: $('selectDifficulty'),
      selectHandicap: $('selectHandicap'),
      themeBtns: document.querySelectorAll('.theme-btn'),
      chkEvalBar: $('chkEvalBar'),
      chkBlunder: $('chkBlunder'),
      selectThreshold: $('selectThreshold'),
      coachSettingsBox: $('coachSettingsBox'),
      aiSettingsBox: $('aiSettingsBox'),
      // Utilities
      btnCopyFEN: $('btnCopyFEN'),
      btnCopyPGN: $('btnCopyPGN'),
      btnLoadFEN: $('btnLoadFEN'),
      btnOfferDraw: $('btnOfferDraw'),
      btnResign: $('btnResign'),
      // Modals
      promoModal: $('promoModal'),
      promoChoices: $('promoChoices'),
      blunderModal: $('blunderModal'),
      blunderDesc: $('blunderDesc'),
      btnBlunderTakeback: $('btnBlunderTakeback'),
      btnBlunderContinue: $('btnBlunderContinue'),
      fenModal: $('fenModal'),
      fenInput: $('fenInput'),
      fenError: $('fenError'),
      btnFenCancel: $('btnFenCancel'),
      btnFenApply: $('btnFenApply'),
      // Toast
      toast: $('toast'),
    };
  }

  _applyPrefsToUI() {
    sound.setEnabled(this.prefs.sound);
    this.dom.btnSound.textContent = this.prefs.sound ? '🔊' : '🔇';
    this.dom.btnSound.setAttribute('aria-pressed', String(this.prefs.sound));

    document.documentElement.dataset.boardTheme = this.prefs.theme;
    this.dom.themeBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.theme === this.prefs.theme);
    });

    this.dom.modeTabs.forEach(tab => {
      const active = tab.dataset.mode === this.prefs.mode;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    this.dom.selectSide.value = this.prefs.playerSide;
    this.dom.selectDifficulty.value = this.prefs.difficulty;
    this.dom.selectHandicap.value = this.prefs.handicap;
    this.dom.chkEvalBar.checked = this.prefs.showEvalBar;
    this.dom.chkBlunder.checked = this.prefs.blunderWarning;
    this.dom.selectThreshold.value = String(this.prefs.blunderThreshold);

    const isLocal = this.prefs.mode === 'local';
    const isCoach = this.prefs.mode === 'coach';
    this.dom.aiSettingsBox.classList.toggle('hidden', isLocal);
    this.dom.coachSettingsBox.classList.toggle('hidden', !isCoach);
    this.dom.btnHint.classList.toggle('hidden', !isCoach && isLocal);

    const showEval = isCoach && this.prefs.showEvalBar;
    this.dom.evalColumn.classList.toggle('hidden', !showEval);
    this.dom.evalStripMobile.classList.toggle('hidden', !showEval);
  }

  _bindUI() {
    this.dom.modeTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const mode = tab.dataset.mode;
        if (mode === this.prefs.mode) return;
        this.prefs.mode = mode;
        savePrefs(this.prefs);
        this._applyPrefsToUI();
        this.startNewGame();
      });
    });

    this.dom.btnSound.addEventListener('click', () => {
      this.prefs.sound = !this.prefs.sound;
      savePrefs(this.prefs);
      this._applyPrefsToUI();
      if (this.prefs.sound) sound.playMove();
    });

    // Mobile drawer
    const openDrawer = () => {
      this.dom.sidePanel.classList.add('open');
      this.dom.drawerBackdrop.classList.add('open');
    };
    const closeDrawer = () => {
      this.dom.sidePanel.classList.remove('open');
      this.dom.drawerBackdrop.classList.remove('open');
    };
    this.dom.btnMobileDrawer.addEventListener('click', openDrawer);
    this.dom.btnCloseDrawer.addEventListener('click', closeDrawer);
    this.dom.drawerBackdrop.addEventListener('click', closeDrawer);

    // Quick actions
    this.dom.btnHint.addEventListener('click', () => this.requestHints());
    this.dom.btnUndo.addEventListener('click', () => this.undoMove());
    this.dom.btnFlip.addEventListener('click', () => {
      this.boardUI.setFlipped(!this.boardUI.flipped);
      this._renderPlayerBars();
    });
    this.dom.btnNewGame.addEventListener('click', () => this.startNewGame());
    this.dom.btnReturnLive.addEventListener('click', () => this.jumpToPly(-1));

    // Move navigation
    this.dom.btnNavStart.addEventListener('click', () => this.jumpToPly(0));
    this.dom.btnNavPrev.addEventListener('click', () => {
      if (this.history.length === 0) return;
      const cur = this.viewIndex === -1 ? this.history.length : this.viewIndex;
      this.jumpToPly(Math.max(0, cur - 1));
    });
    this.dom.btnNavNext.addEventListener('click', () => {
      if (this.viewIndex === -1) return;
      if (this.viewIndex + 1 >= this.history.length) this.jumpToPly(-1);
      else this.jumpToPly(this.viewIndex + 1);
    });
    this.dom.btnNavEnd.addEventListener('click', () => this.jumpToPly(-1));

    // Settings
    this.dom.selectSide.addEventListener('change', e => {
      this.prefs.playerSide = e.target.value;
      savePrefs(this.prefs);
      this.startNewGame();
    });
    this.dom.selectDifficulty.addEventListener('change', e => {
      this.prefs.difficulty = e.target.value;
      savePrefs(this.prefs);
      this._renderPlayerBars();
      this._showToast(`AI set to ${DIFFICULTY_TIERS[this.prefs.difficulty].label}`);
    });
    this.dom.selectHandicap.addEventListener('change', e => {
      this.prefs.handicap = e.target.value;
      savePrefs(this.prefs);
      this.startNewGame();
    });

    this.dom.themeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        this.prefs.theme = btn.dataset.theme;
        savePrefs(this.prefs);
        this._applyPrefsToUI();
      });
    });

    this.dom.chkEvalBar.addEventListener('change', e => {
      this.prefs.showEvalBar = e.target.checked;
      savePrefs(this.prefs);
      this._applyPrefsToUI();
    });
    this.dom.chkBlunder.addEventListener('change', e => {
      this.prefs.blunderWarning = e.target.checked;
      savePrefs(this.prefs);
    });
    this.dom.selectThreshold.addEventListener('change', e => {
      this.prefs.blunderThreshold = parseInt(e.target.value, 10) || 200;
      savePrefs(this.prefs);
    });

    // FEN / PGN / Resign / Draw
    this.dom.btnCopyFEN.addEventListener('click', () => {
      const fen = toFEN(this._getDisplayedState());
      navigator.clipboard?.writeText(fen).then(
        () => this._showToast('FEN copied to clipboard'),
        () => this._showToast(fen)
      );
    });
    this.dom.btnCopyPGN.addEventListener('click', () => {
      const pgn = exportPGN({
        initialFEN: this.initialFEN,
        history: this.history,
        whiteName: this._getSideLabel('w'),
        blackName: this._getSideLabel('b'),
        result: this._getFinalResultCode(),
        openingName: this.currentOpening || '',
      });
      navigator.clipboard?.writeText(pgn).then(
        () => this._showToast('PGN copied to clipboard'),
        () => this._showToast('PGN ready')
      );
    });
    this.dom.btnLoadFEN.addEventListener('click', () => {
      this.dom.fenInput.value = toFEN(this.state);
      this.dom.fenError.textContent = '';
      this.dom.fenModal.classList.remove('hidden');
      this.dom.fenInput.focus();
      this.dom.fenInput.select();
    });
    this.dom.btnFenCancel.addEventListener('click', () => this.dom.fenModal.classList.add('hidden'));
    this.dom.btnFenApply.addEventListener('click', () => {
      const raw = this.dom.fenInput.value.trim();
      try {
        createStateFromFEN(raw);
        this.dom.fenModal.classList.add('hidden');
        this.startNewGame(raw);
        this._showToast('Custom FEN position loaded');
      } catch (err) {
        this.dom.fenError.textContent = err.message;
      }
    });

    this.dom.btnResign.addEventListener('click', () => {
      if (this._isGameOver()) return;
      const loser = this.prefs.mode === 'local' ? this.state.turn : this.humanColor;
      const winner = loser === 'w' ? 'b' : 'w';
      this.manualResult = {
        result: winner === 'w' ? '1-0' : '0-1',
        label: `${loser === 'w' ? 'White' : 'Black'} resigned — ${winner === 'w' ? 'White' : 'Black'} wins`,
      };
      this.generationId++;
      this.aiThinking = false;
      sound.playGameOver();
      this._renderAll();
    });

    this.dom.btnOfferDraw.addEventListener('click', () => {
      if (this._isGameOver()) return;
      this.manualResult = {
        result: '1/2-1/2',
        label: 'Draw by Agreement',
      };
      this.generationId++;
      this.aiThinking = false;
      sound.playGameOver();
      this._renderAll();
    });

    // Blunder modal buttons
    this.dom.btnBlunderTakeback.addEventListener('click', () => {
      this.dom.blunderModal.classList.add('hidden');
      if (!this.pendingBlunder) return;
      this.pendingBlunder = null;
      this._revertLastPly();
      this._showToast('Move taken back — try another idea!');
    });

    this.dom.btnBlunderContinue.addEventListener('click', () => {
      this.dom.blunderModal.classList.add('hidden');
      if (!this.pendingBlunder) return;
      const { evalAfter, gen } = this.pendingBlunder;
      this.pendingBlunder = null;
      if (evalAfter) {
        this.currentEval = evalAfter;
        this._renderEvalBar();
      }
      if (gen === this.generationId && this._isAITurn() && !this._isGameOver()) {
        this._triggerAIMove(gen);
      }
    });

    // Keyboard shortcuts (Left/Right arrow to browse move history)
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') this.dom.btnNavPrev.click();
      if (e.key === 'ArrowRight') this.dom.btnNavNext.click();
      if (e.key === 'f' || e.key === 'F') this.dom.btnFlip.click();
    });
  }

  async _initEngine() {
    try {
      const info = await this.engine.init();
      this.dom.engineBadge.textContent = info.isStockfish ? 'Stockfish WASM' : 'Built-in UCI';
    } catch (_) {
      this.dom.engineBadge.textContent = 'Engine Offline';
    }
  }

  startNewGame(customFEN = null) {
    this.generationId++;
    const gen = this.generationId;
    this.aiThinking = false;
    this.pendingBlunder = null;
    this.pendingPromotion = null;
    this.manualResult = null;
    this.dom.blunderModal.classList.add('hidden');
    this.dom.promoModal.classList.add('hidden');

    if (this.prefs.mode === 'local') {
      this.humanColor = 'w';
    } else if (this.prefs.playerSide === 'random') {
      this.humanColor = Math.random() < 0.5 ? 'w' : 'b';
    } else {
      this.humanColor = this.prefs.playerSide;
    }

    if (customFEN) {
      this.initialFEN = customFEN;
    } else if (this.prefs.mode === 'coach' && HANDICAP_PRESETS[this.prefs.handicap]) {
      const preset = HANDICAP_PRESETS[this.prefs.handicap];
      this.initialFEN = this.humanColor === 'w' ? preset.fenWhite : preset.fenBlack;
    } else {
      this.initialFEN = START_FEN;
    }

    this.state = createStateFromFEN(this.initialFEN);
    this.history = [];
    this.viewIndex = -1;
    this.selected = null;
    this.legalTargets = [];
    this.currentEval = { scoreCp: 0, scoreMate: null };
    this.currentOpening = null;
    this.boardUI.setHints([]);
    this._hideCoachBanner();

    this.boardUI.setFlipped(this.prefs.mode !== 'local' && this.humanColor === 'b');
    this._renderAll();

    // Run initial evaluation in Coach Mode (important for handicap or custom FENs)
    if (this.prefs.mode === 'coach') {
      this._refreshCoachEval(gen);
    }

    if (this._isAITurn() && !this._isGameOver()) {
      this._triggerAIMove(gen);
    }
  }

  _isGameOver() {
    if (this.manualResult) return true;
    return getGameStatus(this.state).over;
  }

  _isAITurn() {
    if (this.prefs.mode === 'local') return false;
    return this.state.turn !== this.humanColor;
  }

  _isHumanInteractive() {
    if (this.viewIndex !== -1) return false;
    if (this._isGameOver()) return false;
    if (this.aiThinking || this.pendingBlunder || this.pendingPromotion) return false;
    if (this.prefs.mode === 'local') return true;
    return this.state.turn === this.humanColor;
  }

  _getDisplayedState() {
    if (this.viewIndex === -1) return this.state;
    if (this.viewIndex === 0) return createStateFromFEN(this.initialFEN);
    return this.history[this.viewIndex - 1].stateAfter;
  }

  _getDisplayedLastMove() {
    if (this.viewIndex === -1) {
      return this.history.length > 0 ? this.history[this.history.length - 1].move : null;
    }
    if (this.viewIndex === 0) return null;
    return this.history[this.viewIndex - 1].move;
  }

  _getSideLabel(color) {
    if (this.prefs.mode === 'local') return color === 'w' ? 'White' : 'Black';
    if (color === this.humanColor) return 'You';
    const tier = DIFFICULTY_TIERS[this.prefs.difficulty] || DIFFICULTY_TIERS.casual;
    return `AI · ${tier.label}`;
  }

  _getFinalResultCode() {
    if (this.manualResult) return this.manualResult.result;
    return getGameStatus(this.state).result;
  }

  _handleSquareClick(sq) {
    if (!this._isHumanInteractive()) return;

    // If clicking a legal target of the currently selected piece, attempt move
    if (this.selected) {
      const match = this.legalTargets.find(m => m.to.r === sq.r && m.to.c === sq.c);
      if (match) {
        this._handleMoveAttempt(this.selected, sq);
        return;
      }
    }

    const piece = this.state.board[sq.r][sq.c];
    if (piece && piece.color === this.state.turn) {
      this.selected = sq;
      this.legalTargets = getLegalMoves(this.state, sq);
    } else {
      this.selected = null;
      this.legalTargets = [];
    }
    this._renderBoard();
  }

  _handleMoveAttempt(from, to) {
    if (!this._isHumanInteractive()) return;
    const candidates = getLegalMoves(this.state, from).filter(m => m.to.r === to.r && m.to.c === to.c);
    if (candidates.length === 0) {
      this.selected = null;
      this.legalTargets = [];
      this._renderBoard();
      return;
    }

    // Check if promotion picker is needed
    if (candidates.length > 1 && candidates[0].promotion) {
      this._openPromotionPicker(candidates);
      return;
    }

    this._commitHumanMove(candidates[0]);
  }

  _openPromotionPicker(candidates) {
    this.pendingPromotion = candidates;
    const color = candidates[0].color;
    this.dom.promoChoices.innerHTML = '';
    for (const promo of ['q', 'r', 'b', 'n']) {
      const move = candidates.find(m => m.promotion === promo);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'promo-btn';
      btn.innerHTML = PIECE_SVGS[color + promo];
      btn.title = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[promo];
      btn.addEventListener('click', () => {
        this.dom.promoModal.classList.add('hidden');
        this.pendingPromotion = null;
        this._commitHumanMove(move);
      });
      this.dom.promoChoices.appendChild(btn);
    }
    this.dom.promoModal.classList.remove('hidden');
  }

  async _commitHumanMove(move) {
    const gen = this.generationId;
    const evalBefore = { ...this.currentEval };
    const moverColor = this.state.turn;

    this._applyMoveToHistory(move);
    this.boardUI.setHints([]);
    this._hideCoachBanner();
    this._renderAll();

    if (this._isGameOver()) {
      sound.playGameOver();
      return;
    }

    // Coach Mode: Blunder check before AI replies
    if (this.prefs.mode === 'coach') {
      const fenAfter = toFEN(this.state);
      if (this.prefs.blunderWarning && this._isAITurn()) {
        this.aiThinking = true;
        this._renderStatus();
        try {
          const check = await this.engine.checkBlunder(
            evalBefore,
            fenAfter,
            moverColor,
            this.prefs.blunderThreshold
          );
          if (gen !== this.generationId) return;
          this.aiThinking = false;

          if (check.isBlunder) {
            sound.playBlunder();
            const pawnsLost = (check.dropCp / 100).toFixed(1);
            this.pendingBlunder = { evalAfter: check.evalAfter, gen };
            this.dom.blunderDesc.textContent = `This move drops about ${pawnsLost} pawns of advantage (or leaves a piece exposed). Would you like to take it back and reconsider?`;
            this.dom.blunderModal.classList.remove('hidden');
            this._renderStatus();
            return;
          }

          if (check.evalAfter) {
            this.currentEval = check.evalAfter;
            this._renderEvalBar();
          }
        } catch (_) {
          this.aiThinking = false;
        }
      } else {
        this._refreshCoachEval(gen);
      }
    }

    if (gen === this.generationId && this._isAITurn() && !this._isGameOver()) {
      this._triggerAIMove(gen);
    }
  }

  async _triggerAIMove(gen) {
    this.aiThinking = true;
    this._renderStatus();
    const fen = toFEN(this.state);

    // Subtle natural pause so the move feels composed rather than instant
    const minDelay = new Promise(r => setTimeout(r, 260));
    try {
      const [res] = await Promise.all([this.engine.getAIMove(fen, this.prefs.difficulty), minDelay]);
      if (gen !== this.generationId) return;
      this.aiThinking = false;

      if (!res.bestMove) {
        this._renderAll();
        return;
      }

      const move = uciToMove(this.state, res.bestMove);
      if (!move) {
        this._renderAll();
        return;
      }

      this._applyMoveToHistory(move);
      this.boardUI.setHints([]);
      this._hideCoachBanner();
      this._renderAll();

      if (this._isGameOver()) {
        sound.playGameOver();
        return;
      }

      if (this.prefs.mode === 'coach') {
        this._refreshCoachEval(gen);
      }
    } catch (_) {
      this.aiThinking = false;
      this._renderAll();
    }
  }

  _applyMoveToHistory(move) {
    const stateBefore = cloneState(this.state);
    const san = moveToSAN(stateBefore, move);
    const uci = moveToUCI(move);
    const stateAfter = applyMove(stateBefore, move);

    this.history.push({
      stateBefore,
      stateAfter,
      move,
      san,
      uci,
      color: stateBefore.turn,
      moveNumber: stateBefore.fullmoveNumber,
    });
    this.state = stateAfter;
    this.viewIndex = -1;
    this.selected = null;
    this.legalTargets = [];

    // Sound effect
    const status = getGameStatus(this.state);
    if (status.over) {
      // handled by caller or playCheck
      if (status.reason === 'checkmate') sound.playCheck();
    } else if (status.inCheck) {
      sound.playCheck();
    } else if (move.promotion) {
      sound.playPromote();
    } else if (move.castle) {
      sound.playCastle();
    } else if (move.captured) {
      sound.playCapture();
    } else {
      sound.playMove();
    }

    // Opening lookup (only from standard starting position)
    if (this.initialFEN === START_FEN) {
      const uciList = this.history.map(h => h.uci);
      this.currentOpening = detectOpening(uciList);
    }
  }

  _revertLastPly() {
    if (this.history.length === 0) return;
    const last = this.history.pop();
    this.state = cloneState(last.stateBefore);
    this.viewIndex = -1;
    this.selected = null;
    this.legalTargets = [];
    this.manualResult = null;
    this.boardUI.setHints([]);
    this._hideCoachBanner();
    if (this.initialFEN === START_FEN) {
      this.currentOpening = detectOpening(this.history.map(h => h.uci));
    }
    this._renderAll();
  }

  undoMove() {
    if (this.history.length === 0) return;
    this.generationId++;
    this.aiThinking = false;
    this.pendingBlunder = null;
    this.dom.blunderModal.classList.add('hidden');

    if (this.prefs.mode === 'local') {
      this._revertLastPly();
    } else {
      // Undo full turn pair if it's currently the human's turn and AI just moved
      if (this.state.turn === this.humanColor && this.history.length >= 2) {
        this._revertLastPly();
        this._revertLastPly();
      } else {
        this._revertLastPly();
      }
      // If after undo it's somehow AI's turn (e.g., player is Black at ply 0), let AI move
      if (this._isAITurn() && !this._isGameOver()) {
        this._triggerAIMove(this.generationId);
      }
    }

    if (this.prefs.mode === 'coach') {
      this._refreshCoachEval(this.generationId);
    }
  }

  jumpToPly(idx) {
    if (idx === -1 || idx >= this.history.length) {
      this.viewIndex = -1;
    } else {
      this.viewIndex = Math.max(0, idx);
    }
    this.selected = null;
    this.legalTargets = [];
    this.boardUI.setHints([]);
    this._renderAll();
  }

  async _refreshCoachEval(gen) {
    try {
      const ev = await this.engine.evaluateForCoach(toFEN(this.state));
      if (gen !== this.generationId) return;
      this.currentEval = ev;
      this._renderEvalBar();
    } catch (_) {}
  }

  async requestHints() {
    if (this._isGameOver() || this.aiThinking) return;
    if (this.viewIndex !== -1) {
      this.jumpToPly(-1);
    }
    const gen = this.generationId;
    this.dom.btnHint.disabled = true;
    this._showCoachBanner('Coach is analyzing the position…');

    try {
      const res = await this.engine.getCoachHints(toFEN(this.state));
      if (gen !== this.generationId) return;
      const arrows = [];
      const summaries = [];

      for (const line of res.lines.slice(0, 2)) {
        const move = uciToMove(this.state, line.bestMove);
        if (!move) continue;
        arrows.push({ from: move.from, to: move.to });
        const san = moveToSAN(this.state, move);
        const tag = describeTacticalHint(this.state, move);
        summaries.push(`${san} (${tag})`);
      }

      if (arrows.length > 0) {
        this.boardUI.setHints(arrows);
        this._showCoachBanner(`Coach suggests: ${summaries.join('  ·  ')}`);
      } else {
        this._hideCoachBanner();
      }
    } catch (_) {
      this._hideCoachBanner();
    } finally {
      this.dom.btnHint.disabled = false;
    }
  }

  _showCoachBanner(text) {
    this.dom.coachBannerText.textContent = text;
    this.dom.coachBanner.classList.remove('hidden');
  }

  _hideCoachBanner() {
    this.dom.coachBanner.classList.add('hidden');
  }

  _showToast(msg) {
    this.dom.toast.textContent = msg;
    this.dom.toast.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.dom.toast.classList.remove('show');
    }, 2200);
  }

  _renderAll() {
    this._renderBoard();
    this._renderStatus();
    this._renderPlayerBars();
    this._renderMoveList();
    this._renderEvalBar();
  }

  _renderBoard() {
    this.boardUI.update({
      state: this._getDisplayedState(),
      selected: this.selected,
      legalTargets: this.legalTargets,
      lastMove: this._getDisplayedLastMove(),
      interactive: this._isHumanInteractive(),
    });
    this.dom.reviewBanner.classList.toggle('hidden', this.viewIndex === -1);
  }

  _renderStatus() {
    const status = getGameStatus(this.state);
    if (this.manualResult) {
      this.dom.statusTitle.textContent = this.manualResult.label;
      this.dom.statusSub.textContent = `Result: ${this.manualResult.result}`;
    } else if (status.over) {
      this.dom.statusTitle.textContent = status.label;
      this.dom.statusSub.textContent = `Result: ${status.result}`;
    } else if (this.aiThinking) {
      this.dom.statusTitle.textContent = 'AI is thinking…';
      this.dom.statusSub.textContent = `${this.state.turn === 'w' ? 'White' : 'Black'} to move`;
    } else if (this.pendingBlunder) {
      this.dom.statusTitle.textContent = 'Coach Pause';
      this.dom.statusSub.textContent = 'Review your last move';
    } else {
      const side = this.state.turn === 'w' ? 'White' : 'Black';
      this.dom.statusTitle.textContent = status.inCheck ? `${side} in Check!` : `${side} to Move`;
      this.dom.statusSub.textContent =
        this.prefs.mode === 'local'
          ? `Move ${this.state.fullmoveNumber} · Pass & Play`
          : this.state.turn === this.humanColor
            ? `Move ${this.state.fullmoveNumber} · Your turn`
            : `Move ${this.state.fullmoveNumber} · AI turn`;
    }

    if (this.currentOpening) {
      this.dom.openingName.textContent = this.currentOpening;
      this.dom.openingPill.classList.remove('hidden');
    } else {
      this.dom.openingPill.classList.add('hidden');
    }
  }

  _renderPlayerBars() {
    const displayed = this._getDisplayedState();
    const mat = getMaterialSummary(displayed.board);
    const topColor = this.boardUI.flipped ? 'w' : 'b';
    const bottomColor = this.boardUI.flipped ? 'b' : 'w';

    const renderCapIcons = (pieces, pieceColor) =>
      pieces.map(t => `<span class="cap-piece">${PIECE_SVGS[pieceColor + t]}</span>`).join('');

    this.dom.topPlayerName.textContent = this._getSideLabel(topColor);
    this.dom.bottomPlayerName.textContent = this._getSideLabel(bottomColor);

    this.dom.topTurnDot.classList.toggle('active', !this._isGameOver() && displayed.turn === topColor);
    this.dom.bottomTurnDot.classList.toggle('active', !this._isGameOver() && displayed.turn === bottomColor);

    const topCaps = topColor === 'w' ? mat.capturedByWhite : mat.capturedByBlack;
    const botCaps = bottomColor === 'w' ? mat.capturedByWhite : mat.capturedByBlack;
    this.dom.topPlayerCaptures.innerHTML = renderCapIcons(topCaps, topColor === 'w' ? 'b' : 'w');
    this.dom.bottomPlayerCaptures.innerHTML = renderCapIcons(botCaps, bottomColor === 'w' ? 'b' : 'w');

    const topAdv = topColor === 'w' ? mat.whiteAdvantage : -mat.whiteAdvantage;
    const botAdv = bottomColor === 'w' ? mat.whiteAdvantage : -mat.whiteAdvantage;
    this.dom.topPlayerAdv.textContent = topAdv > 0 ? `+${topAdv}` : '';
    this.dom.bottomPlayerAdv.textContent = botAdv > 0 ? `+${botAdv}` : '';
  }

  _renderMoveList() {
    if (this.history.length === 0) {
      this.dom.moveList.innerHTML = '<div class="move-empty">No moves yet. Make the first move!</div>';
      return;
    }

    const activePly = this.viewIndex === -1 ? this.history.length : this.viewIndex;
    const rows = [];
    for (let i = 0; i < this.history.length; ) {
      const first = this.history[i];
      if (first.color === 'w') {
        const wEntry = first;
        const bEntry = this.history[i + 1]?.color === 'b' ? this.history[i + 1] : null;
        const wPly = i + 1;
        const bPly = bEntry ? i + 2 : null;
        rows.push(`
          <div class="move-row">
            <span class="move-num">${wEntry.moveNumber}.</span>
            <button type="button" class="move-cell ${activePly === wPly ? 'active' : ''}" data-ply="${wPly}">${wEntry.san}</button>
            ${
              bEntry
                ? `<button type="button" class="move-cell ${activePly === bPly ? 'active' : ''}" data-ply="${bPly}">${bEntry.san}</button>`
                : `<span class="move-cell empty"></span>`
            }
          </div>
        `);
        i += bEntry ? 2 : 1;
      } else {
        // Custom FEN starting with Black to move
        const bPly = i + 1;
        rows.push(`
          <div class="move-row">
            <span class="move-num">${first.moveNumber}.</span>
            <span class="move-cell empty">…</span>
            <button type="button" class="move-cell ${activePly === bPly ? 'active' : ''}" data-ply="${bPly}">${first.san}</button>
          </div>
        `);
        i += 1;
      }
    }

    this.dom.moveList.innerHTML = rows.join('');
    this.dom.moveList.querySelectorAll('.move-cell[data-ply]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ply = parseInt(btn.dataset.ply, 10);
        this.jumpToPly(ply === this.history.length ? -1 : ply);
      });
    });

    if (this.viewIndex === -1) {
      this.dom.moveList.scrollTop = this.dom.moveList.scrollHeight;
    }
  }

  _renderEvalBar() {
    const ev = this.currentEval || { scoreCp: 0, scoreMate: null };
    let whitePct = 50;
    let label = '0.0';

    if (ev.scoreMate !== null && ev.scoreMate !== undefined) {
      whitePct = ev.scoreMate > 0 ? 98 : 2;
      label = `M${Math.abs(ev.scoreMate)}`;
    } else {
      const cp = ev.scoreCp || 0;
      // Smooth logistic curve mapping centipawns to 5%..95%
      whitePct = 50 + 46 * Math.tanh(cp / 450);
      const pawns = cp / 100;
      label = pawns > 0 ? `+${pawns.toFixed(1)}` : pawns.toFixed(1);
    }

    this.dom.evalFillDesktop.style.height = `${whitePct.toFixed(1)}%`;
    this.dom.evalFillMobile.style.width = `${whitePct.toFixed(1)}%`;
    this.dom.evalLabelDesktop.textContent = label;
    this.dom.evalLabelMobile.textContent = `Eval ${label}`;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__chessApp = new ChessApp();
});
