const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { authenticate } = require('../middleware/auth');
const { sendZodError } = require('../utils/http');
const config = require('../config');
const vision = require('../services/vision');
const elevenlabs = require('../services/elevenlabs');

const router = Router();
const userLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  handler: (req, res) => res.status(429).json({
    error: { code: 'RATE_LIMITED', message: 'Please wait before requesting another frame reading.' }
  })
});

function sendImageValidationError(res, message) {
  return res.status(400).json({
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Please check the submitted fields.',
      fields: [{ field: 'imageBase64', message }]
    }
  });
}

router.post('/read-frame', authenticate, userLimiter, async (req, res, next) => {
  const requestStartedAt = Date.now();
  const parsed = z.object({
    imageBase64: z.string().min(1),
    lang: z.enum(['en-IN', 'hi-IN', 'en-US'])
  }).strict().safeParse(req.body);
  if (!parsed.success) return sendZodError(res, parsed.error);

  const { imageBase64, lang } = parsed.data;
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(imageBase64)) {
    return sendImageValidationError(res, 'Must be valid base64-encoded JPEG data.');
  }
  const imageBytes = Buffer.from(imageBase64, 'base64');
  if (imageBytes.length > 1_000_000) {
    return res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'The decoded JPEG must not exceed 1,000,000 bytes.' }
    });
  }
  if (imageBytes.length < 3 || imageBytes[0] !== 0xff || imageBytes[1] !== 0xd8 || imageBytes[2] !== 0xff) {
    return sendImageValidationError(res, 'Must be a JPEG image with the FF D8 FF signature.');
  }

  try {
    const visionStartedAt = Date.now();
    let result;
    try {
      result = await vision.readFrame({ imageBase64, lang });
    } finally {
      console.info(`Vision call completed in ${Date.now() - visionStartedAt}ms`);
    }
    const shouldSynthesize = config.readFrameAudio
      && config.elevenLabsApiKey
      && result.text
      && !result.text.startsWith('Demo:');
    const audioBase64 = shouldSynthesize
      ? await elevenlabs.synthesizeSpeech(result.spokenText, lang)
      : undefined;
    return res.json({ ...result, ...(audioBase64 ? { audioBase64 } : {}) });
  } catch (error) {
    return next(error);
  } finally {
    console.info(`POST /api/ai/read-frame completed in ${Date.now() - requestStartedAt}ms`);
  }
});

router.post('/speak', authenticate, userLimiter, async (req, res) => {
  const parsed = z.object({
    text: z.string().min(1).max(1500),
    lang: z.enum(['en-IN', 'hi-IN', 'en-US'])
  }).strict().safeParse(req.body);
  if (!parsed.success) return sendZodError(res, parsed.error);
  const audioBase64 = await elevenlabs.synthesizeSpeech(parsed.data.text, parsed.data.lang);
  return res.json({ audioBase64: audioBase64 || null });
});

module.exports = router;
