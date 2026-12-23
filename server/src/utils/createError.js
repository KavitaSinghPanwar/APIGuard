function createError(statusCode, message, errors) {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (errors) {
    err.errors = errors;
  }
  return err;
}

module.exports = createError;
