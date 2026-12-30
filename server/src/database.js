const mongoose = require('mongoose');
const User = require('./models/User');
const config = require('./config');

async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
  await User.createIndexes();
  console.info(`Connected to MongoDB, database: ${mongoose.connection.name}`);
}

async function disconnectDatabase() {
  await mongoose.disconnect();
}

module.exports = { connectDatabase, disconnectDatabase };
