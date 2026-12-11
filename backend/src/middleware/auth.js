// src/middleware/auth.js - protects routes that need a logged-in user.
import jwt from 'jsonwebtoken';
import HttpError from '../utils/HttpError.js';

// Runs before a route. Expects the header:  Authorization: Bearer <token>
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new HttpError(401, 'Login required');
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET); // checks signature + expiry
    req.user = { userId: payload.userId, role: payload.role };  // later code can read req.user
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }

  next(); // everything fine: continue to the next function in the chain
}

// Builds a middleware that only lets the listed roles through.
// Usage:  router.post('/', requireAuth, requireRole('business'), handler)
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      throw new HttpError(403, 'You are not allowed to do this');
    }
    next();
  };
}
