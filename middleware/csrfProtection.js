const crypto = require("crypto");

// Minimal synchronizer-token CSRF protection for browser form submissions.
// Token-authenticated JSON API clients use X-API-Token instead of cookie sessions.
module.exports = function csrfProtection(req, res, next) {
  if (!req.session) return next(new Error("Session middleware must run before CSRF protection."));
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(32).toString("hex");
  res.locals.csrfToken = req.session.csrfToken;

  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && !req.path.startsWith("/api/")) {
    const supplied = String(req.body?._csrf || req.get("x-csrf-token") || "");
    const expected = String(req.session.csrfToken || "");
    const left = Buffer.from(supplied);
    const right = Buffer.from(expected);
    if (!left.length || left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
      return res.status(403).render("errors/403", { pageTitle: "Request rejected", activePage: "" });
    }
  }
  next();
};
