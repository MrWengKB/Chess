// js/engine-client.js — Web Worker UCI Bridge, Difficulty Tiers & Coach Mode Analysis

export const DIFFICULTY_TIERS = {
  beginner: {
    id: 'beginner',
    label: 'Beginner Coach',
    elo: 950,
    description: 'Plays natural moves while leaving tactical chances.',
  },
  casual: {
    id: 'casual',
    label: 'Casual',
    elo: 1400,
    description: 'Sensible openings and basic tactics.',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    elo: 1750,
    description: 'Solid positional and tactical sparring partner.',
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    elo: 2200,
    description: 'Sharp calculation and disciplined endgames.',
  },
  master: {
    id: 'master',
    label: 'Master',
    elo: 2600,
    description: 'Full engine strength.',
  },
};

export class EngineClient {
  constructor() {
    this.worker = null;
    this.ready = false;
    this.engineName = 'PureChess UCI';
    this.isStockfish = false;
    this.queue = Promise.resolve();
    this._currentHandler = null;
  }

  async init() {
    if (this.ready) return { engineName: this.engineName, isStockfish: this.isStockfish };

    this.worker = new Worker('./js/engine-worker.js');
    this.worker.onmessage = e => {
      const line = String(e.data || '').trim();
      if (line.startsWith('id name ')) {
        this.engineName = line.slice(8).trim();
        this.isStockfish = this.engineName.toLowerCase().includes('stockfish');
      }
      if (this._currentHandler) this._currentHandler(line);
    };

    await this._sendAndWait(['uci'], line => line === 'uciok');
    await this._sendAndWait(['isready'], line => line === 'readyok');
    this.ready = true;
    return { engineName: this.engineName, isStockfish: this.isStockfish };
  }

  _enqueue(taskFn) {
    const run = this.queue.then(taskFn, taskFn);
    this.queue = run.catch(() => {});
    return run;
  }

  _sendAndWait(commands, donePredicate, onLine = null) {
    return new Promise(resolve => {
      this._currentHandler = line => {
        if (onLine) onLine(line);
        if (donePredicate(line)) {
          this._currentHandler = null;
          resolve(line);
        }
      };
      for (const cmd of commands) {
        this.worker.postMessage(cmd);
      }
    });
  }

  /**
   * Run a UCI search on `fen` and return MultiPV lines with scores normalized to WHITE's perspective.
   */
  analyze(fen, { depth = 3, movetime = 450, multiPV = 1, limitStrength = false, elo = 1800 } = {}) {
    return this._enqueue(async () => {
      if (!this.ready) await this.init();
      const sideToMove = fen.split(' ')[1] === 'b' ? 'b' : 'w';
      const sign = sideToMove === 'w' ? 1 : -1;

      const linesMap = new Map();
      let bestMove = null;

      const cmds = [
        `setoption name MultiPV value ${multiPV}`,
        `setoption name UCI_LimitStrength value ${limitStrength ? 'true' : 'false'}`,
        `setoption name UCI_Elo value ${elo}`,
        'isready',
      ];
      await this._sendAndWait(cmds, line => line === 'readyok');

      const goCmd = `go depth ${depth} movetime ${movetime}`;
      await this._sendAndWait(
        [`position fen ${fen}`, goCmd],
        line => line.startsWith('bestmove'),
        line => {
          if (line.startsWith('info ') && line.includes(' pv ')) {
            const mpvMatch = line.match(/multipv\s+(\d+)/);
            const mpv = mpvMatch ? parseInt(mpvMatch[1], 10) : 1;
            const cpMatch = line.match(/score\s+cp\s+(-?\d+)/);
            const mateMatch = line.match(/score\s+mate\s+(-?\d+)/);
            const pvMatch = line.match(/\spv\s+(.+)$/);
            if (!pvMatch) return;
            const pvMoves = pvMatch[1].trim().split(/\s+/);
            const move = pvMoves[0];
            const scoreCp = cpMatch ? parseInt(cpMatch[1], 10) * sign : null;
            const scoreMate = mateMatch ? parseInt(mateMatch[1], 10) * sign : null;
            // Also keep side-to-move raw score for MultiPV selection
            const rawCp = cpMatch
              ? parseInt(cpMatch[1], 10)
              : mateMatch
                ? (parseInt(mateMatch[1], 10) > 0 ? 29000 : -29000)
                : 0;
            linesMap.set(mpv, {
              multipv: mpv,
              bestMove: move,
              pv: pvMoves,
              scoreCp,
              scoreMate,
              rawCp,
            });
          } else if (line.startsWith('bestmove ')) {
            bestMove = line.split(/\s+/)[1];
          }
        }
      );

      const lines = Array.from(linesMap.values()).sort((a, b) => a.multipv - b.multipv);
      const top = lines[0] || { scoreCp: 0, scoreMate: null, bestMove, pv: bestMove ? [bestMove] : [] };
      return {
        bestMove: bestMove && bestMove !== '(none)' ? bestMove : top.bestMove || null,
        scoreCp: top.scoreCp,
        scoreMate: top.scoreMate,
        lines,
      };
    });
  }

  /**
   * Choose an AI move tailored to the selected difficulty tier.
   */
  async getAIMove(fen, tierId = 'casual') {
    if (tierId === 'beginner') {
      // Beginner Coach: MultiPV 5 at shallow depth, pick a playable 2nd–4th move within 45–160 cp
      const res = await this.analyze(fen, { depth: 2, movetime: 260, multiPV: 5, limitStrength: true, elo: 950 });
      const lines = res.lines;
      if (lines.length <= 1) return res;
      const topRaw = lines[0].rawCp;
      // Avoid throwing away mate-in-1 if obvious, otherwise pick a softer playable line
      const candidates = lines.slice(1, 5).filter(l => topRaw - l.rawCp <= 180 && l.rawCp > -20000);
      const pool = candidates.length > 0 ? candidates : lines.slice(0, Math.min(3, lines.length));
      const pick = pool[Math.floor(Math.random() * pool.length)];
      return { ...res, bestMove: pick.bestMove };
    }

    if (tierId === 'casual') {
      const res = await this.analyze(fen, { depth: 3, movetime: 360, multiPV: 3, limitStrength: true, elo: 1400 });
      const lines = res.lines;
      if (lines.length > 1 && Math.random() < 0.35) {
        const topRaw = lines[0].rawCp;
        const close = lines.slice(1, 3).filter(l => topRaw - l.rawCp <= 90);
        if (close.length > 0) {
          return { ...res, bestMove: close[0].bestMove };
        }
      }
      return res;
    }

    if (tierId === 'intermediate') {
      return this.analyze(fen, { depth: 3, movetime: 520, multiPV: 1, limitStrength: true, elo: 1750 });
    }

    if (tierId === 'advanced') {
      return this.analyze(fen, { depth: 4, movetime: 750, multiPV: 1, limitStrength: true, elo: 2200 });
    }

    // Master / Max
    return this.analyze(fen, { depth: 5, movetime: 1150, multiPV: 1, limitStrength: false, elo: 2800 });
  }

  /**
   * Coach Mode evaluation (always strong, independent of AI play tier).
   */
  async evaluateForCoach(fen) {
    return this.analyze(fen, { depth: 3, movetime: 420, multiPV: 1, limitStrength: false, elo: 2800 });
  }

  /**
   * Coach Mode hints: top 2 recommended moves from strong analysis.
   */
  async getCoachHints(fen) {
    return this.analyze(fen, { depth: 3, movetime: 520, multiPV: 2, limitStrength: false, elo: 2800 });
  }

  /**
   * Evaluate whether the player's move dropped advantage beyond `thresholdCp`.
   */
  async checkBlunder(evalBefore, fenAfter, moverColor, thresholdCp = 200) {
    const evalAfter = await this.evaluateForCoach(fenAfter);
    const toMoverCp = ev => {
      if (!ev) return 0;
      let whiteCp = ev.scoreCp ?? 0;
      if (ev.scoreMate !== null && ev.scoreMate !== undefined) {
        whiteCp = ev.scoreMate > 0 ? 1500 : -1500;
      }
      return moverColor === 'w' ? whiteCp : -whiteCp;
    };

    const beforeMover = toMoverCp(evalBefore);
    const afterMover = toMoverCp(evalAfter);
    const dropCp = beforeMover - afterMover;

    // Trigger if drop >= threshold AND position wasn't already completely lost (< -800 cp)
    const isBlunder = dropCp >= thresholdCp && beforeMover > -800;

    return {
      isBlunder,
      dropCp: Math.round(dropCp),
      evalAfter,
    };
  }
}
