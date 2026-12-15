// src/utils/HttpError.js - an Error that carries an HTTP status code.
// Throw it anywhere; errorHandler.js turns it into the right JSON response.
export default class HttpError extends Error {
  constructor(status, message) {
    // super(message) hands the message to the normal Error so err.message works.
    super(message);     // sets err.message
    // this.status = status adds the HTTP status.
    this.status = status; // errorHandler reads err.status
  }
}
