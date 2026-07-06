/**
 * Middleware factory — only allows requests from users whose role
 * is in the provided list.  Must be used after authenticateToken.
 */
function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: insufficient role' });
    }
    next();
  };
}

module.exports = allowRoles;
