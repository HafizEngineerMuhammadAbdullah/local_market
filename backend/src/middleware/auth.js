// src/middleware/auth.js - protects routes that need a logged-in user.
import jwt, { JsonWebTokenError } from 'jsonwebtoken';
import HttpError from '../utils/HttpError.js';

// Runs before a route. Expects the header:  Authorization: Bearer <token>
export function requireAuth(req, res, next) {
  // Node lowercases header names, so Authorization is req.headers.authorization. || '' avoids a crash when the header is missing. split(' ') cuts "Bearer abc.def.ghi" into ["Bearer", "abc.def.ghi"]; the [scheme, token] destructuring names the two parts.
  // No header, or a different style: 401.
  const header = req.headers.authorization || '';
  // [scheme, token] = [Authentication_Scheme,JsonWebToken]
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new HttpError(401, 'Login required');
  }

  try {
    // jwt.verify checks the signature and the expiry,
    const payload = jwt.verify(token, process.env.JWT_SECRET); // checks signature + expiry
    req.user = { userId: payload.userId, role: payload.role };  // later code can read req.user
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }
  // Forgetting next() would make the request hang forever.
  // next() passes control to the next function(may be a middleware) in the chain.
  next(); // everything fine: continue to the next function in the chain
}

// Builds a middleware that only lets the listed roles through.
// Usage:  router.post('/', requireAuth, requireRole('business'), handler)
// requireRole(...allowedRoles) is a function that returns a middleware.
export function requireRole(...allowedRoles) {//...allowedRoles collects the arguments into an array;like requireRole('business') gives ['business'].
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      throw new HttpError(403, 'You are not allowed to do this');
    }
    next();
  };
}
