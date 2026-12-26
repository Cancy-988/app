import { CLOSED_STATUSES, NEXT_STATUSES } from './constants.js';

export const COLUMNS = [
  { id: 'wishlist', statuses: ['wishlist'] },
  { id: 'applied', statuses: ['applied'] },
  { id: 'screening', statuses: ['screening'] },
  { id: 'interviewing', statuses: ['interviewing'] },
  { id: 'offer', statuses: ['offer'] },
  { id: 'closed', statuses: CLOSED_STATUSES },
];

/** The statuses a card in `from` may take by being dropped on `column` (none = not allowed). */
export const movesInto = (from, column) =>
  column.statuses.filter((status) => NEXT_STATUSES[from].includes(status));
