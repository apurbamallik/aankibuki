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

## Project Structure

```text
aankibuki/
├── client/                     # React + Vite + Tailwind TypeScript frontend
│   └── src/
│       ├── components/         # GameCanvas, LobbyView, GameRoomView, Avatars, Logo, Modals
│       ├── context/            # Dark/light ThemeContext
│       ├── pages/              # HomePage, AdminPage
│       ├── services/           # Typed REST API, Socket.IO client, Web Audio SFX
│       └── types/              # Client domain interfaces & 25 categories
├── server/                     # Node.js + Express + Socket.IO TypeScript backend
│   ├── src/
│   │   ├── config/             # Environment loader, MongoDB & Redis connections
│   │   ├── data/               # 2,274+ validated Banglish curated seed catalogs
│   │   ├── game/               # GameManager (rooms, turns, hints, scoring, security)
│   │   ├── middleware/         # JWT admin auth guard
│   │   ├── models/             # Mongoose schemas & compound indexes
│   │   ├── repositories/       # Dual-mode DataStore (MongoDB + local JSON fallback)
│   │   ├── routes/             # /api public & /api/admin endpoints
│   │   ├── scheduler/          # node-cron daily discovery & weekly cleanup
│   │   ├── sockets/            # Socket.IO event handlers with Zod validation
│   │   ├── utils/              # Banglish normalization, Levenshtein & masking
│   │   ├── word-discovery/     # Wikipedia/Wikidata/AI discovery & Bengali transliterator
│   │   ├── word-engine/        # Validator & tiered non-repeat WordSelector
│   │   ├── app.ts              # Express + Socket.IO factory
│   │   └── server.ts           # Production/dev server entrypoint
│   └── tests/                  # Vitest unit, API, and Socket.IO E2E tests
├── .env.example
├── render.yaml
├── vercel.json
└── package.json
```

---

## Local Development Setup

### Prerequisites
- **Node.js** `>= 20.0.0` and **npm** `>= 10`
- Optional for persistent cloud storage: **MongoDB** (local or MongoDB Atlas URI) and **Redis** (`REDIS_URL`). If omitted locally, Aankibuki automatically uses a disk-persisted JSON store (`server/src/data/local-store.json`) and in-memory cache.

### Installation

```bash
cd aankibuki
cp .env.example .env
npm install
```

### Useful Workspace Commands

```bash
# Verify curated word database count (>= 2,274 unique words)
npm run seed

# Run both backend API/Socket server (:4000) and Vite client (:5173)
npm run dev

# Run strict TypeScript check across server + client
npm run typecheck

# Run full unit, API, and multi-client Socket.IO E2E tests
npm test

# Build server & client for production
npm run build

# Start compiled production server
npm start

# Run online word discovery CLI once
npm run discover
```

Open `http://localhost:5173` in two browser windows (or a phone on the same LAN) to play live! Access the admin dashboard at `http://localhost:5173/admin` using `ADMIN_USERNAME` / `ADMIN_PASSWORD` from `.env`.

---

## Environment Variables

| Variable | Description | Default |
| --- | --- | --- |
| `PORT` | Backend HTTP + Socket.IO port | `4000` |
| `NODE_ENV` | `development` \| `production` | `development` |
| `CLIENT_URL` | Allowed CORS frontend URL (comma-separated supported) | `http://localhost:5173` |
| `MONGODB_URI` | MongoDB Atlas connection string (empty = local JSON fallback) | `""` |
| `REDIS_URL` | Redis URL for `@socket.io/redis-adapter` horizontal scaling | `""` |
| `ADMIN_USERNAME` | Default superadmin username seeded on startup | `admin` |
| `ADMIN_PASSWORD` | Default superadmin password (change before production!) | `change-me-in-production` |
| `JWT_SECRET` | Secret signing key for `/api/admin` JWT tokens | `dev-secret` |
| `GEMINI_API_KEY` | Optional Gemini API key for extra AI cultural suggestions | `""` |
| `ENABLE_WORD_SCHEDULER` | Enable `node-cron` daily discovery & weekly cleanup (`true`/`false`) | `true` |
| `WORD_COOLDOWN_MINUTES` | Global cooldown before recently used words surface again | `45` |
| `VITE_API_URL` | Frontend env (Vercel) pointing to deployed API origin | `""` (uses Vite proxy/same origin) |
| `VITE_SOCKET_URL` | Frontend env (Vercel) pointing to deployed Socket.IO origin | `""` |

---

## API & Socket.IO Documentation

### Public REST Endpoints
- `GET /api/health` — Server health, Mongo/Redis status, approved word count, online players.
- `GET /api/meta` — Live online count, open public rooms, category word counts.
- `GET /api/words/categories` — All 25 categories with counts and Banglish samples.
- `GET /api/rooms/:code` — Room capacity/status check before joining.
- `GET /api/leaderboard/global` — Top players and recent match history.

### Admin REST Endpoints (`Authorization: Bearer <token>`)
- `POST /api/admin/login` — Exchange admin credentials for a 12h JWT.
- `GET /api/admin/overview` — Live metrics, active rooms, scheduler info, discovery & error logs.
- `GET /api/admin/words` — Filter/search words (`search`, `category`, `difficulty`, `approvalStatus`, `limit`, `offset`).
- `POST /api/admin/words` — Add a new Banglish word with alternative spellings.
- `PATCH /api/admin/words/:wordId` — Edit word or approve/reject/enable/disable.
- `POST /api/admin/words/bulk-action` — Bulk approve, reject, enable, disable, or delete.
- `DELETE /api/admin/words/:wordId` — Remove a word.
- `POST /api/admin/words/deduplicate` — Merge phonetic duplicates.
- `POST /api/admin/discovery/trigger` — Manually run Wikipedia/Wikidata discovery immediately.
- `GET/PUT /api/admin/settings` — Configure no-repeat & cooldown rules.
- `GET/POST/DELETE /api/admin/banned-words` — Manage profanity / blocked words.
- `GET/DELETE /api/admin/rooms/:roomCode` — Inspect or close active rooms.

### Socket.IO Events
- **Client → Server**: `create_room`, `join_room`, `play_public`, `leave_room`, `player_ready`, `start_game`, `select_word`, `draw_stroke`, `undo_stroke`, `clear_canvas`, `submit_guess`, `send_chat_message`, `update_settings`, `kick_player`, `reconnect_player`, `play_again`, `send_reaction`.
- **Server → Client**: `room_created`, `room_updated`, `player_joined`, `player_left`, `game_started`, `word_choices` *(drawer only)*, `drawer_secret_word` *(drawer only)*, `round_started`, `drawing_update`, `correct_guess`, `timer_update`, `hint_update`, `round_ended`, `leaderboard_update`, `game_finished`, `chat_message`, `emoji_reaction`, `kicked`, `error_event`.

---

## Production Deployment Guide

### Option A — 1-Click All-in-One Deploy (Render / Railway / Docker)
Render (`render.yaml`), Railway (`railway.toml`), and Docker (`Dockerfile`) all build **both** the Vite frontend (`client/dist`) and Express + Socket.IO server (`server/dist`) from the repository root and serve everything from one HTTPS URL (built-in `node:sqlite`, zero extra config required).

1. **Render Blueprint**: Deploy directly via `https://render.com/deploy?repo=https://github.com/apurbamallik/aankibuki` (or connect repo with root directory empty, Build Command `npm install --include=dev && npm run build`, Start Command `npm run start`, Health Check `/api/health`).
2. **Railway / Docker / Fly**: Uses `railway.toml` or `Dockerfile` (`NODE_VERSION 22.14.0`).

### Option B — Split Deploy (Vercel Frontend + Render/Node Backend)
Vercel serves static files cleanly via `vercel.json`, while real-time Socket.IO rooms require a persistent Node server:

1. Deploy the backend via Option A (Render / Railway / Docker) and copy its public `https://...` URL.
2. In **Vercel → Project Settings → Environment Variables**, add:
   - `VITE_API_URL=https://your-render-service.onrender.com`
   - `VITE_SOCKET_URL=https://your-render-service.onrender.com`
   *(Or open the Vercel site and paste your backend URL inside the **Connect Multiplayer Server** popup — no rebuild required.)*
3. *(Optional cloud DB scaling)* Add `MONGODB_URI` / `REDIS_URL` if running multiple instances.

---

## Troubleshooting

- **Ports already in use (`EADDRINUSE`)**: Change `PORT` in `.env` or close other apps on `:4000`/`:5173`.
- **CORS or WebSocket blocked in production**: Confirm `CLIENT_URL` on Render matches the exact Vercel `https://...` origin (no trailing slash).
- **MongoDB timeout during offline testing**: Leave `MONGODB_URI` empty in local `.env` to use the built-in `local-store.json` persistent repository cleanly.
- **Zero-downtime health verification**: Hit `GET /api/health` and confirm `approvedWordCount >= 2274` and `status: "ok"`.
