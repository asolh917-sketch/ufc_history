const passport = require("passport");

exports.loginPage = (req, res) => {
  res.render("admin/login", { pageTitle: "Administrator sign in", activePage: "admin" });
};

exports.login = passport.authenticate("admin-local", {
  failureRedirect: "/admin/login",
  failureFlash: "Sign-in failed. Check the username and password.",
  successRedirect: "/admin",
  successFlash: "Welcome to the archive control room."
});

exports.logout = (req, res, next) => {
  req.logout((error) => {
    if (error) return next(error);
    req.flash("success", "You have been signed out.");
    res.redirect("/");
  });
};
