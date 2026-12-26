// trim, lowercase, collapse inner whitespace: used for search and duplicate detection.
export const normalise = (text) => text.trim().toLowerCase().replace(/\s+/g, ' ');
