// Temporary: replaced by the configured axios instance when the client foundation is built.
export async function fetchHealth() {
  const response = await fetch('/api/v1/health');
  const body = await response.json();
  if (!body.success) throw new Error(body.message);
  return body.data;
}
