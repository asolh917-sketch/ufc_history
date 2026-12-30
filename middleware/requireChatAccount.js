module.exports = function requireChatAccount(req, res, next) {
  const authenticated = Boolean(req.isAuthenticated && req.isAuthenticated());
  if (!authenticated || !req.user) {
    req.flash("error", "Sign in with an active fan account to join the community.");
    return res.redirect("/login");
  }

  if (req.accountType === "admin" && req.user.active !== false) return next();
  if (req.accountType === "fan" && req.user.status === "active") return next();

  req.flash("error", "Your account cannot access the community chat.");
  return res.redirect(req.accountType === "admin" ? "/admin/login" : "/login");
};
