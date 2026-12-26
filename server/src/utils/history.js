const MAX_HISTORY = 50;

/** Moves the application to `to` and records it. The caller saves. */
export function moveToStatus(application, to, note) {
  application.statusHistory.push({ from: application.status, to, at: new Date(), note });
  if (application.statusHistory.length > MAX_HISTORY) application.statusHistory.shift();
  application.status = to;
}
