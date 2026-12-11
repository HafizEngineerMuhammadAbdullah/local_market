// src/models/business.model.js
// ============================================================================
// YOUR SQL GOES HERE.  Two functions, two queries.
// Same rules as user.model.js: ? placeholders, values in an array, no string
// joining. These are stubs until you replace the `throw` lines.
// ============================================================================
import pool from '../config/db.js';

/**
 * findBusinessByUserId(userId)
 *   Used by : GET /api/business/me, and after POST /api/business
 *   Input   : userId (number) - the owner's USER.user_id
 *   Returns : ONE object { business_id, business_name, city, phone, verified },
 *             or null if this user has no business profile yet.
 *   Table   : BUSINESS
 *   Hint    : SELECT those 5 columns ... WHERE user_id = ?
 *             (verified comes back as 0 or 1; the controller makes it true/false)
 */
export async function findBusinessByUserId(userId) {
  throw new Error('Not implemented: findBusinessByUserId');
}

/**
 * createBusiness({ userId, businessName, city, phone })
 *   Used by : POST /api/business
 *   Input   : userId (number), businessName, city (strings), phone (string or null)
 *   Returns : the new business_id (a number)
 *   Table   : BUSINESS  (columns: user_id, business_name, city, phone)
 *   Hint    : INSERT INTO BUSINESS (...) VALUES (?, ?, ?, ?)
 *             return result.insertId.  Passing null for phone stores NULL.
 *             You do not insert verified: it has a DEFAULT.
 *   Note    : do NOT catch the duplicate error here. BUSINESS.user_id is UNIQUE,
 *             and the controller turns that error into a 409.
 */
export async function createBusiness({ userId, businessName, city, phone }) {
  throw new Error('Not implemented: createBusiness');
}
