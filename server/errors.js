// Lỗi HTTP dùng chung.
export class HttpError extends Error {
  constructor(status, message, code) {
    super(message)
    this.status = status
    this.code = code || message
  }
}
