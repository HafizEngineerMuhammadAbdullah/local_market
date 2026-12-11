// src/utils/validate.js - small input checkers. Each one either returns a
// clean value or throws HttpError(400), so controllers stay short.
import HttpError from './HttpError.js';

// Text that must be present, trimmed, and not longer than maxLength.
export function requiredString(value, field, maxLength) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new HttpError(400, `${field} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${field} must be at most ${maxLength} characters`);
  }
  return trimmed;
}

// Text that may be missing. Returns null when empty.
export function optionalString(value, field, maxLength) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') {
    throw new HttpError(400, `${field} must be text`);
  }
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${field} must be at most ${maxLength} characters`);
  }
  return trimmed;
}

// An email: required, lower-cased, and shaped like name@domain.tld.
export function validEmail(value) {
  const email = requiredString(value, 'email', 150).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'email is not valid');
  }
  return email;
}
