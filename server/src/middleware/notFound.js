import { httpError } from './errorHandler.js';

export function notFound(req, res, next) {
  next(httpError(404, 'Route not found'));
}
