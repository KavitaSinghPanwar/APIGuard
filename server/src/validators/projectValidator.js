const { isValidObjectId, isNonEmptyString } = require('./common');

function validateProjectId(req) {
  if (!isValidObjectId(req.params.id)) {
    return ['Invalid project ID.'];
  }
  return [];
}

function validateCreateProject(req) {
  const body = req.body || {};
  const errors = [];

  if (!isNonEmptyString(body.name)) {
    errors.push('Project name is required.');
  } else if (body.name.trim().length > 100) {
    errors.push('Project name must be 100 characters or fewer.');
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

function validateUpdateProject(req) {
  const errors = [...validateProjectId(req)];
  const body = req.body || {};

  if (body.name === undefined && body.description === undefined) {
    errors.push('Provide at least one field to update.');
    return errors;
  }

  if (body.name !== undefined) {
    if (!isNonEmptyString(body.name)) {
      errors.push('Project name cannot be empty.');
    } else if (body.name.trim().length > 100) {
      errors.push('Project name must be 100 characters or fewer.');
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
  validateProjectId,
  validateCreateProject,
  validateUpdateProject,
};
