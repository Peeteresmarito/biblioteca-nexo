const jwt = require('jsonwebtoken');

function createAuthMiddleware(secret) {
  return function requireAuth(req, res, next) {
    const header = req.get('authorization') || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ error: 'Se requiere autenticación.' });
    }

    try {
      req.user = jwt.verify(token, secret);
      return next();
    } catch {
      return res.status(401).json({ error: 'El token no es válido o ha caducado.' });
    }
  };
}

module.exports = { createAuthMiddleware };
