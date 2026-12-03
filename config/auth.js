import crypto from 'crypto';

/**
 * Runtime JWT secret.
 * Uses process.env.JWT_SECRET when configured, and falls back to an ephemeral
 * in-memory 256-bit secret per process so tokens are never signed with a static string.
 */
const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

export function getJwtSecret() {
  return process.env.JWT_SECRET && process.env.JWT_SECRET.trim() !== ''
    ? process.env.JWT_SECRET
    : EPHEMERAL_FALLBACK_SECRET;
}

export function getJwtExpiresIn() {
  return process.env.JWT_EXPIRES_IN || '7d';
}
