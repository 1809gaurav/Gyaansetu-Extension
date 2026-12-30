const config = require('../config');
const gemini = require('./providers/gemini');

const demoResult = {
  text: 'Demo: connect a vision model to read real frames.',
  spokenText: 'Demo: connect a vision model to read real frames.',
  details: { reason: 'demo_mode' }
};

async function readFrame({ imageBase64, lang }) {
  if (!config.visionApiKey) return { ...demoResult };
  if (config.visionProvider !== 'gemini') {
    throw Object.assign(new Error(`Vision provider "${config.visionProvider}" is not configured.`), {
      status: 502,
      code: 'AI_UNAVAILABLE',
      reason: 'provider_error'
    });
  }

  return gemini.readFrame({ imageBase64, lang, apiKey: config.visionApiKey, model: config.visionModel });
}

module.exports = { readFrame };
