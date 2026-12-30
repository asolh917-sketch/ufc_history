const { validationResult } = require("express-validator");

module.exports = function validateApiInput(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  return res.status(400).json({
    error: "Request validation failed.",
    details: errors.array().map((item) => ({ field: item.path, message: item.msg }))
  });
};
