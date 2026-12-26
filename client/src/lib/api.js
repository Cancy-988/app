// The one configured HTTP client, and the only reader of import.meta.env.
import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api/v1',
  withCredentials: true,
  headers: { 'X-Requested-With': 'ApplyTrail' },
  timeout: 30_000,
});

const NO_REFRESH = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];
const NETWORK_MESSAGE = "We can't reach the server. Check your connection and try again.";

let refreshing = null;
let handleSessionExpired = () => {};

export const onSessionExpired = (handler) => {
  handleSessionExpired = handler;
};

// All requests that fail together wait for the same refresh, because a token works only once.
function refreshOnce() {
  refreshing ??= api.post('/auth/refresh').finally(() => {
    refreshing = null;
  });
  return refreshing;
}

api.interceptors.response.use(undefined, async (error) => {
  const { config, response } = error;
  const expired = response?.status === 401 && response.data?.code === 'UNAUTHENTICATED';
  if (!expired || config.retried || NO_REFRESH.includes(config.url)) throw error;

  try {
    await refreshOnce();
  } catch {
    handleSessionExpired();
    throw error;
  }
  return api({ ...config, retried: true });
});

export const getData = (response) => response.data.data;
export const errorCode = (error) => error.response?.data?.code;
export const errorMessage = (error) => error.response?.data?.message ?? NETWORK_MESSAGE;
export const fieldErrors = (error) => error.response?.data?.errors ?? [];
