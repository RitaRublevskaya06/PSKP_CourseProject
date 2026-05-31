const jwt = require('jsonwebtoken');
const { ROLES } = require('../constants/roles');

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Authorization token is required' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'secret_key');
    req.user = payload;
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!allowedRoles.includes(req.user.roleId)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    return next();
  };
}

const clientOnly = authorize(ROLES.CLIENT);
const staffAccess = authorize(ROLES.EMPLOYEE, ROLES.ADMIN);
const adminOnly = authorize(ROLES.ADMIN);

module.exports = { authenticate, authorize, clientOnly, staffAccess, adminOnly };
