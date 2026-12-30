class HttpError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

function validationFields(error) {
  return error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
}

function sendZodError(res, error) {
  return res.status(400).json({
    error: { code: 'VALIDATION_ERROR', message: 'Please check the submitted fields.', fields: validationFields(error) }
  });
}

module.exports = { HttpError, validationFields, sendZodError };