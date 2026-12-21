# Chess — Pure International Chess & AI Coach

A distraction-free, ad-free international chess web app focused on playing and learning through **Coach Mode**. Runs 100% locally in the browser with zero backend and zero accounts required.

Live site: [chess.mrwengkb.com](https://chess.mrwengkb.com)

## Features

- **Coach Mode**:
  - **Live Evaluation Bar** (centipawn readout and forced mate `M#`).
  - **Gentle Blunder Warning**: pauses before the AI replies when a move drops significant advantage (configurable threshold: `1.5`, `2.0`, or `3.0` pawns), offering **Take Back & Retry** or **Play Anyway**.
  - **Visual SVG Hint Arrows**: renders up to 2 recommended moves directly on the board (accurately aligned on normal and flipped boards) paired with concise tactical explanations.
  - **Odds / Handicap Presets**: Standard, Pawn Odds (`f7`/`f2`), Knight Odds, Rook Odds, plus **Custom FEN** position import.
  - **Opening Recognition**: identifies classic openings automatically during play.
- **Adjustable Non-Blocking AI (Web Worker + UCI)**:
  - Runs asynchronously in a Web Worker using the UCI protocol (loads local single-threaded Stockfish WASM from `assets/engine/stockfish.js` if present, with a built-in pure JS Alpha-Beta + Quiescence + MultiPV UCI engine).
  - 5 difficulty tiers: **Beginner Coach**, **Casual**, **Intermediate**, **Advanced**, and **Master / Max**.
- **Complete Chess Rules**:
  - Castling (`O-O`, `O-O-O`), En Passant, Pawn Promotion picker, Check, Checkmate, Stalemate, 50-Move Rule, Threefold Repetition, and Insufficient Material draws.
- **Notation & Review**:
  - Clickable SAN move history replay, one-click **FEN** & **PGN** export, Undo, Flip Board, 3 board themes (*Classic Wood*, *Tournament Green*, *Slate*), synthesized Web Audio sounds, and `localStorage` preference persistence.
