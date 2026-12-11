// src/middleware/errorHandler.js - one place that turns errors into JSON.
// Express recognises an error handler by its FOUR parameters.
export default function errorHandler(err, req, res, next) {
  const status = err.status || 500;

  if (status >= 500) {
    console.error(err); // a real bug: print everything, including the stack trace
  } else {
    // an expected client mistake (wrong password, bad input...): one short line
    console.log(`${req.method} ${req.originalUrl} -> ${status}: ${err.message}`);
  }

  const message = status >= 500 ? 'Internal server error' : err.message;
  res.status(status).json({ error: message });
}
