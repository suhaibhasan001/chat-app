const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'chat.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    scope TEXT NOT NULL,
    sender TEXT NOT NULL,
    text TEXT,
    file_url TEXT,
    file_name TEXT,
    file_type TEXT,
    reply_to TEXT,
    reactions TEXT NOT NULL DEFAULT '{}',
    read_by TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_messages_scope ON messages (scope, created_at);
`);

// ---------- Users ----------
const insertUserStmt = db.prepare(
  `INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)`
);
const getUserByUsernameStmt = db.prepare(`SELECT * FROM users WHERE username = ? COLLATE NOCASE`);

function createUser(username, passwordHash) {
  const info = insertUserStmt.run(username, passwordHash, new Date().toISOString());
  return { id: info.lastInsertRowid, username };
}

function getUserByUsername(username) {
  return getUserByUsernameStmt.get(username);
}

// ---------- Messages ----------
const insertMessageStmt = db.prepare(`
  INSERT INTO messages (id, scope, sender, text, file_url, file_name, file_type, reply_to, reactions, read_by, created_at)
  VALUES (@id, @scope, @sender, @text, @file_url, @file_name, @file_type, @reply_to, @reactions, @read_by, @created_at)
`);

function saveMessage(msg) {
  insertMessageStmt.run({
    id: msg.id,
    scope: msg.scope,
    sender: msg.sender,
    text: msg.text || null,
    file_url: msg.fileUrl || null,
    file_name: msg.fileName || null,
    file_type: msg.fileType || null,
    reply_to: msg.replyTo || null,
    reactions: JSON.stringify(msg.reactions || {}),
    read_by: JSON.stringify(msg.readBy || [msg.sender]),
    created_at: msg.createdAt
  });
  return msg;
}

const getHistoryStmt = db.prepare(`
  SELECT * FROM messages WHERE scope = ? ORDER BY created_at ASC LIMIT ?
`);

function rowToMessage(row) {
  return {
    id: row.id,
    scope: row.scope,
    sender: row.sender,
    text: row.text,
    fileUrl: row.file_url,
    fileName: row.file_name,
    fileType: row.file_type,
    replyTo: row.reply_to,
    reactions: JSON.parse(row.reactions || '{}'),
    readBy: JSON.parse(row.read_by || '[]'),
    createdAt: row.created_at
  };
}

function getHistory(scope, limit = 100) {
  return getHistoryStmt.all(scope, limit).map(rowToMessage);
}

const getMessageStmt = db.prepare(`SELECT * FROM messages WHERE id = ?`);
function getMessage(id) {
  const row = getMessageStmt.get(id);
  return row ? rowToMessage(row) : null;
}

const updateReactionsStmt = db.prepare(`UPDATE messages SET reactions = ? WHERE id = ?`);
function setReactions(id, reactions) {
  updateReactionsStmt.run(JSON.stringify(reactions), id);
}

const updateReadByStmt = db.prepare(`UPDATE messages SET read_by = ? WHERE id = ?`);
function setReadBy(id, readBy) {
  updateReadByStmt.run(JSON.stringify(readBy), id);
}

const getUnreadIdsStmt = db.prepare(`
  SELECT id, read_by FROM messages WHERE scope = ? AND sender != ? ORDER BY created_at ASC
`);
function getUnreadMessageIdsForUser(scope, username) {
  const rows = getUnreadIdsStmt.all(scope, username);
  const unread = [];
  for (const row of rows) {
    const readBy = JSON.parse(row.read_by || '[]');
    if (!readBy.includes(username)) unread.push(row.id);
  }
  return unread;
}

module.exports = {
  createUser,
  getUserByUsername,
  saveMessage,
  getHistory,
  getMessage,
  setReactions,
  setReadBy,
  getUnreadMessageIdsForUser
};
