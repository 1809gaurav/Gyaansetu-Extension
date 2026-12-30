const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');
const extensionRoutes = require('./routes/extension');
const aiRoutes = require('./routes/ai');
const { notFound, errorHandler } = require('./middleware/errors');
const config = require('./config');

const app = express();
app.disable('x-powered-by');
// Hosting platforms sit behind a proxy; needed so rate limits see the real visitor IP.
if (config.nodeEnv === 'production') app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: config.clientOrigins, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization', 'If-None-Match'] }));
app.get('/health', (req, res) => res.json({
  ok: true,
  db: require('mongoose').connection.readyState === 1 ? 'connected' : 'disconnected'
}));
app.use('/api/ai/read-frame', express.json({ limit: '2mb' }));
app.use(express.json({ limit: '100kb' }));
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/extension', extensionRoutes);
app.use('/api/ai', aiRoutes);
// Production: the same server also serves the built website.
const webRoot = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(path.join(webRoot, 'index.html'))) {
  app.use(express.static(webRoot));
  app.get(/^\/(?!api(\/|$)|health$)[^.]*$/, (req, res) => res.sendFile(path.join(webRoot, 'index.html')));
}
app.use(notFound);
app.use(errorHandler);

module.exports = app;