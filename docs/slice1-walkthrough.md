# Slice 1 Walkthrough - accounts, login, and your first SQL

**What this slice adds:** register, login, "who am I", and the business profile.
**Your part:** write 5 SQL queries (in `models/`). Everything else is already wired up.
**DBMS ideas it shows:** UNIQUE constraints doing real work, INSERT/SELECT with parameters,
AUTO_INCREMENT ids, and how constraint errors reach the application.

---

## 1. How a protected request travels

Slice 0 had one step between the route and the controller. Slice 1 adds **middleware in the chain**:

```
POST /api/business   (header: Authorization: Bearer <token>)
   |
   v
 app.js          express.json() turns the body into req.body
   |
   v
 business.routes.js:   router.post('/', requireAuth, requireRole('business'), createBusinessProfile)
   |
   +--> requireAuth     checks the token. Valid? sets req.user and calls next().
   |                    Not valid? throws 401 and the chain STOPS.
   +--> requireRole     is req.user.role 'business'? yes -> next(). No -> throws 403.
   +--> controller      validates input, calls the model, sends the JSON answer
            |
            v
         model          your SQL  ->  MySQL
```

Any function in the chain can stop the request by throwing an `HttpError`; Express then jumps straight to
`errorHandler`, which sends `{ "error": "..." }` with the right status code.

---

## 2. New ideas

### 2.1 Passwords are hashed, never stored

A **hash** is a one-way scramble: you can turn a password into a hash, but you cannot turn the hash back
into the password. We store only the hash, so even someone who reads the database cannot read passwords.

We use **bcrypt** (the `bcryptjs` library). Three facts to know:
- It adds a random **salt** to every password before hashing, so two users with the same password get
  different hashes. The salt is stored *inside* the hash string.
- The number `10` (`BCRYPT_ROUNDS`) is the **cost**: bcrypt does 2^10 rounds of work, on purpose slow, which
  makes guessing passwords expensive for an attacker.
- A bcrypt hash is always 60 characters, like `$2b$10$...`. Your `password_hash VARCHAR(255)` column is bigger than needed, which is fine.

To log in we do **not** hash the typed password and compare strings ourselves. `bcrypt.compare(typed, storedHash)`
reads the salt out of the stored hash, re-hashes the typed password, and compares.
bcrypt only uses the first **72 bytes** of a password, so we reject longer ones.

### 2.2 JWT: how the server remembers you are logged in

HTTP has no memory: each request is a stranger. After a successful login the server gives the client a
**token** (a JWT, JSON Web Token). The client sends it back in every request, and the server checks it.

A JWT is three parts joined by dots: `header.payload.signature`.
- The **payload** holds our claims: `{ "userId": 1, "role": "business", "exp": ... }` (`exp` = expiry time).
- The **signature** is computed from the header and payload using `JWT_SECRET`.
- The payload is only **encoded, not encrypted**: anyone can read it (try pasting a token into jwt.io).
  So never put secrets in a token. But nobody can *change* it without the secret, because the signature
  would stop matching. That is what makes it trustworthy.

The server stores nothing: it just verifies the signature and expiry. The client sends the token in the header:
`Authorization: Bearer <token>`.

### 2.3 401 versus 403

- **401 Unauthorized**: "I don't know who you are" (no token, bad token, expired token, wrong password).
- **403 Forbidden**: "I know who you are, but you may not do this" (a `user` trying to create a business).

### 2.4 Never trust the client: validation

Anything in `req.body` can be anything: missing, the wrong type, huge. The controllers check every field
before using it and answer `400` with a clear message. `utils/validate.js` holds the small checkers.

### 2.5 SQL injection, and why we use `?`

Imagine building a query by joining strings:
```js
// DANGEROUS - never do this
'SELECT * FROM USER WHERE email = \'' + email + '\''
```
If someone sends the email `' OR '1'='1`, the query becomes `... WHERE email = '' OR '1'='1'`, which matches
**every** user. That is **SQL injection**. The fix is a **placeholder**:
```js
pool.query('SELECT * FROM USER WHERE email = ?', [email])
```
The `?` is filled in by the driver as a *value*, never as SQL code, so the text `' OR '1'='1` is just a strange email
that matches nobody. (I tested exactly this attack against the login endpoint; it returns 401.)

### 2.6 Let the database enforce rules, then translate the error

Two emails must never be equal, so the column is `UNIQUE`. We do **not** first SELECT to check and then INSERT:
two simultaneous requests could both pass the check. Instead we just INSERT, and when MySQL refuses because of
the UNIQUE constraint it throws an error with `error.code === 'ER_DUP_ENTRY'`. The controller catches that one
code and answers `409`. The same trick enforces one business profile per user. The constraint is the single source of truth.

(Emails are also converted to lower case before saving, and the column's collation is case-insensitive, so
`ALI@x.com` and `ali@x.com` count as the same email. I tested that.)

### 2.7 What `pool.query` returns

| Query | `await pool.query(...)` gives | You use |
|---|---|---|
| `SELECT` | `[rows, fields]` | `rows`: an array of objects, one per row (empty array if none) |
| `INSERT` | `[result, fields]` | `result.insertId`: the new AUTO_INCREMENT id |

---

## 3. YOUR TASK: write 5 queries

Open `backend/src/models/user.model.js` and `business.model.js`. Each function has a comment with its
**spec**. Replace the `throw new Error(...)` line with your code.

| # | Function | File | Kind | Returns |
|---|---|---|---|---|
| 1 | `createUser` | user.model.js | INSERT | new `user_id` |
| 2 | `findUserByEmail` | user.model.js | SELECT | one row incl. `password_hash`, or `null` |
| 3 | `findUserById` | user.model.js | SELECT | one row **without** `password_hash`, or `null` |
| 4 | `createBusiness` | business.model.js | INSERT | new `business_id` |
| 5 | `findBusinessByUserId` | business.model.js | SELECT | one row, or `null` |

### Worked example (on a different table, so you adapt it yourself)

```js
import pool from '../config/db.js';

// SELECT: find one category by its slug
export async function findCategoryBySlug(slug) {
  const sql = 'SELECT category_id, name, slug FROM CATEGORY WHERE slug = ?';
  const [rows] = await pool.query(sql, [slug]);   // [slug] fills the ?
  return rows[0] || null;                         // first row, or null when rows is empty
}

// INSERT: add a category and return its new id
export async function createCategory(name, slug) {
  const sql = 'INSERT INTO CATEGORY (name, slug) VALUES (?, ?)';
  const [result] = await pool.query(sql, [name, slug]); // one value per ?, in order
  return result.insertId;
}
```

Reading it line by line:
- `const sql = '...'` keeps the query in a variable so it is easy to read and to copy into Workbench.
- `?` marks where a value goes; the array is the list of values **in the same order**.
- `const [rows] = ...` takes the first item of the pair `[rows, fields]` (array destructuring).
- `rows[0] || null`: if `rows` is empty, `rows[0]` is `undefined`, so `||` gives `null`.

**Always try the query in MySQL Workbench first**, with real values, before putting it in the code
(for example `SELECT ... FROM USER WHERE email = 'ali@example.com';`). When it works there, replace the value with `?`.

**Suggested order:** `createUser` (test register) -> `findUserByEmail` (test login) -> `findUserById` (test me) ->
`createBusiness` + `findBusinessByUserId` (test business).

**Stuck?** Tell me which function and what you tried. I will give hint 1 (what to look at), then hint 2 (the shape of
the query), and the full answer only if you ask for it.

---

## 4. Setup

1. In the `backend` folder run:
   ```
   npm install bcryptjs jsonwebtoken
   ```
   `bcryptjs` hashes passwords. `jsonwebtoken` creates and checks tokens. npm adds both to `package.json` for you.
2. Copy the files from the `slice1-files` folder over your project (they go in the same paths; the zip keeps the
   folder structure). This **replaces** `server.js`, `src/app.js` and `src/middleware/errorHandler.js`
   (changed) and **adds** the rest. If you edited those three files yourself, tell me first.
3. Make a real secret. In a terminal:
   ```
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
   Paste the output as `JWT_SECRET=...` in `backend/.env`. (Anyone who knows this value can forge tokens. Never commit it.)
4. `npm run dev`. It starts fine even before you write any SQL; endpoints answer `500` and the terminal says
   `Not implemented: <function name>`. That message tells you what is still missing.

---

## 5. Every new or changed file, explained

### 5.1 `src/utils/HttpError.js`
```js
export default class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
```
`class HttpError extends Error` makes our own kind of error that **is an** `Error` plus extras. The `constructor` runs when you
write `new HttpError(404, 'Not found')`. `super(message)` hands the message to the normal `Error` so `err.message` works.
`this.status = status` adds the HTTP status. `errorHandler` reads `err.status`.

### 5.2 `src/utils/validate.js`
- `requiredString(value, field, maxLength)`: `typeof value !== 'string'` rejects numbers, objects and `undefined`;
  `value.trim() === ''` rejects empty or spaces-only text. It then trims and checks the length, and returns the clean text.
  Throwing `HttpError(400, ...)` stops the request with a clear message.
- `optionalString(...)`: same, but a missing or empty value is allowed and becomes `null` (this is how an omitted phone number becomes SQL `NULL`).
- `validEmail(value)`: reuses `requiredString`, lower-cases, then tests the pattern `^[^\s@]+@[^\s@]+\.[^\s@]+$`:
  "one or more non-space, non-@ characters, an @, more of them, a dot, more of them". It is a simple sanity check, not a full email standard.

### 5.3 `src/middleware/auth.js`
```js
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
```
Node lowercases header names, so `Authorization` is `req.headers.authorization`. `|| ''` avoids a crash when the header is
missing. `split(' ')` cuts `"Bearer abc.def.ghi"` into `["Bearer", "abc.def.ghi"]`; the `[scheme, token]` destructuring names the two parts.
```js
  if (scheme !== 'Bearer' || !token) { throw new HttpError(401, 'Login required'); }
```
No header, or a different style: 401.
```js
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { userId: payload.userId, role: payload.role };
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }
  next();
```
`jwt.verify` checks the signature **and** the expiry, and throws if either fails (forged, edited, garbage, expired: all land in `catch`).
On success we attach `req.user` so later functions know who is calling. `next()` passes control to the next function in the chain.
Forgetting `next()` would make the request hang forever.

`requireRole(...allowedRoles)` is a function that **returns** a middleware. `...allowedRoles` collects the arguments into an array;
`requireRole('business')` gives `['business']`. The returned function checks `allowedRoles.includes(req.user.role)`, else 403.
It must come **after** `requireAuth` in the chain, because it needs `req.user`.

### 5.4 `src/controllers/auth.controller.js`

**Top of the file**
- `BCRYPT_ROUNDS = 10`: the cost factor from 2.1.
- `ALLOWED_ROLES = ['user', 'business']`: `admin` is missing on purpose, so nobody can register as an admin.
- `toPublicUser(row)`: builds a new object with exactly four fields. Even if a database row contains `password_hash`, it can never
  leak, because only the listed fields are copied.

**`register`**
- `const body = req.body || {}`: in Express 5, `req.body` is `undefined` when no JSON was sent. `|| {}` prevents a crash and lets validation answer 400 (tested).
- Name and email are validated with the helpers. The password is checked by hand because it must **not** be trimmed (spaces are legal password characters):
  at least 6 characters and at most 72 **bytes** (`Buffer.byteLength` counts bytes, which matters for non-English characters).
- `ALLOWED_ROLES.includes(role)`: anything else, including a missing role or `'admin'`, is 400.
- `await bcrypt.hash(password, BCRYPT_ROUNDS)`: the slow, salted hash. `await` because it takes real time.
- `try { userId = await createUser(...) } catch (error) { ... }`: calls **your** model. If MySQL throws `ER_DUP_ENTRY` we answer 409.
  `throw error` re-throws anything else, so real bugs become a 500 and are not hidden.
- `res.status(201).json({ user: {...} })`: 201 means "created". The user object is built from our own validated values.

**`login`**
- Email is trimmed and lower-cased (so it matches how we stored it). The password only needs to be a non-empty string.
- `await findUserByEmail(email)` is **your** query.
- `user ? await bcrypt.compare(...) : false`: the ternary reads "if a user was found, compare passwords, otherwise the check fails".
- One shared message, `Invalid email or password`, for both failure types, so an attacker cannot use the login form to find out which emails are registered.
- `jwt.sign(payload, secret, options)` builds the token. The payload carries `userId` and `role`; `expiresIn` comes from `.env` (default 7 days).
- The answer is `{ token, user }`. The frontend will store the token and send it back.

**`me`**: `req.user.userId` was set by `requireAuth`. We load the user from the database so the answer is current. If the account was deleted
since the token was issued, answer 401.

### 5.5 `src/controllers/business.controller.js`
- `toBusiness(row)`: copies five fields and converts `verified` with `Boolean(row.verified)`, because MySQL stores BOOLEAN as `0`/`1`
  but the contract promises `true`/`false`.
- `createBusinessProfile`: validates the fields (`phone` optional), passes `req.user.userId` as the owner (taken from the **token**, not from the request body, so a
  client cannot create a profile for someone else), and maps `ER_DUP_ENTRY` to 409 ("already has a profile").
  It then **reads the row back** with `findBusinessByUserId`, so the response shows what MySQL really stored (including the `verified` default).
- `getMyBusiness`: 404 when `findBusinessByUserId` returns `null`.

### 5.6 `src/routes/auth.routes.js` and `business.routes.js`
Same idea as `health.routes.js`. The new part is the list of functions in one route: they run **left to right**, so
`router.get('/me', requireAuth, me)` means "check the token first, then run `me`".

### 5.7 Changes to files you already have

**`src/app.js`**: two new `import` lines and two new `app.use(...)` lines mount `/api/auth` and `/api/business`.
The URL a request needs is *mount path + router path*: `/api/auth` + `/register` = `/api/auth/register`.

**`server.js`**: at the start of `start()`, `if (!process.env.JWT_SECRET) { ...; process.exit(1); }`. Without a secret, tokens could be forged, so the
server refuses to start instead of running unsafely.

**`src/middleware/errorHandler.js`**: now `if (status >= 500) console.error(err); else console.log(one short line)`.
Expected mistakes (wrong password, bad input) print one line like `POST /api/auth/login -> 401: Invalid email or password`, so a real
bug, which still prints a full stack trace, stands out. For 500 errors the client still gets only the generic message.

---

## 6. Test checklist (Thunder Client)

Set the header `Content-Type: application/json` on requests with a body (Thunder Client usually does this for you when you choose a JSON body).
For protected requests open the **Auth** tab, choose **Bearer**, paste the token.

| # | Request | Expect |
|---|---|---|
| 1 | `POST /api/auth/register` `{"name":"Ali Khan","email":"ali@example.com","password":"secret123","role":"business"}` | **201**, user object, no password anywhere |
| 2 | In Workbench: `SELECT user_id, email, password_hash FROM USER;` | hash starts with `$2b$10$`, 60 characters |
| 3 | Register again with `"email":"ALI@example.com"` | **409** `Email is already registered` |
| 4 | Register with: no name / email `abc` / password `123` / role `admin` / no role / no body at all | **400** each time, never 500 |
| 5 | `POST /api/auth/login` correct email and password | **200**, `token` and `user` |
| 6 | Paste the token into jwt.io (payload only, never real production tokens) | you can read `userId`, `role`, `exp`; no password |
| 7 | Login with a wrong password, then with an unknown email | **401**, **same** message both times |
| 8 | Login with email `' OR '1'='1` and the same as password | **401** (the injection fails because of `?`) |
| 9 | `GET /api/auth/me` with no token | **401** `Login required` |
| 10 | `GET /api/auth/me` with the Bearer token | **200** user |
| 11 | `GET /api/auth/me` after changing one letter **in the middle** of the token | **401** `Invalid or expired token` |
| 12 | Register a second person with `"role":"user"`, log in, `POST /api/business` with **their** token | **403** |
| 13 | `POST /api/business` `{"business_name":"Ali Traders","city":"Karachi","phone":"0300-1234567"}` with Ali's token | **201**, `"verified": false` |
| 14 | Send #13 again | **409** `Business profile already exists` |
| 15 | `GET /api/business/me` with Ali's token | **200** |
| 16 | Register a third `business` user (no profile yet), log in, `GET /api/business/me` | **404** |
| 17 | In Workbench: `SELECT u.name, b.business_name FROM USER u JOIN BUSINESS b ON b.user_id = u.user_id;` | your first JOIN: Ali / Ali Traders |

**Experiment (expiry):** in `.env` set `JWT_EXPIRES_IN=10s`, restart, log in, wait 15 seconds, call `/api/auth/me`. You get 401.
Put it back to `7d` afterwards.

## 7. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Cannot find package 'bcryptjs'` | install step skipped | `npm install bcryptjs jsonwebtoken` inside `backend/` |
| `JWT_SECRET is missing` | not in `.env` | add the line, restart |
| `Internal server error` and the terminal says `Not implemented: ...` | that stub is not filled in yet | write that query |
| `500` and a terminal error like `ER_PARSE_ERROR` | typo in your SQL | copy the query into Workbench and run it there |
| `Unknown column ...` | column name differs from `schema.sql` | check the table in Workbench |
| `Column count doesn't match value count` | number of `?` differs from the number of columns | count both lists |
| A column is unexpectedly `NULL`, or `Column 'x' cannot be null` | a value you passed in the array was `undefined` (usually a typo in a variable name). `pool.query` silently turns `undefined` into `NULL` instead of complaining | `console.log` the values array before the query; to store NULL on purpose pass `null` |
| Always 401 on protected routes | missing `Bearer ` prefix, or the token came from a run with another `JWT_SECRET` | log in again, check the header |

## 8. What I tested, and what I could not

**Tested:** I wrote my own versions of your five queries and ran **36 automated checks** against a real database
(Node 22, MariaDB 10.11): every status code in the API contract for Slice 1, validation failures, duplicate emails in different letter case,
password stored as a 60-character bcrypt hash, tokens that are garbage / signed with another secret / expired / missing the `Bearer` prefix,
the SQL injection attempt, a missing request body and malformed JSON (both answer 400, never 500), and a plain user being refused (403) on the business route.
I also checked that with the stubs unfilled the server stays up and names the missing function.

**Not tested:** your machine (Node 24, MySQL). **Your** SQL is yours: the checklist above is how you verify it, and my test cases map onto it.

**Known simplification:** login skips the bcrypt step when the email does not exist, so a very precise timing measurement could in theory
reveal which emails exist. That is outside what this course project needs.

## 9. Check yourself (viva-style)

1. Why do we store a hash instead of the password, and why can the server still check a login?
2. Can someone read the payload of a JWT? Can they change it? Why or why not?
3. What is the difference between 401 and 403? Give one example from this slice of each.
4. Why do we INSERT and catch `ER_DUP_ENTRY` instead of running a SELECT first to see if the email exists?
5. What does `?` do in a query, and what attack does it prevent?
6. Why does `createBusinessProfile` take the owner from `req.user.userId` and not from `req.body`?

<details><summary>Answers</summary>

1. A hash cannot be reversed, so a stolen database does not reveal passwords. `bcrypt.compare` re-hashes the typed password with the salt stored in the hash and compares the results.
2. Yes, the payload is only encoded, so anyone can read it. No, they cannot change it unnoticed: the signature is made with `JWT_SECRET` and would no longer match.
3. 401 means "not identified" (e.g., wrong password, no token). 403 means "identified but not allowed" (e.g., a `user` calling `POST /api/business`).
4. Between the SELECT and the INSERT another request could insert the same email. The UNIQUE constraint is checked by the database atomically, so it is always correct.
5. It sends the value separately from the SQL text, so input is never executed as SQL. It prevents SQL injection.
6. The body can be forged by the client. The token is signed, so `req.user` is trustworthy: nobody can create a profile for another user.

</details>
