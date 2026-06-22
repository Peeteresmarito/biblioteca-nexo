const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const { validateRequest } = require('../middleware/validation');

function createAuthRouter({ db, jwtSecret }) {
  const router = express.Router();

  router.post('/login', [
    body('username').trim().notEmpty().withMessage('El usuario es obligatorio.'),
    body('password').isLength({ min: 8 }).withMessage('La contraseña debe tener al menos 8 caracteres.'),
    validateRequest
  ], (req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(req.body.username);
    if (!user || !bcrypt.compareSync(req.body.password, user.password_hash)) {
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
    }

    const token = jwt.sign(
      { sub: user.id, username: user.username },
      jwtSecret,
      { expiresIn: '4h' }
    );

    return res.json({ token, user: { id: user.id, username: user.username }, expiresIn: 14400 });
  });

  return router;
}

module.exports = { createAuthRouter };
