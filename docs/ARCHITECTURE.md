# Architecture

Gyaansetu is a Manifest V3 Chrome/Edge extension plus an Express/Mongoose API. A Vite/React website lives in `client/` as the account and dashboard surface. This document describes the code as it exists, not a proposed rewrite.

## Components

| Piece | Role |
|---|---|
| `extension/` | Popup, service worker, content scripts. Owns session JWT in `chrome.storage.local`. |
| `server/` | Auth, profile, preferences, extension heartbeat, Gemini frame reading. |
| `client/` | Website for signup, dashboard, and preference editing. Not rebuilt by the extension workstream. |

## Extension data flow

1. Popup and content scripts send `chrome.runtime` messages.
2. `background.js` is the only caller of `AED_CONFIG.API_BASE`. Content scripts never see the JWT.
3. Effective settings = default prefs + cached profile `accessibilityPreferences` + local overrides (`aed_local`).
4. When the profile `preferencesVersion` changes, local accessibility overrides are cleared. Shortcut keys in `aed_local` are kept because they are not part of the MongoDB schema.
5. Read Screen captures a JPEG (video frame or cropped tab screenshot) and posts it to `POST /api/ai/read-frame`.

## Backend

- `server/src/index.js` loads env, connects MongoDB, listens on `PORT` (default 5000).
- Routes: `/api/auth`, `/api/user`, `/api/extension`, `/api/ai`, plus `/health`.
- Auth: bcrypt cost 12, JWT (`sub`, optional `sid` for extension sessions). Extension tokens expire in 30 days; website tokens in 7 days. Max five extension sessions per user.
- `authenticate` rejects tokens whose `sid` is missing from `user.extensionSessions`.
- Vision: Gemini when `VISION_API_KEY` is set; otherwise a labelled `Demo:` stub (`details.reason: demo_mode`). The extension treats that stub as an error, not as lecture text.

## Platforms

Content scripts match YouTube, `*.pw.live`, and `*.unacademy.com`.

- YouTube: dedicated adapter (player video, captions button, `yt-navigate-finish`).
- Physics Wallah and Unacademy: generic largest visible `<video>`, optional HTML5 `textTracks` for captions. No fabricated site-specific selectors.
