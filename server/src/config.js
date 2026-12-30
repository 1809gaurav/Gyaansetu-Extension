const path = require('node:path');
const isTestEnvironment = process.env.NODE_ENV === 'test' || !!process.env.JEST_WORKER_ID;
if (!isTestEnvironment) {
  require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
}

function normalizeEnvValue(value) {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed) return '';
  return trimmed.replace(/^['"]|['"]$/g, '').replace(/[\r\n]+/g, '');
}

for (const [name, value] of Object.entries(process.env)) {
  if (typeof value === 'string') process.env[name] = normalizeEnvValue(value);
}

function required(name) {
  const value = normalizeEnvValue(process.env[name]);
  if (!value) throw new Error(`${name} is required. See README.`);
  return value;
}

const mongoUri = required('MONGODB_URI');
const jwtSecret = required('JWT_SECRET');
if (jwtSecret === 'local-development-secret-change-me') {
  throw new Error('JWT_SECRET must not use the development default. See README.');
}

const nodeEnv = normalizeEnvValue(process.env.NODE_ENV) || 'development';
const clientOrigins = (normalizeEnvValue(process.env.CLIENT_ORIGIN) || normalizeEnvValue(process.env.RENDER_EXTERNAL_URL) || required('CLIENT_ORIGIN'))
  .split(',')
  .map((origin) => normalizeEnvValue(origin))
  .filter(Boolean);
if (!clientOrigins.length) throw new Error('CLIENT_ORIGIN must contain at least one origin. See README.');
for (const origin of clientOrigins) {
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    throw new Error('CLIENT_ORIGIN must contain comma-separated HTTP(S) origins. See README.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== origin) {
    throw new Error('CLIENT_ORIGIN must contain comma-separated HTTP(S) origins. See README.');
  }
}
if (nodeEnv === 'development' && !clientOrigins.includes('http://127.0.0.1:5173')) {
  clientOrigins.push('http://127.0.0.1:5173');
}

const visionApiKey = normalizeEnvValue(process.env.VISION_API_KEY);
const visionModel = normalizeEnvValue(process.env.VISION_MODEL);
if (visionApiKey && !visionModel) {
  throw new Error('VISION_MODEL is required when VISION_API_KEY is set. Run npm run list-models and set VISION_MODEL.');
}

const readFrameAudio = normalizeEnvValue(process.env.READ_FRAME_AUDIO) === 'true';

module.exports = {
  port: Number(normalizeEnvValue(process.env.PORT) || 5000),
  mongoUri,
  jwtSecret,
  clientOrigins,
  visionProvider: normalizeEnvValue(process.env.VISION_PROVIDER) || 'gemini',
  visionModel,
  visionApiKey,
  readFrameAudio,
  elevenLabsApiKey: normalizeEnvValue(process.env.ELEVENLABS_API_KEY),
  elevenLabsVoiceId: normalizeEnvValue(process.env.ELEVENLABS_VOICE_ID) || '21m00Tcm4TlvDq8ikWAM',
  elevenLabsModel: 'eleven_flash_v2_5',
  nodeEnv,
  isDemoMode: !visionApiKey
};
