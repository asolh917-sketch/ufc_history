const crypto = require("crypto");

module.exports = function apiToken(req, res, next) {
  const expected = process.env.API_TOKEN || "";
  const supplied = req.get("x-api-token") || "";
  if (!expected) return res.status(503).json({ error: "API write access is disabled. Set API_TOKEN in your environment." });
  const left = Buffer.from(expected);
  const right = Buffer.from(supplied);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
    return res.status(401).json({ error: "A valid X-API-Token header is required." });
  }
  return next();
};
