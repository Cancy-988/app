// The one response envelope used by every endpoint (success and failure).
export function sendSuccess(res, { status = 200, message = 'OK', data = {} } = {}) {
  return res.status(status).json({ success: true, message, data });
}

export function sendFailure(res, { status, message, code, errors, meta }) {
  // JSON.stringify drops undefined keys, so errors and meta appear only when set.
  return res.status(status).json({ success: false, message, code, errors, meta });
}
