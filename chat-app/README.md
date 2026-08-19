# 💬 Chat App

A real-time chat application with accounts, persistence, rooms, DMs, reactions, read receipts, reply-to, and file sharing — built with **React + Vite** on the frontend and **Express + Socket.io + SQLite** on the backend.

## Features

**Chat**
- 🗄️ Message persistence (SQLite) — history survives refreshes and server restarts
- 💌 Private/DM messages — click any online user in the sidebar to open a DM
- 🏠 Multiple channels — General, Random (edit `ROOMS` in `server/index.js` to add more)
- 😄 Message reactions — 👍 ❤️ 😂 😮 😢 🔥, click any message to react
- ✓✓ Read receipts — WhatsApp-style sent/read ticks
- ↩️ Reply-to-message — hover a message and click ↩ to quote-reply
- 📎 Image/file sharing — images preview inline, other files show as a download link

**Auth**
- 🔐 JWT-based signup/login with hashed passwords
- 🔁 Persistent sessions — token lives in `localStorage`, so a refresh doesn't log you out

## Tech stack

| Layer     | Stack |
|-----------|-------|
| Frontend  | React 19, Vite, Tailwind CSS |
| Backend   | Express 5, Socket.io, better-sqlite3 |
| Auth      | JWT (jsonwebtoken), bcryptjs |
| Uploads   | Multer |

## Project structure

```
chat-app/
├── server/   Express + Socket.io + SQLite backend
└── client/   React + Vite frontend
```

## Getting started

### 1. Server

```bash
cd server
npm install
cp .env.example .env   # optional — defaults work fine for local dev
npm run dev
```

Runs on `http://localhost:3001`. A `chat.db` SQLite file and an `uploads/` folder are created automatically on first run (both gitignored).

### 2. Client

```bash
cd client
npm install
cp .env.example .env   # optional — defaults point at localhost:3001
npm run dev
```

Runs on `http://localhost:5173` (Vite's default).

## How it works, briefly

- **Auth**: `POST /api/register` and `POST /api/login` return a JWT, which the client stores in `localStorage` and sends as `socket.handshake.auth.token` on every socket connection. The server verifies it in a Socket.io middleware before allowing any events.
- **Scopes**: every conversation (a room or a DM) is identified by a "scope" string — `room:general` or `dm:alice|bob` (usernames sorted so both participants compute the same key). Messages, reactions, and read receipts are all stored and broadcast per-scope.
- **DM delivery**: each socket auto-joins a personal `user:<username>` room on connect, so DMs reach you live even before you've opened that conversation.
- **File uploads** go through a REST endpoint (`POST /api/upload`, multipart form, JWT-protected) rather than over the socket; the resulting URL is then sent as a normal chat message.

## Known simplifications

- Rooms are a fixed list in `server/index.js`, not user-creatable.
- Read receipts mark "read by anyone else" rather than tracking who specifically has seen each message (the data is there — `readBy` is a full list of usernames — the UI just shows a simple ✓✓).
- No message editing/deleting, and no @mentions.

## License

MIT — feel free to use this as a starting point for your own projects.
