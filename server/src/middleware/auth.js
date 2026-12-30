const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config');

async function authenticate(req, res, next) {
  const match = (req.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'A bearer token is required.' } });
  }
  try {
    const claims = jwt.verify(match[1], config.jwtSecret);
    const user = await User.findById(claims.sub);
    if (!user || (claims.sid && !user.extensionSessions.some((session) => session.sid === claims.sid))) {
      return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'This session is no longer valid.' } });
    }
    req.user = user;
    req.tokenClaims = claims;
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'The bearer token is invalid or expired.' } });
    }
    return next(error);
  }
}

module.exports = { authenticate };