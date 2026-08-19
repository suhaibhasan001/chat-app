const express = require('express');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const db = require('./db');
const { hashPassword, comparePassword, signToken, requireAuth } = require('./auth');

const router = express.Router();

const MAX_USERNAME_LENGTH = 30;
const MIN_PASSWORD_LENGTH = 6;

function isValidUsername(name) {
  return typeof name === 'string' && /^[a-zA-Z0-9_.\- ]{1,30}$/.test(name.trim()) &&
    name.trim().length > 0 && name.trim().length <= MAX_USERNAME_LENGTH;
}

// ---------- Register ----------
router.post('/register', (req, res) => {
  const { username, password } = req.body || {};

  if (!isValidUsername(username)) {
    return res.status(400).json({ error: 'Username must be 1-30 characters (letters, numbers, spaces, _ . -).' });
  }
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
  }

  const trimmed = username.trim();
  if (db.getUserByUsername(trimmed)) {
    return res.status(409).json({ error: 'That username is already taken.' });
  }

  const user = db.createUser(trimmed, hashPassword(password));
  const token = signToken(user.username);
  res.status(201).json({ token, username: user.username });
});

// ---------- Login ----------
router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const user = db.getUserByUsername(username.trim());
  if (!user || !comparePassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  const token = signToken(user.username);
  res.json({ token, username: user.username });
});

// ---------- File upload ----------
const storage = multer.diskStorage({
  destination: path.join(__dirname, 'uploads'),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).slice(0, 10);
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  }
});

const ALLOWED_MIME = /^(image\/(png|jpe?g|gif|webp)|application\/pdf|text\/plain)$/;

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB
  fileFilter: (req, file, cb) => {
    cb(null, ALLOWED_MIME.test(file.mimetype));
  }
});

router.post('/upload', requireAuth, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded, or file type not allowed.' });
  }
  res.status(201).json({
    url: `/uploads/${req.file.filename}`,
    name: req.file.originalname,
    type: req.file.mimetype,
    size: req.file.size
  });
});

module.exports = router;
