const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { isValidObjectId } = require('../utils/validate');

function extractBearerToken(req) {
  const header = req.header('Authorization');
  if (typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+([^\s]+)$/);
  return match ? match[1] : null;
}

const auth = (roles = []) => {
  return async (req, res, next) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        return res.status(401).json({ success: false, message: 'Authentication required' });
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ['HS256']
      });

      if (!decoded || !isValidObjectId(decoded.id)) {
        return res.status(401).json({ success: false, message: 'Invalid authentication token' });
      }

      const user = await User.findById(decoded.id).select('-password');
      if (!user || user.isActive === false) {
        return res.status(401).json({ success: false, message: 'Account not found or inactive' });
      }

      if (typeof decoded.tv !== 'number' || decoded.tv !== user.tokenVersion) {
        return res.status(401).json({ success: false, message: 'Session expired, please log in again' });
      }

      if (roles.length > 0 && !roles.includes(user.role)) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }

      req.user = user;
      return next();
    } catch (_err) {
      return res.status(401).json({ success: false, message: 'Invalid or expired authentication token' });
    }
  };
};

module.exports = auth;
