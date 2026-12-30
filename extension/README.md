# Gyaansetu – Browser Extension (v1.0.0, hackathon build)

Chrome / Edge, Manifest V3. Works on YouTube, Physics Wallah and Unacademy.

## Install (unpacked)
1. Unzip this folder.
2. Open `chrome://extensions`, turn on **Developer mode**.
3. Click **Load unpacked** and choose the `gyaansetu-extension` folder.
4. Pin the Gyaansetu icon to the toolbar.
5. After reloading the extension, refresh any already-open learning-platform tabs. Existing tabs do not receive reloaded content scripts automatically.

## Connect your real API
1. In `config.js` set `API_BASE`, `DASHBOARD_URL`, and `SIGNUP_URL`.
2. If the API origin is not `http://localhost:5000`, add it to `host_permissions` in `manifest.json`
   (for example `https://your-api.onrender.com/*`) and reload the extension.
3. The API must provide (see the Website & API PRD):
   - `POST /api/auth/login` with `{ email, password, client: "extension", deviceLabel }` returning `{ token, sessionId, user }`
   - `GET /api/user/profile` (supports `ETag` / `If-None-Match`) returning the profile with `accessibilityPreferences` and `preferencesVersion`
   - `POST /api/extension/heartbeat`
   - `DELETE /api/user/sessions/:sid` (used on log out, best effort)
   - `POST /api/ai/read-frame` with `{ imageBase64, lang }` returning `{ text, spokenText, audioBase64? }`
     (`audioBase64` is optional: return MP3 audio from ElevenLabs there and the extension will play it,
     falling back to the browser voice if playback fails)

## Shortcuts
| Action | Default |
|---|---|
| Focus mode | F (backup Alt+Shift+F) |
| Voice commands on/off | G (backup Alt+Shift+G) |
| Read the video on screen aloud; press again to stop | H (backup Alt+Shift+H) |
| Show and read shortcut list | ? (Shift+/) |
| Stop speech / close panels | Esc |

Single-key shortcuts can be disabled or remapped in the popup. Chrome keeps previously assigned shortcuts after extension updates; existing installs may need to reassign the Alt+Shift backups at `chrome://extensions/shortcuts`.

Voice commands: pause, play, rewind / forward (with seconds), speed 1.5, faster, slower, mute, unmute,
fullscreen, exit fullscreen, captions on/off, focus mode on/off, read screen, stop listening.
A few Hindi words (ruko, roko, chalao, shuru, aage, peeche) are accepted.

## What is built
- Popup: login, sync status, quick toggles (including reading font, bionic reading, visual flashes), text size, speech language, shortcut list
- Background worker: auth, cached profile, ETag sync, 15-minute alarm, refresh on tab focus, tab capture + crop + API call
- Content: high contrast and yellow-on-black, Lexend/OpenDyslexic, bionic reading, visual media flashes, focus mode (YouTube selectors), large control bar, font scaler
  (YouTube text regions), auto captions on YouTube (and HTML5 textTracks elsewhere), voice commands, Read Screen with on-page text panel
- Logged-out mode: everything works with the popup quick settings

## Not built yet / known gaps
- Physics Wallah and Unacademy still use the generic largest-video finder. Dedicated adapters were not added because their logged-in player DOM was not available to inspect; do not invent selectors.
- Live captions on PW/Unacademy only work if the player exposes HTML5 `textTracks`. YouTube still uses the native captions button.
- On-device OCR fallback is not implemented.
- Popup quick settings remain local overrides. Dashboard `preferencesVersion` remains authoritative for cloud prefs. Shortcut mappings are extension-only.
- Read Screen uses the video frame where possible; if a tab screenshot is required, it crops the displayed video content and hides page/player overlays. Iframe video positions are resolved through the parent frame.
- Brave disables speech recognition, so voice commands will not work there.

## Test checklist
1. Log in with a registered account, open a YouTube video, and confirm your saved accessibility preferences apply.
2. Toggle focus mode (F): sidebar and comments hide, "Exit focus mode" button appears.
3. Press G, allow the mic, say "pause", "rewind 10 seconds", "speed 1.5".
4. Press ? (Shift+/) to read the shortcut list. Esc stops speech.
5. With the backend running: log in, check the dashboard shows the device, then press H on a
   non-DRM video with writing on screen.

## Troubleshooting

Open the popup and click **Run self-test**. It checks login, API `/health` latency, profile status and
`preferencesVersion`, the active platform, content-script PING, video dimensions and `readyState`, frame capture
status/size, the authenticated read-frame response and `Demo:` marker, page-origin microphone permission and
SpeechRecognition, and available English (India)/Hindi voices. Failed items include a one-line fix. Click
**Copy results** to copy the full checklist and total timing.

- If the content script does not reply, reload the extension and refresh the learning-platform tab.
- If no video is found, wait for the lesson to load and run the test again.
- A black or tainted frame may be DRM-protected; use the lecture transcript or notes.
- If `/health` is unreachable, start the API and visit `http://localhost:5000/health`.
- If Read Screen reports a labelled demo response, configure a Gemini key and model in `server/.env` and restart the API.
- Microphone permission must be granted to the page origin, not the extension popup.
- Enable/install an `en-IN` or `hi-IN` system voice if the speech check finds none.
