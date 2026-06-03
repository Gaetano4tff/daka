const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const store = require('./store');

const SALT_ROUNDS = 10;

// Password hashing
function hashPassword(password) {
  return bcrypt.hashSync(password, SALT_ROUNDS);
}

function comparePassword(password, hash) {
  return bcrypt.compareSync(password, hash);
}

// Generate token & store mapping
function generateToken(uid) {
  const token = uuidv4();
  const tokens = store.getTokens();
  tokens[token] = uid;
  store.saveTokens(tokens);
  return token;
}

function getUidFromToken(token) {
  const tokens = store.getTokens();
  return tokens[token] || null;
}

function removeToken(token) {
  const tokens = store.getTokens();
  delete tokens[token];
  store.saveTokens(tokens);
}

// Express middleware: require auth
function requireAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: '未登录，请先登录' });
  }
  const token = authHeader.split(' ')[1];
  const uid = getUidFromToken(token);
  if (!uid) {
    return res.status(401).json({ error: '登录已过期，请重新登录' });
  }
  req.uid = uid;
  req.token = token;
  next();
}

module.exports = { hashPassword, comparePassword, generateToken, getUidFromToken, removeToken, requireAuth };
