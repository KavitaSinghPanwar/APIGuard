const createError = require('../utils/createError');

function notFound(req, res, next) {
  next(createError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// Express identifies error-handling middleware by its 4 parameters
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      message: 'Request payload is too large.',
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      message: 'Invalid JSON in request body.',
    });
  }

  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      message: 'Validation failed.',
      errors,
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      message: 'Invalid ID format.',
    });
  }

  if (err.code === 11000) {
    return res.status(409).json({
      message: 'A record with that value already exists.',
    });
  }

  const statusCode = err.statusCode || 500;
  const response = {
    message: statusCode >= 500 ? 'Internal server error.' : err.message,
  };

  if (err.errors) {
    response.errors = err.errors;
  }

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error(err);
  }

  return res.status(statusCode).json(response);
}

module.exports = { notFound, errorHandler };
