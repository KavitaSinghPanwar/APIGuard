const createError = require('../utils/createError');

function validate(validatorFn) {
  return (req, res, next) => {
    const errors = validatorFn(req);
    if (errors.length > 0) {
      return next(createError(400, 'Validation failed.', errors));
    }
    return next();
  };
}

module.exports = validate;
