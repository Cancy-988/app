import { env } from '../config/env.js';
import * as authService from '../services/auth.service.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { accessCookieOptions, refreshCookieOptions, ttlToMs } from '../utils/tokens.js';

function setAuthCookies(res, { accessToken, refreshToken }) {
  res.cookie('at', accessToken, {
    ...accessCookieOptions(),
    maxAge: ttlToMs(env.ACCESS_TOKEN_TTL),
  });
  res.cookie('rt', refreshToken, {
    ...refreshCookieOptions(),
    maxAge: ttlToMs(env.REFRESH_TOKEN_TTL),
  });
}

// A browser removes a cookie only when path and flags match the ones it was set with.
function clearAuthCookies(res) {
  res.clearCookie('at', accessCookieOptions());
  res.clearCookie('rt', refreshCookieOptions());
}

export async function register(req, res) {
  const { user, tokens } = await authService.register(req.body);
  setAuthCookies(res, tokens);
  sendSuccess(res, { status: 201, message: 'Account created', data: { user } });
}

export async function login(req, res) {
  const { user, tokens } = await authService.login(req.body);
  setAuthCookies(res, tokens);
  sendSuccess(res, { message: 'Signed in', data: { user } });
}

export async function refresh(req, res) {
  try {
    const { tokens } = await authService.refresh(req.cookies.rt);
    setAuthCookies(res, tokens);
  } catch (error) {
    clearAuthCookies(res);
    throw error;
  }
  sendSuccess(res, { message: 'Session refreshed' });
}

export async function logout(req, res) {
  await authService.logout(req.cookies.rt);
  clearAuthCookies(res);
  sendSuccess(res, { message: 'Signed out' });
}

export function getMe(req, res) {
  sendSuccess(res, { data: { user: req.user } });
}

export async function updateMe(req, res) {
  const user = await authService.updateMe(req.user, req.body);
  sendSuccess(res, { message: 'Name updated', data: { user } });
}

export async function changePassword(req, res) {
  const { tokens } = await authService.changePassword(req.user.id, req.body);
  setAuthCookies(res, tokens);
  sendSuccess(res, { message: 'Password changed' });
}

export async function deleteAccount(req, res) {
  await authService.deleteAccount(req.user.id, req.body);
  clearAuthCookies(res);
  sendSuccess(res, { message: 'Account deleted' });
}
