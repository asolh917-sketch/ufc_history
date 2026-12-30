const passport = require("passport");
const User = require("../models/User");

exports.registerPage = (req, res) => {
  res.render("auth/register", {
    pageTitle: "Create fan account",
    activePage: "account"
  });
};

exports.register = async (req, res, next) => {
  try {
    const username = String(req.body.username || "").trim();
    const displayName = String(req.body.displayName || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    const fan = new User({
      username,
      displayName,
      email,
      status: "active"
    });

    const registeredFan = await User.register(fan, password);
    req.logIn(registeredFan, (error) => {
      if (error) return next(error);
      req.flash("success", "Your fan account has been created.");
      return res.redirect("/account");
    });
  } catch (error) {
    if (error.code === 11000) {
      req.flash("error", "That username or email is already registered.");
      return res.redirect("/register");
    }
    req.flash("error", error.message || "Your account could not be created.");
    return res.redirect("/register");
  }
};

exports.loginPage = (req, res) => {
  res.render("auth/login", {
    pageTitle: "Fan sign in",
    activePage: "account"
  });
};

exports.login = (req, res, next) => {
  passport.authenticate("fan-local", (error, fan) => {
    if (error) return next(error);
    if (!fan) {
      req.flash("error", "Sign-in failed. Check your username and password.");
      return res.redirect("/login");
    }
    if (fan.status !== "active") {
      req.flash(
        "error",
        fan.status === "banned"
          ? "This fan account has been banned. Contact the site administrator."
          : "This fan account is no longer active."
      );
      return res.redirect("/login");
    }

    req.logIn(fan, (loginError) => {
      if (loginError) return next(loginError);
      req.flash("success", `Welcome back, ${fan.displayName}.`);
      return res.redirect("/account");
    });
  })(req, res, next);
};

exports.account = (req, res) => {
  res.render("auth/account", {
    pageTitle: "My fan account",
    activePage: "account",
    fan: req.user
  });
};

exports.updateAccount = async (req, res, next) => {
  try {
    req.user.displayName = String(req.body.displayName || "").trim();
    req.user.email = String(req.body.email || "").trim().toLowerCase();
    await req.user.save();
    req.flash("success", "Your fan account details have been updated.");
    res.redirect("/account");
  } catch (error) {
    if (error.code === 11000) {
      req.flash("error", "That email address is already used by another fan.");
      return res.redirect("/account");
    }
    next(error);
  }
};

exports.logout = (req, res, next) => {
  req.logout((error) => {
    if (error) return next(error);
    req.flash("success", "You have signed out of your fan account.");
    res.redirect("/");
  });
};
