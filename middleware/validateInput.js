const { validationResult } = require("express-validator");

module.exports = function validateInput(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  const summary = errors.array().map((error) => error.msg).join(" ");
  req.flash("error", summary);
  const referer = req.get("referer") || "";
  const safeTarget = referer.startsWith(`${req.protocol}://${req.get("host")}/`) ? referer : "/admin";
  return res.redirect(safeTarget);
};
