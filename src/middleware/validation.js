const { validationResult } = require('express-validator');

function validateRequest(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      error: 'Los datos enviados no son válidos.',
      details: errors.array().map(({ path, msg, value }) => ({ field: path, message: msg, value }))
    });
  }
  return next();
}

module.exports = { validateRequest };
