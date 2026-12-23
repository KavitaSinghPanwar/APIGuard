const { isNonEmptyString } = require('./common');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateRegister(req) {
  const body = req.body || {};
  const errors = [];

  if (!isNonEmptyString(body.name)) {
    errors.push('Name is required.');
  } else if (body.name.trim().length > 100) {
    errors.push('Name must be 100 characters or fewer.');
  }

  if (!isNonEmptyString(body.email) || !EMAIL_REGEX.test(body.email.trim())) {
    errors.push('A valid email is required.');
  }

  if (typeof body.password !== 'string' || body.password.length < 6) {
    errors.push('Password must be at least 6 characters.');
  } else if (body.password.length > 128) {
    errors.push('Password must be 128 characters or fewer.');
  }

  return errors;
}

function validateLogin(req) {
  const body = req.body || {};
  const errors = [];

  if (!isNonEmptyString(body.email) || !EMAIL_REGEX.test(body.email.trim())) {
    errors.push('A valid email is required.');
  }

  if (typeof body.password !== 'string' || body.password.length === 0) {
    errors.push('Password is required.');
  }

  return errors;
}

module.exports = { validateRegister, validateLogin };
