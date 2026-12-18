# AANKIBUKI — Draw It. Guess It. Bangla Style!

A full-stack, real-time Bengali & Banglish multiplayer drawing and guessing web game inspired by Skribbl.io, built with React, TypeScript, Tailwind CSS, HTML5 Canvas, Node.js, Express, Socket.IO, MongoDB/Mongoose, and Redis support.

---

## Key Features

- **Real-Time Multiplayer Rooms**: Instant **Public Matchmaking** (`play_public`) and **Private Rooms** with 6-character codes, shareable invite links (`/?room=CODE`), WhatsApp invite sharing, spectator mode, host controls, kick player, and auto-reconnection (`reconnect_player`) restoring scores + full live canvas strokes.
- **2,274+ Curated Banglish Words (No Bengali Script Default)**: Pre-seeded across all **25 cultural categories** (`Bengali Food`, `Kolkata Special`, `Bengali Culture`, `Bengali Festivals`, `Bengali Slang`, `Famous Places`, `Bengali Movies`, `Historical Personalities`, `Bangladesh`, and more).
- **Zero Repetition & Smart Weighted Rotation Engine**:
  - Strict room-level exclusion (`usedWordIds` + `usedCanonicalKeys`) — **never repeats a word inside a game, even on category exhaustion**.
  - Player-level recent-word history avoidance.
  - Global weighted selection preferring **never-used → cooled-down → lowest usage count**.
- **Online Bengali Word Discovery & Daily Scheduler**:
  - Collects new Bengali/Banglish candidates via public **English Wikipedia**, **Bengali Wikipedia (auto-transliterated to Banglish)**, **Wikidata**, and optional **Gemini AI API**.
  - Discovered words enter a **Pending Admin Approval** queue before going live.
  - Scheduled via `node-cron` (daily discovery + weekly deduplication) and gracefully falls back offline without blocking gameplay.
- **Responsive HTML5 Canvas**: Desktop mouse & mobile/tablet touch support (`PointerEvents`), Pencil, Brush, Flood Fill, Eraser, 18 Bengali palette swatches, 5 brush sizes, Undo, Clear, and PNG export.
- **Quick Mixed Word Choices**: Mixed difficulty offers Medium and Hard words, targeting roughly 25% Hard options (one Hard among the default three choices).
- **Player Chat Bubbles**: The player list briefly shows each player's latest chat, guess, or like/dislike reaction beside their avatar; bubbles clear automatically after three seconds.
- **Quiet Network Recovery**: Socket.IO retries dropped connections and rejoins the player's active room when connectivity returns, without interrupting the game with a reconnect screen.
- **Server-Authoritative Game Security**:
  - Secret words and word choices are never exposed to guessing players in REST payloads or Socket.IO snapshots.
  - Only the active drawer can emit strokes/undo/clear.
  - Drawer cannot leak the secret word in chat; anti-spam & duplicate throttling enabled.
  - Case/whitespace/phonetic Banglish matching (`Fuchka` / `Phuchka` / `Puchka`).
- **Admin Dashboard (`/admin`)**: JWT-authenticated management console for approving pending discovered words, searching/editing/adding/deleting words, managing banned words, tweaking repetition cooldowns, triggering manual discovery, and moderating active rooms.

---

