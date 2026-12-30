const { ZodError } = require('zod');

function notFound(req, res) {
  return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'The requested resource was not found.' } });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Please check the submitted fields.',
        fields: error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }))
      }
    });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds the allowed size.' } });
  }
  if (error.code === 11000) {
    return res.status(409).json({ error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' } });
  }
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Please check the submitted fields.' } });
  }
  const status = error.status || 500;
  const code = error.code || (status === 401 ? 'UNAUTHENTICATED' : status === 403 ? 'FORBIDDEN' : 'SERVER_ERROR');
  const reason = error.reason || (status === 429 ? 'rate_limited' : status === 504 || status === 408 ? 'timeout' : status >= 500 ? 'provider_error' : undefined);
  if (status >= 500) console.error(`API request failed with HTTP ${status} (${code}).`);
  return res.status(status).json({
    error: {
      code,
      message: status >= 500 ? 'An unexpected server error occurred.' : error.message,
      ...(reason ? { reason } : {}),
      ...(error.fields ? { fields: error.fields } : {})
    }
  });
}

module.exports = { notFound, errorHandler };