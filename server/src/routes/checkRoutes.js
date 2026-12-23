const express = require('express');
const { getCheck, approveCheck } = require('../controllers/checkController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { validateCheckId } = require('../validators/checkValidator');

const router = express.Router();

router.use(auth);

router.get('/:id', validate(validateCheckId), getCheck);
router.post('/:id/approve', validate(validateCheckId), approveCheck);

module.exports = router;
