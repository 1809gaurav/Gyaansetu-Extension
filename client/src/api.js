const API_BASE = import.meta.env.VITE_API_BASE || (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api');

export class ApiError extends Error {
  constructor(response, payload) {
    super(payload?.error?.message || 'The request could not be completed.');
    this.status = response.status;
    this.code = payload?.error?.code;
    this.fields = payload?.error?.fields || [];
  }
}

export async function api(path, { token, ...options } = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      body: options.body !== undefined && !(options.body instanceof FormData) ? JSON.stringify(options.body) : options.body
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(`Cannot reach the Gyaansetu API at ${new URL(API_BASE, window.location.href).origin}. Start the API and check its MongoDB connection and server/.env settings.`);
    }
    throw error;
  }
  if (response.status === 304) return { notModified: true };
  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response, payload);
  return payload;
}

export function preferencePreset(needs = []) {
  const prefs = {};
  if (needs.includes('visual')) Object.assign(prefs, { theme: 'high-contrast', fontScale: 150 });
  if (needs.includes('hearing')) Object.assign(prefs, { captionsEnabled: true, visualFlashesEnabled: true });
  if (needs.includes('cognitive')) Object.assign(prefs, { focusModeEnabled: true, fontStyle: 'lexend' });
  if (needs.includes('motor')) Object.assign(prefs, { controlBarEnabled: true });
  return prefs;
}

export function fieldError(error, name) {
  return error?.fields?.find((field) => field.field === name)?.message;
}
