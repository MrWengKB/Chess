# Chess (Pure International Chess & AI Coach) — Game Design Document (GDD)

> **GitHub Repository**: `MrWengKB/Chess`  
> **Tech Stack**: Pure static frontend (HTML / CSS / JavaScript + Web Worker + Stockfish WASM / lightweight JS fallback)  
> **Deployment Target**: GitHub Pages (`mrwengkb.github.io/Chess`) or static hosting (`chess.mrwengkb.com`) — zero backend, zero ads, runs locally in the browser

---

## 1. Product Vision & Core Goals

Most chess apps and websites are cluttered with ads, upsells, locked game reviews, and noisy UI elements. When playing against AI, engines typically feel either artificially random or overwhelmingly crushing, without acting as a patient coach.

**Chess** is built to be a **distraction-free, ad-free, pure web chess app** focused on **playing and learning through Coach Mode**:
* **Pure Experience**: Open and play immediately. Zero ads, zero popups, zero accounts required; responsive across desktop, tablet, and mobile.
* **Human-Like, Adjustable AI**: Powered by **Stockfish WASM** (with pure JS UCI fallback) with fine-grained strength limits and `MultiPV` sampling so games feel natural rather than robotic.
* **Real-Time Coach Mode**: Goes beyond post-game analysis by providing a live **evaluation bar**, **gentle blunder warnings**, **odds/handicap setups**, **visual SVG arrows**, and **opening name hints**.

---

## 2. Core Features & Gameplay

### 2.1 Game Modes
1. **Standard Play**
   * Choose White, Black, or Random.
   * Preset AI difficulty tiers (Beginner Coach, Casual, Intermediate, Advanced, Master).
2. **Coach Mode** — *Core Highlight*
   * **Odds / Handicap Presets**: Start standard or with classic training handicaps via FEN:
     * Pawn odds (remove `f7` or `f2` pawn)
     * Knight odds (remove a knight)
     * Rook odds (remove a rook)
     * **Custom FEN / Position Import**: Load any endgame, tactic, or opening position to practice.
   * **Live Evaluation Bar**: Minimal vertical bar (desktop) or horizontal strip (mobile) showing White/Black advantage (e.g., `+1.2`, `-3.5`, or `M3` for forced mate).
   * **Blunder Warning (Gentle Second Chance)**:
     * After the player moves, the background engine runs a quick check.
     * If the move drops the evaluation significantly (default threshold: `>= 2.0` pawns / `200 cp`, configurable), the AI **holds its reply** and shows a lightweight prompt:
       > *"This move drops significant advantage (or hangs a piece). Would you like to take it back and reconsider?"*
     * Actions: **Take Back & Retry** or **Play Anyway**.
   * **Visual Hints (SVG Arrows)**:
     * Clicking **Hint** draws 1–2 semi-transparent SVG arrows on the board showing recommended moves, paired with a brief tactical tag (e.g., *"Develop piece"*, *"Defend hanging knight"*, *"Create fork threat"*).
   * **Opening Recognition**:
     * During the opening phase, subtly display the name of the current opening (e.g., *Italian Game*, *Sicilian Defense: Najdorf*, *Queen's Gambit Declined*) using a lightweight local opening lookup table.
3. **Pass & Play (Local 2-Player)**
   * Play locally with a friend on the same device with full rule enforcement.

### 2.2 Utility & Review Features
* **Undo / Takeback** (1 ply or full turn pair), **Flip Board**, **New Game**, **Resign / Offer Draw**.
* **Move List (SAN)**: Clean side panel recording Standard Algebraic Notation (`1. e4 e5 2. Nf3 Nc6...`). Clicking any move jumps the board to that exact historical position.
* **FEN & PGN Import / Export**: One-click copy for current FEN or full PGN game record.

---

## 3. AI Engine Architecture & Strength Control

To keep the main thread silky smooth with zero UI freezes, all engine computation runs asynchronously inside a **Web Worker**.

### 3.1 Primary Engine: Stockfish WASM (UCI Protocol)
Loaded in `js/engine-worker.js` via standard UCI commands:

| Difficulty Tier | Implementation Strategy | Expected Feel |
| :--- | :--- | :--- |
| **Beginner Coach** | `MultiPV 5` + shallow depth (`depth 4–6`); pick a playable 2nd–4th best move within `~50–150 cp` | Avoids absurd random blunders while leaving realistic tactical chances |
| **Casual** | `UCI_LimitStrength = true`, `UCI_Elo = 1320–1500` (or `Skill Level 2–5`) | Plays sensible openings and basic tactics, misses deeper combinations |
| **Intermediate** | `UCI_LimitStrength = true`, `UCI_Elo = 1600–1900` (or `depth 6–8`) | Solid positional and tactical sparring partner |
| **Advanced** | `UCI_LimitStrength = true`, `UCI_Elo = 2000–2400` (or `movetime 500–800`) | Sharp calculation and disciplined endgames |
| **Master / Max** | `UCI_LimitStrength = false`, `movetime 1000–2000` | Full Stockfish strength for serious games and accurate evaluation |

* **Dual-Track Coach Logic**:
  * **Playing Move**: Follows the player's selected difficulty (`MultiPV` sampling or Elo limit).
  * **Coach Evaluation**: Blunder detection and Hint arrows always query a stronger/cleaner evaluation in the background so advice stays trustworthy.

### 3.2 Lightweight Fallback Engine
* Pure JS UCI-compliant Alpha-Beta + Quiescence + Piece-Square Table + MultiPV engine so the board, Coach Mode, and AI work cleanly offline or when Stockfish WASM assets are unavailable.

---

## 4. Complete Chess Rules Checklist

Implemented cleanly in `js/rules.js`:
1. **Standard Moves**: Pawn, Knight, Bishop, Rook, Queen, King movement and blocking rules.
2. **Special Moves**:
   * **Castling** (Kingside `O-O` and Queenside `O-O-O`): king and rook unmoved, empty path, king not currently in check, does not pass through or land on an attacked square.
   * **En Passant**: accurate single-turn capture eligibility and removal of the captured pawn.
   * **Pawn Promotion**: interactive promotion picker UI (Queen, Rook, Bishop, Knight).
3. **Check, Checkmate & Draw Rules**:
   * Illegal moves leaving one's own king in check are strictly blocked.
   * **Checkmate** vs. **Stalemate**.
   * **Fifty-move rule** (halfmove clock tracking).
   * **Threefold repetition** detection (via position hash / simplified FEN).
   * **Insufficient material** draw (e.g., K vs K, K+B vs K, K+N vs K, K+B vs K+B same color).

---

## 5. UI / UX & Visual Design

* **Aesthetic**: Calm, high-contrast minimalist board inspired by classic wooden/tournament chessboards.
  * Board palette options:
    * *Classic Wood* (`#F0D9B5` / `#B58863`)
    * *Tournament Green* (`#EEEED2` / `#769656`)
    * *Slate / Paper* (`#E2E8F0` / `#64748B`)
  * Pieces: Crisp, scalable **SVG chess pieces** (zero blur on Retina/high-DPI screens).
  * Clear visual feedback: selected square highlight, **legal move dots / capture rings**, **last move highlight**, **red check glow on king**, and click-to-move + drag-and-drop support.
* **Responsive Layout**:
  * **Desktop**: Narrow eval bar + large centered square board + right control panel (mode, difficulty, coach toggles, move list, Hint/Undo/Flip).
  * **Mobile / Tablet**: Full-width board at top, compact eval strip, quick action bar below, collapsible drawer for move list and settings.
* **Audio (toggleable)**: Synthesized Web Audio API wooden thud (move), crisp click (capture), subtle chime (check/castle/game over).

---

## 6. Project Structure

```text
Chess/
├── index.html          # Entry point and responsive layout
├── style.css           # Board, themes, pieces, eval bar, and modals
├── gdd.md              # This design document
├── README.md           # Project overview and usage
├── favicon.svg         # Vector favicon (slanted Knight on B&W chessboard)
├── favicon.png         # 192x192 PNG favicon
├── favicon-32.png      # 32x32 PNG favicon
├── apple-touch-icon.png# 180x180 Apple touch icon
├── favicon.ico         # Multi-size ICO favicon
├── assets/
│   └── engine/         # Optional Stockfish WASM (.wasm / .js) placed here
└── js/
    ├── main.js         # App entry, state management, and UI bindings
    ├── board.js        # Board rendering, drag/click input, SVG pieces & arrows
    ├── rules.js        # Legal move gen, castling, en passant, promotion, draws, FEN
    ├── notation.js     # SAN move notation, PGN export, move history navigation
    ├── openings.js     # Lightweight opening name lookup dictionary
    ├── engine-client.js# Web Worker bridge, UCI commands, Coach Mode logic
    ├── engine-worker.js# Web Worker hosting Stockfish WASM (with JS UCI fallback)
    └── sound.js        # Web Audio API sound effects
```
