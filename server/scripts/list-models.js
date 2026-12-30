require('dotenv').config({ path: require('node:path').join(__dirname, '..', '.env') });

async function listModels() {
  const apiKey = process.env.VISION_API_KEY?.trim();
  if (!apiKey) throw new Error('VISION_API_KEY is required in server/.env.');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
      headers: { 'x-goog-api-key': apiKey },
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`Gemini models request failed with HTTP ${response.status}.`);
    const payload = await response.json();
    const names = (payload.models || [])
      .filter((model) => model.supportedGenerationMethods?.includes('generateContent'))
      .map((model) => model.name)
      .filter((name) => typeof name === 'string');
    process.stdout.write(names.length ? `${names.join('\n')}\n` : 'No models support generateContent.\n');
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Gemini models request timed out.');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

listModels().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
