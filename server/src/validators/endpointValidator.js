const { HTTP_METHODS } = require('../models/Endpoint');
const { isValidObjectId, isNonEmptyString } = require('./common');

function validateEndpointIdParam(paramName) {
  return (req) => {
    if (!isValidObjectId(req.params[paramName])) {
      return [`Invalid ${paramName}.`];
    }
    return [];
  };
}

function validateCreateEndpoint(req) {
  const errors = [];
  if (!isValidObjectId(req.params.projectId)) {
    errors.push('Invalid project ID.');
  }

  const body = req.body || {};
  const method = typeof body.method === 'string' ? body.method.toUpperCase() : '';
  if (!HTTP_METHODS.includes(method)) {
    errors.push(`Method must be one of: ${HTTP_METHODS.join(', ')}.`);
  }

  if (!isNonEmptyString(body.path) || !body.path.trim().startsWith('/')) {
    errors.push('Path is required and must start with "/".');
  } else if (body.path.trim().length > 200) {
    errors.push('Path must be 200 characters or fewer.');
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string') {
      errors.push('Description must be a string.');
    } else if (body.description.length > 500) {
      errors.push('Description must be 500 characters or fewer.');
    }
  }

  return errors;
}

function validateUpdateEndpoint(req) {
  const errors = [];
  if (!isValidObjectId(req.params.id)) {
    errors.push('Invalid endpoint ID.');
  }

  const body = req.body || {};
  const hasAnyField =
    body.method !== undefined ||
    body.path !== undefined ||
    body.description !== undefined ||
    Object.hasOwn(body, 'baselineResponse');

  if (!hasAnyField) {
    errors.push('Provide at least one field to update.');
    return errors;
  }

  if (body.method !== undefined) {
    const method = typeof body.method === 'string' ? body.method.toUpperCase() : '';
    if (!HTTP_METHODS.includes(method)) {
      errors.push(`Method must be one of: ${HTTP_METHODS.join(', ')}.`);
    }
  }

  if (body.path !== undefined) {
    if (!isNonEmptyString(body.path) || !body.path.trim().startsWith('/')) {
      errors.push('Path must start with "/".');
    } else if (body.path.trim().length > 200) {
      errors.push('Path must be 200 characters or fewer.');
    }
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string') {
      errors.push('Description must be a string.');
    } else if (body.description.length > 500) {
      errors.push('Description must be 500 characters or fewer.');
    }
  }

  return errors;
}

module.exports = {
  validateEndpointIdParam,
  validateCreateEndpoint,
  validateUpdateEndpoint,
};
