# Aankibuki

**Draw it. Guess it. Bangla style.** Aankibuki is a real-time multiplayer drawing and word-guessing game with Bangla and Banglish prompts, public matchmaking, private rooms, and responsive desktop and mobile play.

## Game overview

- Create a private room by default, then switch it to public or private from the room controls. Public rooms can be found through **Play Public Adda**; private rooms use a shareable room code or invite link.
- Players take turns choosing a prompt and drawing it on a shared canvas. Other players guess in chat. The drawer can chat but cannot submit guesses for their own prompt.
- Guessing awards points, with more points for earlier correct guesses. Wrong guesses do not subtract points. Drawing likes and dislikes are shared as room reactions.
- Prompts come from curated Banglish catalogs and are selected by difficulty, region, category, player history, and recent usage. Options already offered in a room are deprioritized for later turns. The server also avoids its 300 most recently used prompts while other choices are available. Reuse can happen when the eligible pool runs short.
- Mixed difficulty offers medium and hard prompts. Prompts longer than 15 characters can be offered as a rare long prompt; the current chance is 30% at the configured long-word opportunity.
- The canvas supports pen, brush, fill, eraser, color and size controls, undo, and clear. Chat and guesses appear live; mobile chat scrolling stays inside its panel.
- Socket reconnect attempts restore a player's room session when possible. Room state, drawing updates, scoring, and word choice are controlled by the server.

## Technology

| Area | Technology |
| --- | --- |
| Web client | React 18, TypeScript, Vite, Tailwind CSS |
| Drawing | HTML Canvas and Pointer Events |
| Live communication | Socket.IO client and server |
| API server | Node.js, TypeScript, Express |
| Persistent data | MongoDB with Mongoose when configured; SQLite/local persistence fallback |
| Optional scale-out | Redis Socket.IO adapter |
| Validation and scheduling | Zod and node-cron |
| Deployment | Vercel for the Vite client; Render for the Node server |

## Architecture

```text
Browser (React/Vite)
  ├─ REST ───────────────> Express routes ──> DataStore ──> MongoDB or local persistence
  └─ Socket.IO ──────────> Socket handlers ─> GameManager ─> WordSelector / DataStore
                                                   └───────> room events to players

Vercel serves the built client. The client connects to the Node server hosted on Render.
Redis is optional and can coordinate Socket.IO across multiple server instances.
```

### Client

`client/src/App.tsx` manages app and room connection state. Components in `client/src/components` render the lobby, game room, canvas, chat, and settings. `client/src/services` contains the API, Socket.IO, and sound clients. The app uses the configured backend URL (`VITE_API_URL`) or its production default.

### Server

- `server/src/server.ts` initializes persistence, loads the curated catalog, starts scheduled discovery, and listens for HTTP and Socket.IO connections.
- `server/src/routes` provides public and admin HTTP APIs.
- `server/src/sockets` validates and dispatches live room events.
- `server/src/game/GameManager.ts` owns room lifecycle, turns, drawing permissions, scoring, reactions, and snapshots.
- `server/src/word-engine` validates prompts and selects choices with room, player, and global recency preferences.
- `server/src/repositories/dataStore.ts` provides the application data interface and persistence operations.
- `server/src/data/catalog*.ts` contains the curated prompt catalogs; `seedCatalog.ts` validates and combines them.

The server keeps secret prompts and unchosen options out of public room snapshots. Only the active drawer receives the selected prompt and can draw or undo.

## Local development

Requirements: Node.js 20 or newer and npm.

```bash
npm install
npm run dev
```

The root development command starts both the client and server. The client development server uses Vite; the server defaults to port `4000`. Set `VITE_API_URL` in the client environment if the backend is hosted at a different URL.

Useful commands:

```bash
npm run build       # Build server and client
npm run typecheck   # Type-check both workspaces
npm run seed        # Report the combined curated catalog and duplicate/invalid counts
npm test            # Run server tests
```

## Configuration

Configure environment variables in the deployment provider or a local `.env` file. Do not commit `.env` files, database connection strings, signing secrets, access tokens, or admin credentials.

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port supplied by the host (defaults to `4000` locally). |
| `NODE_ENV` | Runtime mode. |
| `CLIENT_URL` | Allowed client origin(s) for cross-origin access. |
| `VITE_API_URL` | Client-side base URL for the Node API and Socket.IO server. |
| `MONGODB_URI` | Optional MongoDB connection string. Keep it in the host's secret environment settings. |
| `REDIS_URL` | Optional Redis connection string for multi-instance Socket.IO. |
| `JWT_SECRET` | Secret used to sign admin sessions. Set a private, random value in production. |
| `ADMIN_USERNAME` | Initial admin username. |
| `ADMIN_PASSWORD` | Initial admin password. Set a private value in the host; never publish it. |
| `GEMINI_API_KEY`, `OPENAI_API_KEY` | Optional keys for word discovery integrations. |
| `ENABLE_WORD_SCHEDULER` | Enables or disables scheduled word discovery and maintenance. |
| `WORD_COOLDOWN_MINUTES` | Configurable word cooldown value used by the word engine. |

Without MongoDB configured, the server uses its local persistence fallback. Local or ephemeral host storage may not be shared between instances and may not survive redeploys unless the host provides a persistent disk. MongoDB is recommended when persistent shared production data is required. Redis is optional for a single server instance.

## Deployment

### Vercel client

The repository's `vercel.json` builds the Vite client workspace and publishes `client/dist`. Set `VITE_API_URL` to the public Render server URL in Vercel's project environment settings, then deploy the client.

### Render server

`render.yaml` describes the Node web service, its build/start commands, health endpoint, and commit-triggered deployment. Set private environment values such as `MONGODB_URI`, `JWT_SECRET`, and admin credentials in Render's environment settings. The service health endpoint is `/api/health`.

The client and server deploy independently. After server changes, confirm that Render deployed the latest commit and inspect `/api/health`; a successful Git push alone does not prove that the live server has updated.

## Safety and data

- Keep all secrets in environment-variable stores; do not add real secret values to this document or source control.
- Admin APIs require authentication. Avoid exposing admin credentials in client code or logs.
- Prompt discoveries can be reviewed through the admin tools before approval.
- Review `LICENSE` and third-party asset terms before redistributing the project or its artwork.
