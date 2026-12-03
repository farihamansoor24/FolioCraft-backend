import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/auth.js';
import { findUserById } from '../utils/storageAdapter.js';

export const SESSION_COOKIE_NAME = 'foliocraft_session';

/**
 * Parse cookies safely from the Cookie header without extra dependencies.
 */
export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

/**
 * Verify JWT token from Authorization: Bearer <token> header (preferred)
 * or fallback HttpOnly session cookie (used for SPA session rehydration on reload).
 */
export async function protect(req, res, next) {
  try {
    let token = '';
    let usedCookieFallback = false;

    const authHeader = req.headers.authorization;
    if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else {
      const cookies = parseCookies(req.headers.cookie);
      if (cookies[SESSION_COOKIE_NAME]) {
        token = cookies[SESSION_COOKIE_NAME];
        usedCookieFallback = true;
      }
    }

    if (!token) {
      return res.status(401).json({ message: 'Authentication required. Please log in.' });
    }

    // For state-changing requests authenticated solely via cookie, verify same-origin or custom header
    if (usedCookieFallback && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const requestedWith = req.headers['x-requested-with'];
      const origin = req.headers.origin;
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      let sameOrigin = false;
      if (origin && host) {
        try {
          sameOrigin = new URL(origin).host === host;
        } catch {
          sameOrigin = false;
        }
      }
      if (!sameOrigin && requestedWith !== 'XMLHttpRequest') {
        return res.status(403).json({ message: 'Origin verification failed.' });
      }
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await findUserById(decoded.id);

    if (!user) {
      return res.status(401).json({ message: 'Session is no longer valid. Please log in again.' });
    }

    req.user = user;
    req.authToken = token;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
}
