const passport = require("passport");
const User = require("../models/User");

exports.registerPage = (req, res) => res.render("users/register", { pageTitle: "Create fan account", activePage: "account" });
exports.register = async (req, res, next) => {
  try {
    const displayName = String(req.body.displayName || "").trim();
    const username = String(req.body.username || "").trim().toLowerCase();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const confirmPassword = String(req.body.confirmPassword || "");
    if (displayName.length < 2 || displayName.length > 40) {
      req.flash("error", "Display name must be between 2 and 40 characters."); return res.redirect("/register");
    }
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      req.flash("error", "Username must be 3–24 characters using letters, numbers or underscores."); return res.redirect("/register");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      req.flash("error", "Enter a valid email address."); return res.redirect("/register");
    }
    if (password.length < 10 || password.length > 128) {
      req.flash("error", "Password must be at least 10 characters and no more than 128 characters."); return res.redirect("/register");
    }
    if (password !== confirmPassword) {
      req.flash("error", "The passwords do not match."); return res.redirect("/register");
    }
    const user = new User({ username, displayName, email, role: "fan", active: true });
    await User.register(user, password);
    req.login(user, (error) => {
      if (error) return next(error);
      req.flash("success", "Welcome to the UFC fan community!");
      return res.redirect("/chat");
    });
  } catch (error) {
    if (error.code === 11000) {
      req.flash("error", "That username or email is already registered.");
      return res.redirect("/register");
    }
    if (error.name === "UserExistsError") {
      req.flash("error", "That username is already taken.");
      return res.redirect("/register");
    }
    return next(error);
  }
};
exports.loginPage = (req, res) => res.render("users/login", { pageTitle: "Fan sign in", activePage: "account" });
exports.login = (req, res, next) => passport.authenticate("user-local", {
  failureRedirect: "/login", failureFlash: "Sign-in failed. Check your username and password.",
  successRedirect: "/chat", successFlash: "Welcome back to the UFC fan community."
})(req, res, next);
exports.logout = (req, res, next) => req.logout((error) => {
  if (error) return next(error);
  req.flash("success", "You have signed out.");
  res.redirect("/");
});
