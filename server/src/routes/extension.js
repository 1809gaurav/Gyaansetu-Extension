const { Router } = require('express');
const { authenticate } = require('../middleware/auth');

const router = Router();

router.post('/heartbeat', authenticate, async (req, res, next) => {
  try {
    const sid = req.tokenClaims.sid;
    if (!sid) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'An extension session token is required.' } });
    }
    const session = req.user.extensionSessions.find((item) => item.sid === sid);
    if (!session) {
      return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'This extension session was revoked.' } });
    }
    session.lastSyncedAt = new Date();
    await req.user.save();
    return res.json({ preferencesVersion: req.user.preferencesVersion });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;