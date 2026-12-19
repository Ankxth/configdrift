export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

function send(res, status, message, details) {
  res.status(status).json({ error: { message, details } });
}

// Express only treats this as an error handler if it has all four arguments
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return send(res, 400, 'Validation failed', details);
  }
  if (err.name === 'CastError') return send(res, 400, `Invalid ${err.path}`);
  if (err.type === 'entity.parse.failed') return send(res, 400, 'Invalid JSON body');
  if (err.status >= 400 && err.status < 500) {
    return send(res, err.status, err.expose ? err.message : 'Bad request');
  }

  console.error(err.stack);
  send(res, 500, 'Something went wrong');
}
