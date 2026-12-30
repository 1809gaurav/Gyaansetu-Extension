const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

function normalizeEnvValue(value) {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed) return '';
  return trimmed.replace(/^['"]|['"]$/g, '').replace(/[\r\n]+/g, '');
}

for (const [name, value] of Object.entries(process.env)) {
  if (typeof value === 'string') process.env[name] = normalizeEnvValue(value);
}

const mongoose = require('mongoose');

const checks = [];
function report(name, passed, detail, startedAt) {
  const elapsed = Date.now() - startedAt;
  const label = passed ? 'PASS' : 'FAIL';
  process.stdout.write(`${label} ${name} (${elapsed} ms)${detail ? ` — ${detail}` : ''}\n`);
  checks.push(passed);
}

async function checkMongo() {
  const startedAt = Date.now();
  if (!process.env.MONGODB_URI?.trim()) {
    report('MongoDB connect and ping', false, 'MONGODB_URI is missing.', startedAt);
    return;
  }
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    await mongoose.connection.db.admin().ping();
    report('MongoDB connect and ping', true, `database: ${mongoose.connection.name}`, startedAt);
  } catch (error) {
    report('MongoDB connect and ping', false, `Connection or ping failed (${error.name || 'connection error'}).`, startedAt);
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

async function checkGemini() {
  const startedAt = Date.now();
  const apiKey = process.env.VISION_API_KEY?.trim();
  const model = process.env.VISION_MODEL?.trim();
  if (!apiKey || !model) {
    report('Gemini generateContent', false, 'VISION_API_KEY or VISION_MODEL is missing.', startedAt);
    return;
  }

  const imageBase64 = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAj/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKpAB//Z';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  const modelName = model.replace(/^models\//, '');
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`, {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: 'Read the visible content in this image. Reply with JSON only: {"text":"","spokenText":""}.' },
            { inline_data: { mime_type: 'image/jpeg', data: imageBase64 } }
          ]
        }],
        generationConfig: { temperature: 0, maxOutputTokens: 1000, responseMimeType: 'application/json' }
      }),
      signal: controller.signal
    });
    if (response.ok) {
      report('Gemini generateContent', true, `HTTP ${response.status}`, startedAt);
    } else if ([400, 401, 403].includes(response.status)) {
      report('Gemini generateContent', false, `${response.status}: key invalid or not allowed.`, startedAt);
    } else if (response.status === 404) {
      report('Gemini generateContent', false, '404: model name wrong, run npm run list-models.', startedAt);
    } else if (response.status === 429) {
      report('Gemini generateContent', false, '429: rate limited.', startedAt);
    } else {
      report('Gemini generateContent', false, `HTTP ${response.status}.`, startedAt);
    }
  } catch (error) {
    const detail = error.name === 'AbortError' ? 'Request timed out.' : 'Request failed.';
    report('Gemini generateContent', false, detail, startedAt);
  } finally {
    clearTimeout(timeout);
  }
}

async function main() {
  const requiredStartedAt = Date.now();
  const requiredNames = ['MONGODB_URI', 'JWT_SECRET', 'CLIENT_ORIGIN'];
  const missing = requiredNames.filter((name) => !process.env[name]?.trim());
  const defaultSecret = process.env.JWT_SECRET === 'local-development-secret-change-me';
  const modelMissing = !!process.env.VISION_API_KEY?.trim() && !process.env.VISION_MODEL?.trim();
  if (defaultSecret) missing.push('JWT_SECRET (development default is not allowed)');
  if (modelMissing) missing.push('VISION_MODEL (run npm run list-models)');
  report('Required environment names', missing.length === 0, missing.length ? `Missing or invalid: ${missing.join(', ')}.` : 'All required settings are present.', requiredStartedAt);
  await checkMongo();
  await checkGemini();
  if (checks.some((passed) => !passed)) process.exitCode = 1;
}

main().catch(async () => {
  report('Backend check', false, 'A check could not complete.', Date.now());
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
