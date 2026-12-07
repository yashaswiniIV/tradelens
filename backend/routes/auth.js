const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const User = require('../models/User');
const validate = require('../middleware/validate');

router.post('/register',
  [
    body('name').notEmpty(),
    body('email').isEmail(),
    body('password')
      .isLength({ min: 8 })
      .matches(/^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/)
      .withMessage('Password must be at least 8 characters and include a letter, a number, and a special character'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, email, password } = req.body;
      if (await User.findOne({ email })) return res.status(400).json({ message: 'Email already used' });
      const hash = await bcrypt.hash(password, 10); // password hashing
      const user = await User.create({ name, email, password: hash }); // role is always "user"
      res.status(201).json({ id: user._id, name: user.name, email: user.email });
    } catch (e) { next(e); }
  });

router.post('/login',
  [body('email').isEmail(), body('password').notEmpty()],
  validate,
  async (req, res, next) => {
    try {
      const user = await User.findOne({ email: req.body.email });
      if (!user || !(await bcrypt.compare(req.body.password, user.password)))
        return res.status(401).json({ message: 'Wrong email or password' });
      const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });
      res.json({ token, role: user.role, name: user.name });
    } catch (e) { next(e); }
  });

module.exports = router;
