const express = require('express');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const { Server } = require('socket.io');
const cors = require('cors');

const db = require('./db');
const { verifyToken } = require('./auth');
const apiRoutes = require('./routes');

const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';
const MAX_MESSAGE_LENGTH = 1000;

// Public channels. Add more here if needed — no DB migration required.
const ROOMS = [
  { id: 'general', name: 'General' },
  { id: 'random', name: 'Random' }
];
const ROOM_IDS = new Set(ROOMS.map((r) => r.id));
const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api', apiRoutes);

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: CLIENT_ORIGIN }
});

// socket.id -> username (only for currently-connected sockets)
const onlineUsers = new Map();

function roomScope(roomId) {
  return `room:${roomId}`;
}

function dmScope(userA, userB) {
  return `dm:${[userA, userB].sort((a, b) => a.localeCompare(b)).join('|')}`;
}

function broadcastOnlineUsers() {
  io.emit('userList', Array.from(new Set(onlineUsers.values())));
}

// ---------- Socket auth middleware (JWT) ----------
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error('AUTH_REQUIRED'));
  try {
    const payload = verifyToken(token);
    socket.data.username = payload.username;
    next();
  } catch {
    next(new Error('AUTH_INVALID'));
  }
});

function personalRoom(user) {
  return `user:${user}`;
}

// Deliver an event to everyone involved in a scope — a public room's socket.io
// room, or (for DMs) the two participants' personal rooms directly, since
// sockets no longer join per-DM rooms explicitly.
function emitToScope(scope, event, data) {
  if (scope.startsWith('dm:')) {
    const [userA, userB] = scope.slice(3).split('|');
    io.to(personalRoom(userA)).to(personalRoom(userB)).emit(event, data);
  } else {
    io.to(scope).emit(event, data);
  }
}

io.on('connection', (socket) => {
  const username = socket.data.username;
  onlineUsers.set(socket.id, username);
  console.log(`${username} connected (${socket.id})`);

  // Auto-join: personal room (so DMs always reach us) + every public room
  // (so unread badges / live updates work even for channels we're not viewing).
  socket.join(personalRoom(username));
  ROOMS.forEach((r) => socket.join(roomScope(r.id)));

  socket.emit('welcome', { username, rooms: ROOMS, reactionEmojis: REACTION_EMOJIS });
  broadcastOnlineUsers();
  socket.broadcast.emit('userJoined', username);

  function resolveScope(payload, actingUser) {
    if (payload.type === 'room' && ROOM_IDS.has(payload.roomId)) {
      return roomScope(payload.roomId);
    }
    if (payload.type === 'dm' && typeof payload.withUser === 'string' && payload.withUser !== actingUser) {
      return dmScope(actingUser, payload.withUser);
    }
    return null;
  }

  // ---------- Fetch history for a room or DM the user has opened ----------
  socket.on('openScope', (payload = {}) => {
    const scope = resolveScope(payload, username);
    if (!scope) return;
    const history = db.getHistory(scope, 100);
    socket.emit('scopeHistory', { scope, messages: history });
  });

  // ---------- Send message (text and/or file, optional reply) ----------
  socket.on('sendMessage', (payload = {}) => {
    const scope = resolveScope(payload, username);
    if (!scope) return;

    const text = typeof payload.text === 'string' ? payload.text.trim() : '';
    const hasFile = payload.file && typeof payload.file.url === 'string';
    if (!hasFile && text.length === 0) return;
    if (text.length > MAX_MESSAGE_LENGTH) return;

    let replyTo = null;
    if (typeof payload.replyTo === 'string') {
      const original = db.getMessage(payload.replyTo);
      if (original && original.scope === scope) replyTo = original.id;
    }

    const message = {
      id: crypto.randomUUID(),
      scope,
      sender: username,
      text: text || null,
      fileUrl: hasFile ? payload.file.url : null,
      fileName: hasFile ? payload.file.name : null,
      fileType: hasFile ? payload.file.type : null,
      replyTo,
      reactions: {},
      readBy: [username],
      createdAt: new Date().toISOString()
    };

    db.saveMessage(message);
    emitToScope(scope, 'newMessage', message);
  });

  // ---------- Reactions ----------
  socket.on('addReaction', ({ messageId, emoji } = {}) => {
    if (typeof messageId !== 'string' || !REACTION_EMOJIS.includes(emoji)) return;
    const message = db.getMessage(messageId);
    if (!message) return;

    const reactions = message.reactions || {};
    const current = new Set(reactions[emoji] || []);
    if (current.has(username)) {
      current.delete(username); // toggle off
    } else {
      current.add(username);
    }
    if (current.size === 0) {
      delete reactions[emoji];
    } else {
      reactions[emoji] = Array.from(current);
    }

    db.setReactions(messageId, reactions);
    emitToScope(message.scope, 'reactionUpdated', { scope: message.scope, messageId, reactions });
  });

  // ---------- Read receipts ----------
  socket.on('markRead', (payload = {}) => {
    const scope = resolveScope(payload, username);
    if (!scope) return;

    const unreadIds = db.getUnreadMessageIdsForUser(scope, username);
    for (const id of unreadIds) {
      const message = db.getMessage(id);
      if (!message) continue;
      const readBy = Array.from(new Set([...(message.readBy || []), username]));
      db.setReadBy(id, readBy);
      emitToScope(scope, 'readReceipt', { scope, messageId: id, readBy });
    }
  });

  // ---------- Typing ----------
  // (uses emitToScope-style targeting but excludes the sender, so build the
  // target set manually for DMs; for rooms socket.to(scope) already excludes self)
  socket.on('typing', (payload = {}) => {
    const scope = resolveScope(payload, username);
    if (!scope) return;
    if (scope.startsWith('dm:')) {
      socket.to(personalRoom(payload.withUser)).emit('userTyping', { scope, username });
    } else {
      socket.to(scope).emit('userTyping', { scope, username });
    }
  });

  socket.on('stopTyping', (payload = {}) => {
    const scope = resolveScope(payload, username);
    if (!scope) return;
    if (scope.startsWith('dm:')) {
      socket.to(personalRoom(payload.withUser)).emit('userStoppedTyping', { scope, username });
    } else {
      socket.to(scope).emit('userStoppedTyping', { scope, username });
    }
  });

  socket.on('disconnect', () => {
    onlineUsers.delete(socket.id);
    // Only announce "left" once no more sockets for this username are online
    if (!Array.from(onlineUsers.values()).includes(username)) {
      socket.broadcast.emit('userLeft', username);
    }
    broadcastOnlineUsers();
    console.log(`${username} disconnected (${socket.id})`);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
