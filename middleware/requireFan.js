module.exports = function requireFan(req, res, next) {
  if (
    req.isAuthenticated &&
    req.isAuthenticated() &&
    req.accountType === "fan" &&
    req.user &&
    req.user.status === "active"
  ) {
    return next();
  }

  req.flash("error", "Please sign in with an active fan account.");
  return res.redirect("/login");
};
