const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { unauthorized, forbidden } = require("../lib/httpError");

const EXPIRED = "Your session has expired. Please sign in again.";

/**
 * Verifies the bearer token and loads the user. The role always comes
 * from the database, never from the token, so removing admin access
 * takes effect on the next request.
 */
function requireAuth(env) {
  return async (req, res, next) => {
    const [scheme, token] = (req.get("authorization") || "").split(" ");
    if (scheme !== "Bearer" || !token) return next(unauthorized());

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      return next(unauthorized(EXPIRED));
    }

    const user = await User.findById(payload.sub);
    if (!user) return next(unauthorized(EXPIRED));

    req.user = user;
    next();
  };
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") return next(forbidden());
  next();
}

function signToken(user, env) {
  return jwt.sign({ sub: user.id }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

module.exports = { requireAuth, requireAdmin, signToken };
