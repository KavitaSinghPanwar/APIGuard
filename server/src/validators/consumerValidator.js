const { CONSUMER_TYPES } = require('../models/Consumer');
const { isValidObjectId, isNonEmptyString } = require('./common');

function validateUsedFields(usedFields) {
  if (!Array.isArray(usedFields)) {
    return 'usedFields must be an array of field paths.';
  }

  for (const field of usedFields) {
    if (!isNonEmptyString(field)) {
      return 'Each used field path must be a non-empty string.';
    }
    if (field.trim().length > 200) {
      return 'Each used field path must be 200 characters or fewer.';
    }
  }

  return null;
}

function validateConsumerId(req) {
  if (!isValidObjectId(req.params.id)) {
    return ['Invalid consumer ID.'];
  }
  return [];
}

function validateCreateConsumer(req) {
  const errors = [];
  if (!isValidObjectId(req.params.endpointId)) {
    errors.push('Invalid endpoint ID.');
  }

  const body = req.body || {};

  if (!isNonEmptyString(body.name)) {
    errors.push('Consumer name is required.');
  } else if (body.name.trim().length > 100) {
    errors.push('Consumer name must be 100 characters or fewer.');
  }

  if (!CONSUMER_TYPES.includes(body.type)) {
    errors.push(`Type must be one of: ${CONSUMER_TYPES.join(', ')}.`);
  }

  if (body.usedFields !== undefined) {
    const fieldError = validateUsedFields(body.usedFields);
    if (fieldError) errors.push(fieldError);
  }

  return errors;
}

function validateUpdateConsumer(req) {
  const errors = [...validateConsumerId(req)];
  const body = req.body || {};

  if (
    body.name === undefined &&
    body.type === undefined &&
    body.usedFields === undefined
  ) {
    errors.push('Provide at least one field to update.');
    return errors;
  }

  if (body.name !== undefined) {
    if (!isNonEmptyString(body.name)) {
      errors.push('Consumer name cannot be empty.');
    } else if (body.name.trim().length > 100) {
      errors.push('Consumer name must be 100 characters or fewer.');
    }
  }

  if (body.type !== undefined && !CONSUMER_TYPES.includes(body.type)) {
    errors.push(`Type must be one of: ${CONSUMER_TYPES.join(', ')}.`);
  }

  if (body.usedFields !== undefined) {
    const fieldError = validateUsedFields(body.usedFields);
    if (fieldError) errors.push(fieldError);
  }

  return errors;
}

module.exports = {
  validateConsumerId,
  validateCreateConsumer,
  validateUpdateConsumer,
};
