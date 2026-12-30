# Gyaansetu

Gyaansetu (ज्ञानसेतु: knowledge bridge) is a learning-accessibility app with a React/Vite website, Express/Mongoose API, and Chrome/Edge Manifest V3 extension. It supports English (India) and Hindi speech preferences.

## Requirements

- Node.js 18 or newer and npm
- A MongoDB Atlas cluster and database user
- A Google Gemini API key to enable live frame reading (optional; without it, frame reading returns a labelled stub)

## Server environment

Copy `server/.env.example` to `server/.env`. The API loads settings through dotenv; never put server secrets in the client or extension.

Required:

- `MONGODB_URI` — MongoDB Atlas connection string; percent-encode special characters in credentials.
- `JWT_SECRET` — a private signing secret. The old development default is rejected.
- `CLIENT_ORIGIN` — comma-separated website origins, for example `http://localhost:5173`. Development also permits `http://127.0.0.1:5173`.

Optional:

- `VISION_PROVIDER` — currently `gemini` (default).
- `VISION_API_KEY` — Gemini API key. If set, `VISION_MODEL` must also be set.
- `VISION_MODEL` — a model name returned by the model-list command below.
- `READ_FRAME_AUDIO` — set to `true` to enable optional ElevenLabs audio with frame reads; otherwise `false`.
- `ELEVENLABS_API_KEY` — required for optional synthesized audio.
- `ELEVENLABS_VOICE_ID` — optional ElevenLabs voice selection.

Add the server's deployment address to the Atlas network access list, and use a database user with only the permissions the application needs. `.env` files are ignored by Git; never commit them or share their contents.

## Commands

Install dependencies from the project folder:

```powershell
npm install
npm install --prefix server
npm install --prefix client
```

List models available to the configured Gemini key. Output contains only model names; choose one and set `VISION_MODEL` in `server/.env`:

```powershell
npm run list-models --prefix server
```

Check required settings, connect and ping Atlas, and make a small Gemini request:

```powershell
npm run check --prefix server
```

Scan tracked files for hard-coded database credentials and API keys. If the workspace has no Git index, the command scans source files in the workspace instead. It never reads `.env` files:

```powershell
npm run scan --prefix server
```

Run the API and website together:

```powershell
npm run dev
```

- Website: <http://localhost:5173>
- API health: <http://localhost:5000/health> (`db` reports `connected` or `disconnected`)
- API base: <http://localhost:5000/api>

Register a personal account in the website; the server does not seed a demo account.

Run backend tests:

```powershell
npm test --prefix server
```

The Jest/Supertest suite uses `mongodb-memory-server` for its own isolated database and mocked provider requests. It does not use real API keys or connect to Atlas.

Other checks:

```powershell
npm run test:extension
npm run test:playwright
npm run build --prefix client
npm run test:contrast --prefix client
npm run test:zip --prefix client
```

## Visual theme and accessibility

The website, extension popup, and on-page controls use a cream, deep-green, and sand palette. The extension's high-contrast and yellow-on-black reading themes remain available. Website ambient motion respects the operating system's reduced-motion preference, automatically reduces particles on slower frames, and stops while its tab is hidden.

## Load the extension unpacked

1. Download and extract the Gyaansetu ZIP from the website's Download page, or use the project's `extension` folder directly.
2. In Chrome, visit `chrome://extensions`; in Edge, visit `edge://extensions`.
3. Turn on **Developer mode**, choose **Load unpacked**, and select the extracted `gyaansetu-extension` folder (or this project's `extension` folder).
4. Pin Gyaansetu to the toolbar and log in with an account you registered on the website.

The extension's local API and website URLs are in `extension/config.js`. The ZIP builder packages the extension for download. Single-key shortcuts are **F** (focus mode), **G** (voice commands), and **H** (Read Screen; press again to stop). **Shift+/** opens and reads the shortcut list; **Esc** stops speech and closes panels. Optional browser backups are **Alt+Shift+F**, **Alt+Shift+G**, and **Alt+Shift+H**.

Single-key shortcuts are on by default and can be disabled or remapped in the extension popup. Chrome keeps previously assigned shortcuts when an extension update changes its defaults; existing installs may need to reassign the backups at `chrome://extensions/shortcuts`.

After reloading the extension, refresh every already-open learning-platform tab; Chrome does not inject reloaded content scripts into existing tabs.

## Troubleshooting

- **Sign-up or log-in says the API cannot be reached:** confirm `http://localhost:5000/health` responds, then check the API terminal. Atlas authentication failures require a valid `MONGODB_URI` (URL-encode special characters in the database username/password) and the server deployment IP must be allowed in the Atlas network access list. If `VISION_API_KEY` is set, also set a valid `VISION_MODEL`; otherwise clear the optional vision key. Restart `npm run dev` after correcting `server/.env`.

Open the extension popup and click **Run self-test**. It checks login, `/health` latency, profile status and `preferencesVersion`, the active platform, the content-script PING, video dimensions and `readyState`, frame capture status and size, the authenticated read-frame response and labelled-stub status, page-origin microphone permission and SpeechRecognition, and available English (India)/Hindi speech voices. Each failed item includes a one-line fix. Click **Copy results** to copy the checklist and timings.

- **Content script did not reply:** reload the extension, refresh the learning-platform tab, and run the test again.
- **No video or frame is black/protected:** wait for the lesson to play, try another frame, or use the lecture transcript/notes. DRM-protected frames may not be capturable.
- **API is unreachable:** start the API and check `http://localhost:5000/health`.
- **Read-frame returns a labelled stub:** set both `VISION_API_KEY` and a valid `VISION_MODEL` in `server/.env`, then restart the API.
- **Microphone is blocked:** grant microphone access to the learning-platform page origin in browser site settings; popup permission is not the page permission.
- **No suitable speech voice:** enable or install an `en-IN` or `hi-IN` system voice.

## Privacy and data

The service stores profile details, accessibility preferences, and extension sessions in the configured MongoDB database. The dashboard provides data export, extension-session disconnect, and account deletion. Frames are sent to the configured vision provider only when Read Screen is used; provider keys remain on the server.

## Further documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API](docs/API.md)
- [Setup](docs/SETUP.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md)
- Production extension URL placeholders: `extension/config.production.example.js`
