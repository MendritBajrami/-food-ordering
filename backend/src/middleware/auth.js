const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { getJwtSecret } = require('../config/jwtSecret');
const { ACCESS_COOKIE, CSRF_COOKIE } = require('../config/authCookie');

function readToken(req) {
  const cookieToken = req.cookies && req.cookies[ACCESS_COOKIE];
  if (cookieToken) return { token: cookieToken, via: 'cookie' };

  const authHeader = req.header('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.replace('Bearer ', ''), via: 'bearer' };
  }
  return { token: null, via: null };
}

const authMiddleware = async (req, res, next) => {
  try {
    const { token, via } = readToken(req);
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const secret = await getJwtSecret();
    const decoded = jwt.verify(token, secret);

    const result = await db.query(
      'SELECT id, name, phone, address, role, token_version FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }

    const user = result.rows[0];
    // Enforce token version so password changes / admin resets invalidate sessions.
    const tokenVersion = typeof decoded.v === 'number' ? decoded.v : 0;
    if (tokenVersion !== (user.token_version || 0)) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    delete user.token_version;
    req.user = user;
    req.authVia = via;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Invalid token' });
    }
    next(error);
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const { token, via } = readToken(req);
    if (!token) {
      return next();
    }

    const secret = await getJwtSecret();
    const decoded = jwt.verify(token, secret);

    const result = await db.query(
      'SELECT id, name, phone, address, role, token_version FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (result.rows.length > 0) {
      const user = result.rows[0];
      const tokenVersion = typeof decoded.v === 'number' ? decoded.v : 0;
      if (tokenVersion === (user.token_version || 0)) {
        delete user.token_version;
        req.user = user;
        req.authVia = via;
      }
    }
    next();
  } catch (error) {
    next();
  }
};

const requireCsrf = (req, res, next) => {
  // CSRF protection is required for cookie-authenticated state-changing requests.
  // Bearer-token API clients are not vulnerable to browser cookie CSRF.
  if (req.authVia !== 'cookie') return next();

  const cookieToken = req.cookies && req.cookies[CSRF_COOKIE];
  const headerToken = req.header('x-csrf-token');
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({ error: 'Invalid CSRF token' });
  }
  next();
};

const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ error: 'Access denied. Admin only.' });
  }
};

module.exports = { authMiddleware, optionalAuth, adminOnly, requireCsrf };