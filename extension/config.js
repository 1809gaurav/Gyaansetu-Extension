// Local development URLs. For production, copy values from config.production.example.js
// into this file using your real HTTPS hosts. After changing API_BASE's origin,
// also add that origin to "host_permissions" in manifest.json
// (for example "https://YOUR_API_HOST/*").
globalThis.AED_CONFIG = {
  API_BASE: 'http://localhost:5000/api',
  DASHBOARD_URL: 'http://localhost:5173/dashboard',
  SIGNUP_URL: 'http://localhost:5173/signup'
};
