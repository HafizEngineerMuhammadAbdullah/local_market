// src/models/user.model.js
// ============================================================================
// YOUR SQL GOES HERE.  Three functions, three queries.
//
// Every function below is a STUB: it throws an error until you replace the
// `throw` line with your own query. The controllers already call these
// functions, so once you fill one in, the matching endpoint starts to work.
//
// Rules for every query you write:
//   1. Put values in the query as ?  and pass them in an array:
//          pool.query('... WHERE email = ?', [email])
//      NEVER build SQL by joining strings together (that is SQL injection).
//   2. For a SELECT, pool.query returns [rows, fields].  rows is an array.
//   3. For an INSERT, pool.query returns [result, fields].  result.insertId
//      is the AUTO_INCREMENT id MySQL just created.
//
// See docs/slice1-walkthrough.md, section 3, for a worked example.
// ============================================================================
import pool from '../config/db.js';

/**
 * findUserByEmail(email)
 *   Used by : POST /api/auth/login
 *   Input   : email  (string, already trimmed and lower-case)
 *   Returns : ONE object { user_id, name, email, password_hash, role },
 *             or null when no user has that email.
 *   Table   : USER
 *   Hint    : SELECT the 5 columns ... WHERE email = ?
 *             rows is an array: return rows[0], or null if it is empty.
 */
export async function findUserByEmail(email) {
  throw new Error('Not implemented: findUserByEmail');
}

/**
 * findUserById(userId)
 *   Used by : GET /api/auth/me
 *   Input   : userId (number)
 *   Returns : ONE object { user_id, name, email, role }, or null if not found.
 *             It must NOT include password_hash.
 *   Table   : USER
 *   Hint    : same shape as the query above, but WHERE user_id = ?
 *             and without the password_hash column.
 */
export async function findUserById(userId) {
  throw new Error('Not implemented: findUserById');
}

/**
 * createUser({ name, email, passwordHash, role })
 *   Used by : POST /api/auth/register
 *   Input   : an object with name, email, passwordHash (already hashed) and role
 *   Returns : the new user's id (a number)
 *   Table   : USER  (columns: name, email, password_hash, role)
 *   Hint    : INSERT INTO USER (...) VALUES (?, ?, ?, ?)
 *             return result.insertId
 *   Note    : do NOT catch a duplicate-email error here. MySQL throws it
 *             because email is UNIQUE, and the controller turns it into a 409.
 */
export async function createUser({ name, email, passwordHash, role }) {
  throw new Error('Not implemented: createUser');
}
