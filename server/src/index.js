const app = require('./app');
const { connectDatabase } = require('./database');
const { port, isDemoMode } = require('./config');
const { redactMongoUris } = require('./utils/redact');

async function start() {
  const missing = ['MONGODB_URI', 'JWT_SECRET']
    .filter((name) => !process.env[name]?.trim());
  const demoModeReason = !process.env.VISION_API_KEY?.trim() && !process.env.VISION_MODEL?.trim()
    ? 'VISION_API_KEY missing; demo mode is on.'
    : process.env.VISION_API_KEY?.trim() && !process.env.VISION_MODEL?.trim()
      ? 'VISION_MODEL missing; demo mode is on.'
      : 'Live vision mode enabled.';
  console.info(`Server configuration: ${missing.length ? `${missing.join(', ')} missing.` : 'required env names present.'} ${demoModeReason}`);

  await connectDatabase();
  const server = app.listen(port, () => console.log(`Gyaansetu API listening at http://localhost:${port}`));
  const shutdown = async () => {
    server.close();
    const mongoose = require('mongoose');
    await mongoose.disconnect();
    process.exit(0);
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

start().catch((error) => {
  console.error('Could not start Gyaansetu API:', redactMongoUris(error.message || String(error)));
  process.exitCode = 1;
});