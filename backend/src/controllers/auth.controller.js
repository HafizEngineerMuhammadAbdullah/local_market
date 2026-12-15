// src/controllers/auth.controller.js - register, login, who-am-I.
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken'; 
import HttpError from '../utils/HttpError.js';
import { requiredString, validEmail } from '../utils/validate.js';
import { createUser, findUserByEmail, findUserById } from '../models/user.model.js';


const BCRYPT_ROUNDS = 10;                  // cost factor of the password hash
// admin is missing on purpose, so nobody can register as an admin. 
const ALLOWED_ROLES = ['user', 'business']; // 'admin' can never be chosen here

// Only these fields ever leave the server. password_hash is never included.
function toPublicUser(row) {
  return { user_id: row.user_id, name: row.name, email: row.email, role: row.role };
}


export async function register(req, res) {
  // || {} prevents a crash and lets validation answer 400 (tested)
  const body = req.body || {}; // Express 5: req.body is undefined when no JSON was sent

  // Name and email are validated with the helpers.
  const name = requiredString(body.name, 'name', 100);
  const email = validEmail(body.email);
  const password = body.password;
  const role = body.role;

  // Passwords are NOT trimmed: spaces are allowed characters.
  if (typeof password !== 'string' || password.length < 6) {
    throw new HttpError(400, 'password must be at least 6 characters');
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new HttpError(400, 'password is too long (at most 72 bytes)'); // bcrypt limit
  }
  if (!ALLOWED_ROLES.includes(role)) {
    throw new HttpError(400, "role must be 'user' or 'business'");
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);//the slow, salted hash

  let userId;
  try {
    userId = await createUser({ name, email, passwordHash, role });
  } catch (error) {
    // The UNIQUE constraint on USER.email makes MySQL refuse a duplicate.
    if (error.code === 'ER_DUP_ENTRY') {
      throw new HttpError(409, 'Email is already registered');
    }
    throw error; // anything else is a real bug: let errorHandler answer 500
  }

  // 201 means "created". The user object is built from our own validated values.
  res.status(201).json({ user: { user_id: userId, name, email, role } });
}

export async function login(req, res) {
  const body = req.body || {};
  // Email is trimmed and lower-cased (so it matches how we stored it). The password only needs to be a non-empty string.
  const email = requiredString(body.email, 'email', 150).toLowerCase();
  const password = body.password;
  if (typeof password !== 'string' || password === '') {
    throw new HttpError(400, 'password is required');
  }

  const user = await findUserByEmail(email);// this is my query
  // If the email is unknown there is no hash to compare, so the check fails.
  const passwordOk = user ? await bcrypt.compare(password, user.password_hash) : false;

  if (!passwordOk) {
    // Same message for "no such email" and "wrong password" on purpose.
    throw new HttpError(401, 'Invalid email or password');
  }

  // jwt.sign(payload, secret, options) builds the token.
  const token = jwt.sign(
    { userId: user.user_id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  res.json({ token, user: toPublicUser(user) });
}

// me: req.user.userId was set by requireAuth. We load the user from the database so the answer is current. If the account was deleted since the token was issued, answer 401.
export async function me(req, res) {
  const user = await findUserById(req.user.userId); // req.user was set by requireAuth
  if (!user) {
    throw new HttpError(401, 'This account no longer exists');
  }
  res.json({ user: toPublicUser(user) });
}
