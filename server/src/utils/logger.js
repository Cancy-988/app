/* eslint-disable no-console -- this file is the one place that talks to the console */
export const logger = {
  info: (message) => console.log(message),
  warn: (message) => console.warn(message),
  error: (message) => console.error(message),
};
