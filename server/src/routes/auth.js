const { Router } = require('express');
const { randomUUID } = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const config = require('../config');
const { sendZodError } = require('../utils/http');

const router = Router();
const isTestEnvironment = process.env.NODE_ENV === 'test' || !!process.env.JEST_WORKER_ID;
router.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => isTestEnvironment,
  handler: (req, res) => res.status(429).json({
    error: { code: 'RATE_LIMITED', message: 'Too many sign-in attempts. Please wait and try again.' }
  })
}));
const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const signupSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: emailSchema,
  password: z.string().min(8).max(128),
  consent: z.literal(true)
}).strict();
const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
  client: z.enum(['web', 'extension']).optional(),
  deviceLabel: z.string().trim().min(1).max(100).optional()
}).strict();

function tokenFor(user, sid, expiresIn) {
  return jwt.sign({ sub: user.id, ...(sid ? { sid } : {}) }, config.jwtSecret, { expiresIn });
}

function publicUser(user) {
  const result = user.toObject ? user.toObject() : user;
  delete result.passwordHash;
  delete result.__v;
  return result;
}

router.post('/signup', async (req, res, next) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) return sendZodError(res, parsed.error);
  try {
    const { name, email, password } = parsed.data;
    if (await User.exists({ email })) {
      return res.status(409).json({ error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' } });
    }
    const user = await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      consentAcceptedAt: new Date()
    });
    return res.status(201).json({ token: tokenFor(user, null, '7d'), user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.post('/login', async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return sendZodError(res, parsed.error);
  try {
    const { email, password, client, deviceLabel } = parsed.data;
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Email or password is incorrect.' } });
    }
    if (client === 'extension') {
      const sid = randomUUID();
      user.extensionSessions.push({
        sid,
        deviceLabel: deviceLabel || 'Chrome Extension',
        createdAt: new Date(),
        lastSyncedAt: null
      });
      if (user.extensionSessions.length > 5) user.extensionSessions.splice(0, user.extensionSessions.length - 5);
      await user.save();
      return res.json({
        token: tokenFor(user, sid, '30d'),
        sessionId: sid,
        user: publicUser(user)
      });
    }
    return res.json({ token: tokenFor(user, null, '7d'), user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;