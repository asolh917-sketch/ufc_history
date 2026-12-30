module.exports = function requireUser(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated() && req.user && req.user.active !== false && req.user.role === "fan") return next();
  req.flash("error", "Please sign in with your fan account to continue.");
  return res.redirect("/login");
};
