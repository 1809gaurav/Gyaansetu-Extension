# API

Base URL is the server origin plus `/api`. JSON bodies. Authenticated routes require `Authorization: Bearer <token>`.

## Health

`GET /health` → `{ ok: true, db: "connected" | "disconnected" }`

## Auth

`POST /api/auth/signup`  
Body: `{ name, email, password, consent: true }`  
Password min 8. Returns `{ token, user }` (7-day JWT). Duplicate email → `409 EMAIL_EXISTS`.  
Rate limited: 20 requests / 15 minutes per IP (skipped in automated tests).

`POST /api/auth/login`  
Body: `{ email, password, client?: "web" | "extension", deviceLabel? }`  
Wrong credentials → `401 UNAUTHENTICATED`.  
`client: "extension"` creates a session `sid`, returns `{ token, sessionId, user }` (30-day JWT). Same rate limit as signup.

## User (authenticated)

`GET /api/user/profile` — full public profile. Supports `ETag` / `If-None-Match` (`304`).

`PATCH /api/user/profile` — name, age, gender, targetExam, favoriteResources, disabilityTypes, customDisabilityDescription, onboardingCompleted.

`PUT /api/user/preferences` — partial accessibility prefs; increments `preferencesVersion`. Fields include theme, fontStyle (`system` | `lexend` | `opendyslexic`), fontScale (100–250), ttsSpeed, speechLang, focusModeEnabled, controlBarEnabled, captionsEnabled, visualFlashesEnabled, bionicReadingEnabled.

`GET /api/user/sessions` — extension sessions.

`DELETE /api/user/sessions/:sid` — revoke one session. That JWT then fails authentication.

`GET /api/user/export` — account export.

`DELETE /api/user` — body `{ password }`; deletes the account.

## Extension

`POST /api/extension/heartbeat` — requires an extension session token (`sid`). Updates `lastSyncedAt`. Returns `{ preferencesVersion }`.

## AI

`POST /api/ai/read-frame`  
Body: `{ imageBase64, lang: "en-IN" | "hi-IN" | "en-US" }`. JPEG only, decoded size ≤ 1,000,000 bytes. Limit 10 requests / minute / user.

Success: `{ text, spokenText, audioBase64? }`.  
No vision key: `{ text: "Demo: …", spokenText, details: { reason: "demo_mode" } }`.  
Provider failures use `AI_UNAVAILABLE` with `reason`: `bad_key`, `bad_model`, `rate_limited`, `timeout`, `network`, or `provider_error`.

`POST /api/ai/speak` — optional ElevenLabs TTS when configured.

## Error shape

`{ error: { code, message, reason?, fields? } }`
