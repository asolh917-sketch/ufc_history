module.exports = function requireAdmin(req, res, next) {
  if (
    req.isAuthenticated &&
    req.isAuthenticated() &&
    req.accountType === "admin" &&
    req.user &&
    req.user.active !== false
  ) {
    return next();
  }

  req.flash("error", "Please sign in with an archive administrator account.");
  return res.redirect("/admin/login");
};
