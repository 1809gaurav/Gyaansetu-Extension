const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

function unavailable(message, cause, reason = 'provider_error') {
  const status = reason === 'rate_limited' ? 429 : reason === 'timeout' ? 504 : 502;
  return Object.assign(new Error(message, cause ? { cause } : undefined), {
    status,
    code: 'AI_UNAVAILABLE',
    reason
  });
}

function reasonFromHttpStatus(status) {
  if (status === 400 || status === 401 || status === 403) return 'bad_key';
  if (status === 404) return 'bad_model';
  if (status === 429) return 'rate_limited';
  return 'provider_error';
}

function parseResult(raw) {
  const json = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let result;
  try {
    result = JSON.parse(json);
  } catch (error) {
    throw unavailable('Vision provider returned invalid JSON.', error);
  }
  if (!result || typeof result.text !== 'string' || typeof result.spokenText !== 'string') {
    throw unavailable('Vision provider returned an invalid result.');
  }
  return { text: result.text, spokenText: result.spokenText };
}

async function readFrame({ imageBase64, lang, apiKey, model }) {
  const prompt = `You are helping a blind or low-vision student. Transcribe and describe ONLY the lecture content inside the video frame: whiteboard, slide, diagram, graph, formulas, and handwriting. Ignore player controls, progress bars, subtitles and closed captions, channel logos and watermarks, video titles, descriptions, comments, browser UI, and any panel that says "Text read from the screen". Do not invent or explain anything not visible. If the frame is mostly black or blank, return empty strings. Then rewrite the visible lecture content as natural speech in ${lang} (en-IN = English for Indian students, hi-IN = Hindi, en-US = English): read formulas in words, e.g. 'x squared plus two x equals zero'. Reply with JSON only using exactly this shape: {"text": string, "spokenText": string}. If nothing readable reply {"text":"","spokenText":""}.`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  const modelName = model.replace(/^models\//, '');

  try {
    const response = await fetch(`${ENDPOINT}/${encodeURIComponent(modelName)}:generateContent`, {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: prompt },
            { inline_data: { mime_type: 'image/jpeg', data: imageBase64 } }
          ]
        }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 4096,
          responseMimeType: 'application/json'
        }
      }),
      signal: controller.signal
    });
    if (!response.ok) {
      throw unavailable(
        `Vision provider returned HTTP ${response.status}.`,
        undefined,
        reasonFromHttpStatus(response.status)
      );
    }
    const payload = await response.json();
    const generatedText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof generatedText !== 'string') throw unavailable('Vision provider returned no readable result.');
    return parseResult(generatedText);
  } catch (error) {
    if (error.code === 'AI_UNAVAILABLE') throw error;
    if (error.name === 'AbortError') throw unavailable('Vision provider request timed out.', error, 'timeout');
    throw unavailable('Vision provider request failed.', error, 'network');
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { readFrame, parseResult, reasonFromHttpStatus };
