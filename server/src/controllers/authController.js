const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../middleware/asyncHandler');
const createError = require('../utils/createError');

function signToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function formatUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
  };
}

const register = asyncHandler(async (req, res) => {
  const name = req.body.name.trim();
  const email = req.body.email.trim().toLowerCase();
  const { password } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw createError(409, 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, passwordHash });
  const token = signToken(user._id.toString());

  res.status(201).json({ token, user: formatUser(user) });
});

const login = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const { password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw createError(401, 'Invalid email or password.');
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw createError(401, 'Invalid email or password.');
  }

  const token = signToken(user._id.toString());
  res.status(200).json({ token, user: formatUser(user) });
});

const logout = asyncHandler(async (req, res) => {
  res.status(200).json({
    message: 'Logged out successfully. Remove the token on the client.',
  });
});

const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) {
    throw createError(404, 'User not found.');
  }

  res.status(200).json({ user: formatUser(user) });
});

module.exports = { register, login, logout, getMe };
