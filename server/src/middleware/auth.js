const jwt = require('jsonwebtoken');
const createError = require('../utils/createError');

function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(createError(401, 'Authentication required.'));
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    return next(createError(401, 'Authentication required.'));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.userId;
    return next();
  } catch {
    return next(createError(401, 'Invalid or expired token.'));
  }
}

module.exports = auth;
