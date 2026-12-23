const express = require('express');
const {
  getEndpoint,
  updateEndpoint,
  deleteEndpoint,
} = require('../controllers/endpointController');
const { listConsumers, createConsumer } = require('../controllers/consumerController');
const { listChecks, runCheck } = require('../controllers/checkController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  validateEndpointIdParam,
  validateUpdateEndpoint,
} = require('../validators/endpointValidator');
const { validateCreateConsumer } = require('../validators/consumerValidator');
const { validateRunCheck } = require('../validators/checkValidator');

const router = express.Router();

router.use(auth);

router.get('/:id', validate(validateEndpointIdParam('id')), getEndpoint);
router.put('/:id', validate(validateUpdateEndpoint), updateEndpoint);
router.delete('/:id', validate(validateEndpointIdParam('id')), deleteEndpoint);

router.get('/:endpointId/consumers', validate(validateEndpointIdParam('endpointId')), listConsumers);
router.post('/:endpointId/consumers', validate(validateCreateConsumer), createConsumer);

router.get('/:endpointId/checks', validate(validateEndpointIdParam('endpointId')), listChecks);
router.post('/:endpointId/checks', validate(validateRunCheck), runCheck);

module.exports = router;
