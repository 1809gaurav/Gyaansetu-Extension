process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/gyaansetu-test';
process.env.JWT_SECRET = 'jest-test-secret-not-for-production';
process.env.CLIENT_ORIGIN = 'http://localhost:5173,https://client.test';
process.env.VISION_API_KEY = 'jest-vision-key';
process.env.VISION_MODEL = 'gemini-test-flash';

const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const { connectDatabase, disconnectDatabase } = require('../src/database');
const config = require('../src/config');

let token;
let userId;
let mongoServer;
const validJpegBase64 = '/9j/2Q==';

const signup = {
  name: 'Test Student',
  email: 'student@example.in',
  password: 'TestPass123!',
  consent: true
};

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongoServer.getUri();
  config.mongoUri = process.env.MONGODB_URI;
  await connectDatabase();
});

beforeEach(async () => {
  await User.deleteMany({});
  const response = await request(app).post('/api/auth/signup').send(signup);
  token = response.body.token;
  userId = response.body.user._id;
});

afterAll(async () => {
  await disconnectDatabase();
  await mongoServer.stop();
});

describe('authentication and user API', () => {
  test('signs up and logs in', async () => {
    const newSignup = await request(app).post('/api/auth/signup').send({
      name: 'Another Student',
      email: 'another@example.in',
      password: 'AnotherPass123!',
      consent: true
    });
    expect(newSignup.status).toBe(201);
    expect(newSignup.body.token).toBeTruthy();
    expect(newSignup.body.user.passwordHash).toBeUndefined();

    const login = await request(app).post('/api/auth/login').send({
      email: signup.email,
      password: signup.password
    });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();
  });

  test('returns profile ETag and honors If-None-Match', async () => {
    const first = await request(app).get('/api/user/profile').set('Authorization', `Bearer ${token}`);
    expect(first.status).toBe(200);
    expect(first.body._id).toBe(userId);
    expect(first.headers.etag).toBeTruthy();
    const cached = await request(app).get('/api/user/profile')
      .set('Authorization', `Bearer ${token}`)
      .set('If-None-Match', first.headers.etag);
    expect(cached.status).toBe(304);
  });

  test('ensures the email field has a unique MongoDB index', async () => {
    const indexes = await User.collection.indexes();
    expect(indexes.some((index) => index.key.email === 1 && index.unique)).toBe(true);
  });

  test('merges preferences and increments version, invalidating the old ETag', async () => {
    const first = await request(app).get('/api/user/profile').set('Authorization', `Bearer ${token}`);
    const update = await request(app).put('/api/user/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({ fontScale: 175 });
    expect(update.status).toBe(200);
    expect(update.body.preferencesVersion).toBe(first.body.preferencesVersion + 1);
    expect(update.body.accessibilityPreferences.fontScale).toBe(175);
    const after = await request(app).get('/api/user/profile')
      .set('Authorization', `Bearer ${token}`)
      .set('If-None-Match', first.headers.etag);
    expect(after.status).toBe(200);
  });

  test('revokes extension tokens when a session is deleted', async () => {
    const login = await request(app).post('/api/auth/login').send({
      email: signup.email,
      password: signup.password,
      client: 'extension',
      deviceLabel: 'Test browser'
    });
    expect(login.status).toBe(200);
    const sid = login.body.sessionId;
    const profile = await request(app).get('/api/user/profile').set('Authorization', `Bearer ${login.body.token}`);
    expect(profile.status).toBe(200);
    expect(profile.body.extensionSessions).toHaveLength(1);
    const removed = await request(app).delete(`/api/user/sessions/${sid}`)
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(removed.status).toBe(200);
    const revoked = await request(app).get('/api/user/profile')
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(revoked.status).toBe(401);
    expect(revoked.body.error.code).toBe('UNAUTHENTICATED');
  });

  test('returns structured validation errors', async () => {
    const response = await request(app).post('/api/auth/signup')
      .send({ name: '', email: 'bad', password: 'short', consent: false });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.fields.length).toBeGreaterThan(0);
  });
});

describe('AI API', () => {
  let originalConfig;
  let originalFetch;

  beforeEach(() => {
    originalConfig = {
      visionProvider: config.visionProvider,
      visionModel: config.visionModel,
      visionApiKey: config.visionApiKey,
      readFrameAudio: config.readFrameAudio,
      elevenLabsApiKey: config.elevenLabsApiKey,
      elevenLabsVoiceId: config.elevenLabsVoiceId,
      elevenLabsModel: config.elevenLabsModel
    };
    originalFetch = global.fetch;
    config.visionProvider = 'gemini';
    config.visionModel = 'gemini-test-flash';
    config.visionApiKey = 'test-vision-key';
    config.readFrameAudio = false;
    config.elevenLabsApiKey = 'test-elevenlabs-key';
    config.elevenLabsVoiceId = 'test-voice';
    config.elevenLabsModel = 'eleven_flash_v2_5';
  });

  afterEach(() => {
    Object.assign(config, originalConfig);
    global.fetch = originalFetch;
  });

  test('exposes the root health endpoint', async () => {
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true, db: 'connected' });
  });

  test('reports a disconnected database in health status', async () => {
    await mongoose.disconnect();
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true, db: 'disconnected' });
    await connectDatabase();
  });

  test('allows configured CORS origins and rejects unconfigured origins', async () => {
    const allowed = await request(app).options('/api/user/profile')
      .set('Origin', 'https://client.test')
      .set('Access-Control-Request-Method', 'GET');
    expect(allowed.headers['access-control-allow-origin']).toBe('https://client.test');

    const rejected = await request(app).options('/api/user/profile')
      .set('Origin', 'https://untrusted.test')
      .set('Access-Control-Request-Method', 'GET');
    expect(rejected.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('completes the extension profile, sync, read-frame, and revocation flow', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '{"text":"A readable lesson frame","spokenText":"A readable lesson frame"}' }] } }]
      })
    });
    const login = await request(app).post('/api/auth/login').send({
      email: signup.email,
      password: signup.password,
      client: 'extension',
      deviceLabel: 'Flow test browser'
    });
    expect(login.status).toBe(200);
    expect(login.body.sessionId).toBeTruthy();
    const authorization = `Bearer ${login.body.token}`;

    const profile = await request(app).get('/api/user/profile').set('Authorization', authorization);
    expect(profile.status).toBe(200);
    expect(profile.body.extensionSessions.some((session) => session.sid === login.body.sessionId)).toBe(true);

    const preferences = await request(app).put('/api/user/preferences')
      .set('Authorization', authorization)
      .send({ theme: 'high-contrast', fontScale: 175 });
    expect(preferences.status).toBe(200);
    expect(preferences.body.accessibilityPreferences.fontScale).toBe(175);

    const heartbeat = await request(app).post('/api/extension/heartbeat').set('Authorization', authorization);
    expect(heartbeat.status).toBe(200);
    expect(heartbeat.body.preferencesVersion).toBe(preferences.body.preferencesVersion);

    const frame = await request(app).post('/api/ai/read-frame')
      .set('Authorization', authorization)
      .send({ imageBase64: validJpegBase64, lang: 'en-IN' });
    expect(frame.status).toBe(200);
    expect(frame.body.text).toBe('A readable lesson frame');

    const removed = await request(app).delete(`/api/user/sessions/${login.body.sessionId}`)
      .set('Authorization', authorization);
    expect(removed.status).toBe(200);
    const revoked = await request(app).get('/api/user/profile').set('Authorization', authorization);
    expect(revoked.status).toBe(401);
    expect(revoked.body.error.code).toBe('UNAUTHENTICATED');
  });

  test('sends the frame and requested language to Gemini and returns parsed text', async () => {
    config.visionModel = 'models/gemini-test-flash';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '{"text":"x² = 0","spokenText":"x squared equals zero"}' }] } }]
      })
    });

    const response = await request(app).post('/api/ai/read-frame')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageBase64: validJpegBase64, lang: 'en-IN' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ text: 'x² = 0', spokenText: 'x squared equals zero' });
    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toContain('/models/gemini-test-flash:generateContent');
    expect(options.headers['x-goog-api-key']).toBe('test-vision-key');
    const body = JSON.parse(options.body);
    expect(body.contents[0].parts[0].text).toContain('natural speech in en-IN');
    expect(body.contents[0].parts[1].inline_data).toEqual({ mime_type: 'image/jpeg', data: validJpegBase64 });
    expect(body.generationConfig).toEqual({ temperature: 0, maxOutputTokens: 4096, responseMimeType: 'application/json' });
  });

  test('returns an empty result when Gemini finds no readable content', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: '{"text":"","spokenText":""}' }] } }] })
    });

    const response = await request(app).post('/api/ai/read-frame')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageBase64: validJpegBase64, lang: 'hi-IN' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ text: '', spokenText: '' });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test('maps Gemini provider failures to 502 AI_UNAVAILABLE', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503 });

    const response = await request(app).post('/api/ai/read-frame')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageBase64: validJpegBase64, lang: 'en-IN' });

    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe('AI_UNAVAILABLE');
  });

  test('maps malformed Gemini JSON to 502 AI_UNAVAILABLE', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: 'not JSON' }] } }] })
    });
    const response = await request(app).post('/api/ai/read-frame')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageBase64: validJpegBase64, lang: 'en-IN' });
    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe('AI_UNAVAILABLE');
  });

  test('rejects invalid base64 and non-JPEG frame data', async () => {
    const invalidBase64 = await request(app).post('/api/ai/read-frame')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageBase64: 'not base64!', lang: 'en-IN' });
    expect(invalidBase64.status).toBe(400);
    expect(invalidBase64.body.error.code).toBe('VALIDATION_ERROR');

    const notJpeg = await request(app).post('/api/ai/read-frame')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageBase64: Buffer.from('plain text').toString('base64'), lang: 'en-IN' });
    expect(notJpeg.status).toBe(400);
    expect(notJpeg.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('rejects decoded frame data larger than one megabyte', async () => {
    const frame = Buffer.alloc(1_000_001);
    frame.set([0xff, 0xd8, 0xff]);
    const response = await request(app).post('/api/ai/read-frame')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageBase64: frame.toString('base64'), lang: 'en-IN' });
    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  test('returns the labelled demo result when no vision key is configured', async () => {
    config.visionApiKey = undefined;
    global.fetch = jest.fn();

    const response = await request(app).post('/api/ai/read-frame')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageBase64: validJpegBase64, lang: 'en-IN' });

    expect(response.status).toBe(200);
    expect(response.body.text.startsWith('Demo:')).toBe(true);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('does not call ElevenLabs for frame reads by default', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: '{"text":"hello","spokenText":"hello"}' }] } }] })
    });

    const response = await request(app).post('/api/ai/read-frame')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageBase64: validJpegBase64, lang: 'en-IN' });

    expect(response.status).toBe(200);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test('does not call ElevenLabs when its key is missing or vision text is empty', async () => {
    config.readFrameAudio = true;
    config.elevenLabsApiKey = undefined;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: '{"text":"hello","spokenText":"hello"}' }] } }] })
    });
    const noKey = await request(app).post('/api/ai/read-frame')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageBase64: validJpegBase64, lang: 'en-IN' });
    expect(noKey.status).toBe(200);
    expect(global.fetch).toHaveBeenCalledTimes(1);

    config.elevenLabsApiKey = 'jest-elevenlabs-key';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: '{"text":"","spokenText":""}' }] } }] })
    });
    const empty = await request(app).post('/api/ai/read-frame')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageBase64: validJpegBase64, lang: 'en-IN' });
    expect(empty.status).toBe(200);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test('keeps frame reads successful when optional ElevenLabs synthesis fails', async () => {
    config.readFrameAudio = true;
    global.fetch = jest.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ text: '{"text":"hello","spokenText":"hello"}' }] } }] })
      })
      .mockResolvedValueOnce({ ok: false, status: 503 });

    const response = await request(app).post('/api/ai/read-frame')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageBase64: validJpegBase64, lang: 'en-IN' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ text: 'hello', spokenText: 'hello' });
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  test('does not write provider or database secrets to logs', async () => {
    const markers = ['vision-secret-for-log-check', 'elevenlabs-secret-for-log-check'];
    const logs = [];
    const spies = ['info', 'warn', 'error'].map((method) => jest.spyOn(console, method)
      .mockImplementation((...args) => logs.push(args.join(' '))));
    config.visionApiKey = markers[0];
    config.elevenLabsApiKey = markers[1];
    config.readFrameAudio = true;
    global.fetch = jest.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ text: '{"text":"hello","spokenText":"hello"}' }] } }] })
      })
      .mockResolvedValueOnce({ ok: false, status: 503 });

    const response = await request(app).post('/api/ai/read-frame')
      .set('Authorization', `Bearer ${token}`)
      .send({ imageBase64: validJpegBase64, lang: 'en-IN' });

    spies.forEach((spy) => spy.mockRestore());
    expect(response.status).toBe(200);
    expect(markers.every((marker) => !logs.join('\n').includes(marker))).toBe(true);
  });
});
