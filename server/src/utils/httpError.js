// An error that carries the HTTP status and error code to send to the client.
// Services and middleware throw it; the error handler in app.js turns it into
// a JSON response. The message is written for the end user.
// `fields` optionally maps input names to messages, e.g. for the event form.
export class HttpError extends Error {
  constructor(status, code, message, fields) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}
