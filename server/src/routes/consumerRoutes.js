const express = require('express');
const { updateConsumer, deleteConsumer } = require('../controllers/consumerController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  validateConsumerId,
  validateUpdateConsumer,
} = require('../validators/consumerValidator');

const router = express.Router();

router.use(auth);

router.put('/:id', validate(validateUpdateConsumer), updateConsumer);
router.delete('/:id', validate(validateConsumerId), deleteConsumer);

module.exports = router;
