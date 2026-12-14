/**
 * Where the signed-in session is kept in the browser.
 *
 * The API may live on a different domain from the app, where browsers block its cookies, so the
 * refresh token is stored here and sent in the request body.
 *
 * `gh_session` is only a marker for proxy.ts ("someone is signed in"). It has its own name so the
 * API's short-lived `auth_token` cookie (same host on localhost) cannot replace or expire it.
 */
const TOKEN_KEY = "auth_token";
const REFRESH_KEY = "refresh_token";
export const SESSION_COOKIE = "gh_session";
export const SESSION_EXPIRED_EVENT = "session-expired";

const WEEK = 60 * 60 * 24 * 7;

function read(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export const getAccessToken = () => read(TOKEN_KEY);
export const getRefreshToken = () => read(REFRESH_KEY);

export function saveSession(token: string, refreshToken?: string | null) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(TOKEN_KEY, token);
    if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  } catch {}
  document.cookie = `${SESSION_COOKIE}=1; path=/; max-age=${WEEK}; SameSite=Lax`;
}

export function clearSession() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
  } catch {}
  document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0`;
  document.cookie = `${TOKEN_KEY}=; path=/; max-age=0`;
}
