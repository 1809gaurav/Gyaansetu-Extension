const { Router } = require('express');
const { createHash } = require('crypto');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const User = require('../models/User');
const { authenticate } = require('../middleware/auth');
const { sendZodError } = require('../utils/http');

const router = Router();
router.use(authenticate);

const profileSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  age: z.number().int().min(5).max(120).nullable().optional(),
  gender: z.string().max(50).nullable().optional(),
  targetExam: z.string().max(100).nullable().optional(),
  favoriteResources: z.array(z.string().trim().min(1).max(100)).max(30).optional(),
  disabilityTypes: z.array(z.enum(['visual', 'hearing', 'cognitive', 'motor', 'none'])).max(5).optional(),
  customDisabilityDescription: z.string().max(500).optional(),
  onboardingCompleted: z.boolean().optional()
}).strict().refine((data) => Object.keys(data).length > 0, { message: 'At least one profile field is required.' });

const preferencesSchema = z.object({
  theme: z.enum(['default', 'high-contrast', 'yellow-on-black']).optional(),
  fontStyle: z.enum(['system', 'lexend', 'opendyslexic']).optional(),
  fontScale: z.number().min(100).max(250).optional(),
  ttsSpeed: z.number().min(0.5).max(3).optional(),
  speechLang: z.enum(['en-IN', 'en-US', 'hi-IN']).optional(),
  focusModeEnabled: z.boolean().optional(),
  controlBarEnabled: z.boolean().optional(),
  captionsEnabled: z.boolean().optional(),
  visualFlashesEnabled: z.boolean().optional(),
  bionicReadingEnabled: z.boolean().optional()
}).strict().refine((data) => Object.keys(data).length > 0, { message: 'At least one preference is required.' });

function publicProfile(user) {
  const profile = user.toObject();
  delete profile.passwordHash;
  delete profile.__v;
  return profile;
}

router.get('/profile', (req, res) => {
  const profile = publicProfile(req.user);
  const etag = `"${createHash('sha256').update(JSON.stringify(profile)).digest('hex')}"`;
  res.set('ETag', etag);
  if (req.get('if-none-match') === etag || req.get('if-none-match') === '*') return res.status(304).end();
  return res.json(profile);
});

router.patch('/profile', async (req, res, next) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) return sendZodError(res, parsed.error);
  try {
    Object.assign(req.user, parsed.data);
    await req.user.save();
    return res.json(publicProfile(req.user));
  } catch (error) {
    return next(error);
  }
});

router.put('/preferences', async (req, res, next) => {
  const parsed = preferencesSchema.safeParse(req.body);
  if (!parsed.success) return sendZodError(res, parsed.error);
  try {
    const current = req.user.accessibilityPreferences.toObject();
    req.user.accessibilityPreferences = { ...current, ...parsed.data };
    req.user.preferencesVersion += 1;
    await req.user.save();
    return res.json({
      accessibilityPreferences: req.user.accessibilityPreferences.toObject(),
      preferencesVersion: req.user.preferencesVersion
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/sessions', (req, res) => res.json({
  sessions: req.user.extensionSessions.map((session) => ({
    sid: session.sid,
    deviceLabel: session.deviceLabel,
    createdAt: session.createdAt,
    lastSyncedAt: session.lastSyncedAt
  }))
}));

router.delete('/sessions/:sid', async (req, res, next) => {
  const before = req.user.extensionSessions.length;
  req.user.extensionSessions = req.user.extensionSessions.filter((session) => session.sid !== req.params.sid);
  if (req.user.extensionSessions.length === before) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Extension session was not found.' } });
  }
  try {
    await req.user.save();
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

router.get('/export', (req, res) => {
  const data = publicProfile(req.user);
  return res.json({ exportedAt: new Date().toISOString(), user: data });
});

router.delete('/', async (req, res, next) => {
  const parsed = z.object({ password: z.string().min(1).max(128) }).strict().safeParse(req.body);
  if (!parsed.success) return sendZodError(res, parsed.error);
  try {
    const user = await User.findById(req.user.id).select('+passwordHash');
    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Password is incorrect.' } });
    }
    await user.deleteOne();
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;