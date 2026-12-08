// TASK 3: Role-based authorization middleware.
// Accepts one or more permitted roles and checks req.user.role (set by authGuard).
// Rejects users without the required role with HTTP 403 Forbidden.
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required before role authorization.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }

    next();
  };
};

module.exports = authorize;
