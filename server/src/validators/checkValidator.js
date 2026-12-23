const { isValidObjectId } = require('./common');

function validateCheckId(req) {
  if (!isValidObjectId(req.params.id)) {
    return ['Invalid check ID.'];
  }
  return [];
}

function validateRunCheck(req) {
  const errors = [];
  if (!isValidObjectId(req.params.endpointId)) {
    errors.push('Invalid endpoint ID.');
  }

  const body = req.body || {};
  if (!Object.hasOwn(body, 'newResponse')) {
    errors.push('newResponse is required.');
  }

  return errors;
}

module.exports = { validateCheckId, validateRunCheck };
