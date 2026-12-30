# Setup

## Requirements

- Node.js 18 or newer
- MongoDB (Atlas or local) for a live API
- Optional: Google Gemini API key for live Read Screen
- Chrome or Edge 116+ for the unpacked extension

## Server

```powershell
copy server\.env.example server\.env
```

Fill `server/.env` with real values. Do not commit that file.

Required:

- `MONGODB_URI`
- `JWT_SECRET` (must not be the old development default)
- `CLIENT_ORIGIN` — comma-separated website origins, for example `http://localhost:5173`

Optional:

- `VISION_API_KEY` and `VISION_MODEL` together (live Gemini)
- `READ_FRAME_AUDIO`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`

```powershell
npm install
npm install --prefix server
npm install --prefix client
npm run dev
```

- Website: http://localhost:5173
- API: http://localhost:5000/api
- Health: http://localhost:5000/health

Register an account on the website. The API does not seed a demo user.

## Extension (unpacked)

1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable Developer mode → Load unpacked → select this project's `extension` folder.
3. Pin Gyaansetu and log in with the same account.
4. After reloading the extension, refresh already-open YouTube / pw.live / Unacademy tabs.

Local API URLs are in `extension/config.js`. For production, copy `extension/config.production.example.js` into `config.js` using your real HTTPS hosts, then add that API origin to `host_permissions` in `manifest.json` (for example `https://YOUR_API_HOST/*`). Do not invent hosts.

## Tests

```powershell
npm test --prefix server
npm run test:extension
```

Playwright (`npm run test:playwright`) needs Playwright browsers installed. The Jest suite uses `mongodb-memory-server` and mocked Gemini; it does not use Atlas or live keys.
