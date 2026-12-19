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

et terms before redistributing the project or its artwork.
