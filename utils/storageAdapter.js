import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { isDatabaseConnected } from '../config/db.js';
import Resume from '../models/Resume.js';
import User from '../models/User.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isServerless = Boolean(
  process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = isServerless
  ? path.join(os.tmpdir(), 'foliocraft-data')
  : path.resolve(__dirname, '../.data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, JSON.stringify({ users: [], resumes: [] }, null, 2), 'utf8');
  }
}

function readStore() {
  ensureStore();
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      resumes: Array.isArray(parsed.resumes) ? parsed.resumes : [],
    };
  } catch {
    return { users: [], resumes: [] };
  }
}

function writeStore(data) {
  ensureStore();
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function generateId() {
  return crypto.randomBytes(12).toString('hex');
}

function sanitizeUser(userDoc) {
  if (!userDoc) return null;
  const obj = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
  const id = String(obj._id || obj.id);
  return {
    id,
    _id: id,
    fullName: obj.fullName,
    email: obj.email,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
}

function sanitizeResume(resumeDoc) {
  if (!resumeDoc) return null;
  const obj = typeof resumeDoc.toObject === 'function' ? resumeDoc.toObject() : { ...resumeDoc };
  const id = String(obj._id || obj.id);
  return {
    ...obj,
    id,
    _id: id,
    user: String(obj.user),
  };
}

export async function findUserByEmail(email, { includePassword = false } = {}) {
  const normalized = String(email).toLowerCase().trim();
  if (isDatabaseConnected()) {
    const query = User.findOne({ email: normalized });
    if (includePassword) query.select('+password');
    const doc = await query.exec();
    if (!doc) return null;
    if (includePassword) {
      const obj = doc.toObject();
      return { ...sanitizeUser(doc), password: obj.password };
    }
    return sanitizeUser(doc);
  }

  const store = readStore();
  const found = store.users.find((u) => u.email === normalized);
  if (!found) return null;
  return includePassword ? { ...found, id: String(found._id) } : sanitizeUser(found);
}

export async function findUserById(id) {
  if (!id || typeof id !== 'string') return null;

  if (isDatabaseConnected()) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await User.findById(id).exec();
    return sanitizeUser(doc);
  }

  const store = readStore();
  const found = store.users.find((u) => String(u._id) === id);
  return sanitizeUser(found);
}

export async function createUser({ fullName, email, passwordHash }) {
  const normalized = String(email).toLowerCase().trim();
  if (isDatabaseConnected()) {
    const doc = await User.create({
      fullName: fullName.trim(),
      email: normalized,
      password: passwordHash,
    });
    return sanitizeUser(doc);
  }

  const store = readStore();
  const now = new Date().toISOString();
  const newUser = {
    _id: generateId(),
    fullName: fullName.trim(),
    email: normalized,
    password: passwordHash,
    createdAt: now,
    updatedAt: now,
  };
  store.users.push(newUser);
  writeStore(store);
  return sanitizeUser(newUser);
}

export async function listResumesByUser(userId) {
  if (isDatabaseConnected()) {
    const docs = await Resume.find({ user: userId }).sort({ updatedAt: -1 }).exec();
    return docs.map(sanitizeResume);
  }

  const store = readStore();
  return store.resumes
    .filter((r) => String(r.user) === String(userId))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map(sanitizeResume);
}

export async function findResumeById(id) {
  if (!id || typeof id !== 'string') return null;

  if (isDatabaseConnected()) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await Resume.findById(id).exec();
    return sanitizeResume(doc);
  }

  const store = readStore();
  const found = store.resumes.find((r) => String(r._id) === id);
  return sanitizeResume(found);
}

export async function createResume(payload) {
  if (isDatabaseConnected()) {
    const doc = await Resume.create(payload);
    return sanitizeResume(doc);
  }

  const store = readStore();
  const now = new Date().toISOString();
  const newResume = {
    _id: generateId(),
    ...payload,
    createdAt: now,
    updatedAt: now,
  };
  store.resumes.push(newResume);
  writeStore(store);
  return sanitizeResume(newResume);
}

export async function updateResumeById(id, updates) {
  if (isDatabaseConnected()) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await Resume.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    ).exec();
    return sanitizeResume(doc);
  }

  const store = readStore();
  const index = store.resumes.findIndex((r) => String(r._id) === id);
  if (index === -1) return null;

  const updated = {
    ...store.resumes[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  store.resumes[index] = updated;
  writeStore(store);
  return sanitizeResume(updated);
}

export async function deleteResumeById(id) {
  if (isDatabaseConnected()) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await Resume.findByIdAndDelete(id).exec();
    return sanitizeResume(doc);
  }

  const store = readStore();
  const index = store.resumes.findIndex((r) => String(r._id) === id);
  if (index === -1) return null;

  const [removed] = store.resumes.splice(index, 1);
  writeStore(store);
  return sanitizeResume(removed);
}
