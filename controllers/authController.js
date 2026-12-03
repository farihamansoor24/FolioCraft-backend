import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getJwtExpiresIn, getJwtSecret } from '../config/auth.js';
import { sendMail } from '../config/mailer.js';
import { SESSION_COOKIE_NAME } from '../middleware/authMiddleware.js';
import { buildWelcomeEmail } from '../utils/emailTemplates.js';
import { createUser, findUserByEmail } from '../utils/storageAdapter.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(userId) {
  return jwt.sign({ id: userId }, getJwtSecret(), {
    expiresIn: getJwtExpiresIn(),
  });
}

function setSessionCookie(res, token) {
  // Emit HttpOnly; Secure; SameSite=None; Partitioned for iframe preview & cross-origin safety
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Secure',
    'Partitioned',
    `Max-Age=${7 * 24 * 60 * 60}`,
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Secure',
    'Partitioned',
    'Max-Age=0',
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

export async function signup(req, res, next) {
  try {
    const { fullName, email, password } = req.body || {};

    if (
      typeof fullName !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string'
    ) {
      return res.status(400).json({ message: 'Invalid request payload.' });
    }

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password) {
      return res.status(400).json({ message: 'Full name, email, and password are required.' });
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    const existing = await findUserByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await createUser({
      fullName: cleanName,
      email: cleanEmail,
      passwordHash,
    });

    // Send welcome email without failing registration if SMTP is unconfigured or slow
    try {
      const welcome = buildWelcomeEmail({ fullName: user.fullName });
      await sendMail({ to: user.email, ...welcome });
    } catch {
      console.info('[Signup Email] Welcome email skipped in current environment.');
    }

    const token = signToken(user.id);
    setSessionCookie(res, token);

    return res.status(201).json({
      message: 'Account created successfully.',
      token,
      user,
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const userWithPassword = await findUserByEmail(cleanEmail, { includePassword: true });
    if (!userWithPassword) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, userWithPassword.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const user = {
      id: userWithPassword.id,
      _id: userWithPassword.id,
      fullName: userWithPassword.fullName,
      email: userWithPassword.email,
      createdAt: userWithPassword.createdAt,
      updatedAt: userWithPassword.updatedAt,
    };

    const token = signToken(user.id);
    setSessionCookie(res, token);

    return res.status(200).json({
      message: 'Logged in successfully.',
      token,
      user,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMe(req, res) {
  return res.status(200).json({
    user: req.user,
    token: req.authToken,
  });
}

export async function logout(_req, res) {
  clearSessionCookie(res);
  return res.status(200).json({ message: 'Logged out successfully.' });
}
