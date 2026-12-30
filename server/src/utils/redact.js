function redactMongoUris(message) {
  return message.replace(/mongodb(?:\+srv)?:\/\/[^\s'"]+/gi, (connectionString) => {
    try {
      const parsed = new URL(connectionString);
      return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
    } catch {
      return '<MongoDB connection string>';
    }
  });
}

module.exports = { redactMongoUris };
