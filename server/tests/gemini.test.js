const { readFrame, reasonFromHttpStatus } = require('../src/services/providers/gemini');

describe('Gemini lecture-frame prompt', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('limits reading to lecture content and excludes page and player text', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{ text: '{"text":"x squared plus 2x equals 0","spokenText":"x squared plus 2x equals zero"}' }]
          }
        }]
      })
    });

    const result = await readFrame({
      imageBase64: 'dGVzdA==',
      lang: 'en-IN',
      apiKey: 'test-key',
      model: 'gemini-test-flash'
    });
    const request = JSON.parse(fetchMock.mock.calls[0][1].body);
    const prompt = request.contents[0].parts[0].text;

    expect(result).toEqual({
      text: 'x squared plus 2x equals 0',
      spokenText: 'x squared plus 2x equals zero'
    });
    expect(prompt).toContain('ONLY the lecture content inside the video frame');
    expect(prompt).toContain('whiteboard, slide, diagram, graph, formulas, and handwriting');
    expect(prompt).toContain('subtitles and closed captions');
    expect(prompt).toContain('video titles, descriptions, comments, browser UI');
    expect(prompt).toContain('mostly black or blank, return empty strings');
    expect(prompt).toContain('{"text": string, "spokenText": string}');
  });

  test('maps Gemini HTTP statuses to extension-facing reasons', () => {
    expect(reasonFromHttpStatus(401)).toBe('bad_key');
    expect(reasonFromHttpStatus(403)).toBe('bad_key');
    expect(reasonFromHttpStatus(404)).toBe('bad_model');
    expect(reasonFromHttpStatus(429)).toBe('rate_limited');
    expect(reasonFromHttpStatus(503)).toBe('provider_error');
  });

  test('marks quota errors as rate_limited and key errors as bad_key', async () => {
    const fetchMock = jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce({ ok: false, status: 429 })
      .mockResolvedValueOnce({ ok: false, status: 401 });
    await expect(readFrame({
      imageBase64: 'dGVzdA==',
      lang: 'en-IN',
      apiKey: 'test-key',
      model: 'gemini-test-flash'
    })).rejects.toMatchObject({ code: 'AI_UNAVAILABLE', reason: 'rate_limited', status: 429 });
    await expect(readFrame({
      imageBase64: 'dGVzdA==',
      lang: 'en-IN',
      apiKey: 'bad-key',
      model: 'gemini-test-flash'
    })).rejects.toMatchObject({ code: 'AI_UNAVAILABLE', reason: 'bad_key', status: 502 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
