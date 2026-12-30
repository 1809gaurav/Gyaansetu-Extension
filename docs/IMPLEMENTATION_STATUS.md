# Implementation status

Status reflects this workspace after reconstruction from the original project, plus the accessibility, security, and Gemini-error work described below.

## Preserved (original)

- Manifest V3 extension: popup login, JWT in the service worker, ETag profile sync, heartbeat, session logout, Read Screen capture, YouTube adapter, generic video fallback, voice commands, focus mode, control bar, self-test
- Express APIs listed in `docs/API.md`
- Session-aware JWT, bcrypt hashing, MongoDB User schema
- Labelled Gemini demo stub when no vision key is configured
- Popup quick settings as **local overrides**; dashboard `preferencesVersion` remains authoritative
- `client/` website left as reference; not rebuilt

Two-way popup → Mongo persistence was **not** added, to avoid fighting `preferencesVersion` clearing and because shortcut mappings are not in the API schema.

## Added or completed

| Item | Status |
|---|---|
| Lexend and OpenDyslexic (self-hosted woff2, popup select, `data-aed-font`) | Implemented |
| Bionic reading (toggle, skip controls/code, restore original text) | Implemented |
| Visual sound flashes (play/pause/ended/volume, ≥900ms gap, reduced-motion skip) | Implemented |
| Captions on non-YouTube | HTML5 `textTracks` only when the player exposes them |
| Auth login/signup rate limit (20 / 15 min / IP; skipped in tests) | Implemented |
| Gemini `reason`: bad_key, bad_model, rate_limited, timeout, network, provider_error | Implemented |
| Production URL placeholders (`config.production.example.js`, `.env.example`) | Implemented |
| Dedicated Physics Wallah / Unacademy adapters | **Not implemented** — login-walled player DOM not inspected; generic fallback kept |
| On-device OCR | **Not implemented** |
| Live Atlas / Gemini / ElevenLabs / Chrome load | **Not tested** in this pass (credentials and browser load required) |

## Test results (executed)

- `npm test --prefix server` — **Passed**: 3 suites, 30 tests (in-memory MongoDB, mocked Gemini).
- `npm run test:extension` — **Passed**: 41 tests (unit tests plus Playwright files that match `*.test.js`).
- Unpacked Chrome/Edge load, Atlas, live Gemini, ElevenLabs, YouTube/PW/Unacademy in a real browser — **Not tested**.

## Production blockers

- Real `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, and HTTPS API/website hosts
- Extension `host_permissions` for the deployed API origin
- Gemini key + model for live Read Screen
