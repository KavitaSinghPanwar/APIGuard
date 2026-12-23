const express = require('express');
const { register, login, logout, getMe } = require('../controllers/authController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { validateRegister, validateLogin } = require('../validators/authValidator');

const router = express.Router();

router.post('/register', validate(validateRegister), register);
router.post('/login', validate(validateLogin), login);
router.post('/logout', logout);
router.get('/me', auth, getMe);

module.exports = router;
