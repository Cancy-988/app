// Only a path on this site is followed after signing in, never another website.
export const safeNext = (next) =>
  next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')
    ? next
    : '/dashboard';
