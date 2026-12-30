const { createHash } = require('node:crypto');
const config = require('../config');

const cache = new Map();
const CACHE_LIMIT = 50;

async function synthesizeSpeech(text) {
  if (!config.elevenLabsApiKey || !text) return undefined;
  const key = createHash('sha256').update(text).digest('hex');
  if (cache.has(key)) {
    const cached = cache.get(key);
    cache.delete(key);
    cache.set(key, cached);
    return cached;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(config.elevenLabsVoiceId)}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: {
        'xi-api-key': config.elevenLabsApiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg'
      },
      body: JSON.stringify({
        text,
        model_id: config.elevenLabsModel,
        voice_settings: { stability: 0.5, similarity_boost: 0.75 }
      }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`ElevenLabs returned HTTP ${response.status}.`);
    const audioBase64 = Buffer.from(await response.arrayBuffer()).toString('base64');
    cache.set(key, audioBase64);
    if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
    return audioBase64;
  } catch {
    console.warn('ElevenLabs synthesis failed; returning text without audio.');
    return undefined;
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { synthesizeSpeech };
