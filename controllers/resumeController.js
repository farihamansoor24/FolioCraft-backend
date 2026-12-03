import fs from 'fs';
import { deleteProfileImage, uploadProfileImage } from '../config/cloudinary.js';
import { sendMail } from '../config/mailer.js';
import { UPLOADS_DIR } from '../middleware/uploadMiddleware.js';
import { buildResumeEmail } from '../utils/emailTemplates.js';
import {
  createResume as createResumeRecord,
  deleteResumeById,
  findResumeById,
  listResumesByUser,
  updateResumeById,
} from '../utils/storageAdapter.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_TEMPLATES = new Set(['classic', 'modern', 'minimal']);

function parseJsonField(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return value;
}

function sanitizeSafeUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function normalizeString(value, maxLen = 2000) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function normalizeResumePayload(body, existingResume = null) {
  const rawPersonal = parseJsonField(body.personalInfo, {});
  const rawEducation = parseJsonField(body.education, []);
  const rawExperience = parseJsonField(body.experience, []);
  const rawSkills = parseJsonField(body.skills, []);
  const rawLanguages = parseJsonField(body.languages, []);

  const fullName = normalizeString(rawPersonal?.fullName, 120);
  const title = normalizeString(body.title, 160) || (fullName ? `${fullName} Resume` : 'Untitled Resume');
  const template = VALID_TEMPLATES.has(body.template) ? body.template : 'classic';

  const existingImage = existingResume?.personalInfo?.profileImage || { url: '', publicId: '' };

  const personalInfo = {
    fullName,
    jobTitle: normalizeString(rawPersonal?.jobTitle, 120),
    email: normalizeString(rawPersonal?.email, 160),
    phone: normalizeString(rawPersonal?.phone, 60),
    location: normalizeString(rawPersonal?.location, 120),
    website: sanitizeSafeUrl(rawPersonal?.website),
    linkedin: sanitizeSafeUrl(rawPersonal?.linkedin),
    profileImage: existingImage,
  };

  const education = Array.isArray(rawEducation)
    ? rawEducation
        .map((item) => ({
          institution: normalizeString(item?.institution, 160),
          degree: normalizeString(item?.degree, 160),
          fieldOfStudy: normalizeString(item?.fieldOfStudy, 160),
          startDate: normalizeString(item?.startDate, 40),
          endDate: normalizeString(item?.endDate, 40),
          description: normalizeString(item?.description, 1500),
        }))
        .filter((e) => e.institution || e.degree || e.fieldOfStudy)
    : [];

  const experience = Array.isArray(rawExperience)
    ? rawExperience
        .map((item) => ({
          company: normalizeString(item?.company, 160),
          position: normalizeString(item?.position, 160),
          location: normalizeString(item?.location, 120),
          startDate: normalizeString(item?.startDate, 40),
          endDate: normalizeString(item?.endDate, 40),
          current: Boolean(item?.current),
          description: normalizeString(item?.description, 2500),
        }))
        .filter((e) => e.company || e.position)
    : [];

  const skills = Array.isArray(rawSkills)
    ? rawSkills.map((s) => normalizeString(s, 80)).filter(Boolean)
    : [];

  const languages = Array.isArray(rawLanguages)
    ? rawLanguages
        .map((item) => ({
          name: normalizeString(item?.name, 80),
          proficiency: normalizeString(item?.proficiency, 60) || 'Fluent',
        }))
        .filter((l) => l.name)
    : [];

  return {
    title,
    template,
    personalInfo,
    profileSummary: normalizeString(body.profileSummary, 3000),
    education,
    experience,
    skills,
    languages,
  };
}

function cleanupTempFile(file) {
  if (file?.path && fs.existsSync(file.path)) {
    try {
      fs.unlinkSync(file.path);
    } catch {
      // ignore cleanup error
    }
  }
}

export async function getResumes(req, res, next) {
  try {
    const resumes = await listResumesByUser(req.user.id);
    return res.status(200).json({ resumes });
  } catch (error) {
    next(error);
  }
}

export async function getResumeById(req, res, next) {
  try {
    const resume = await findResumeById(req.params.id);
    if (!resume) {
      return res.status(404).json({ message: 'Resume not found.' });
    }
    if (String(resume.user) !== String(req.user.id)) {
      return res.status(403).json({ message: 'You do not have permission to view this resume.' });
    }
    return res.status(200).json({ resume });
  } catch (error) {
    next(error);
  }
}

export async function createResume(req, res, next) {
  try {
    const payload = normalizeResumePayload(req.body || {});
    if (!payload.personalInfo.fullName) {
      cleanupTempFile(req.file);
      return res.status(400).json({ message: 'Personal Information Full Name is required.' });
    }

    if (req.file) {
      const uploaded = await uploadProfileImage(req.file.path, UPLOADS_DIR);
      payload.personalInfo.profileImage = uploaded;
    }

    const resume = await createResumeRecord({
      ...payload,
      user: req.user.id,
    });

    return res.status(201).json({
      message: 'Resume created successfully.',
      resume,
    });
  } catch (error) {
    cleanupTempFile(req.file);
    next(error);
  }
}

export async function updateResume(req, res, next) {
  try {
    const existing = await findResumeById(req.params.id);
    if (!existing) {
      cleanupTempFile(req.file);
      return res.status(404).json({ message: 'Resume not found.' });
    }
    if (String(existing.user) !== String(req.user.id)) {
      cleanupTempFile(req.file);
      return res.status(403).json({ message: 'You do not have permission to update this resume.' });
    }

    const updates = normalizeResumePayload(req.body || {}, existing);
    if (!updates.personalInfo.fullName) {
      cleanupTempFile(req.file);
      return res.status(400).json({ message: 'Personal Information Full Name is required.' });
    }

    if (req.file) {
      const uploaded = await uploadProfileImage(req.file.path, UPLOADS_DIR);
      const oldPublicId = existing.personalInfo?.profileImage?.publicId;
      if (oldPublicId) {
        await deleteProfileImage(oldPublicId, UPLOADS_DIR);
      }
      updates.personalInfo.profileImage = uploaded;
    } else if (req.body?.removePhoto === 'true' || req.body?.removePhoto === true) {
      const oldPublicId = existing.personalInfo?.profileImage?.publicId;
      if (oldPublicId) {
        await deleteProfileImage(oldPublicId, UPLOADS_DIR);
      }
      updates.personalInfo.profileImage = { url: '', publicId: '' };
    }

    const resume = await updateResumeById(existing.id, updates);
    return res.status(200).json({
      message: 'Resume updated successfully.',
      resume,
    });
  } catch (error) {
    cleanupTempFile(req.file);
    next(error);
  }
}

export async function deleteResume(req, res, next) {
  try {
    const existing = await findResumeById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Resume not found.' });
    }
    if (String(existing.user) !== String(req.user.id)) {
      return res.status(403).json({ message: 'You do not have permission to delete this resume.' });
    }

    const oldPublicId = existing.personalInfo?.profileImage?.publicId;
    if (oldPublicId) {
      await deleteProfileImage(oldPublicId, UPLOADS_DIR);
    }

    await deleteResumeById(existing.id);
    return res.status(200).json({ message: 'Resume deleted successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function emailResume(req, res, next) {
  try {
    const existing = await findResumeById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Resume not found.' });
    }
    if (String(existing.user) !== String(req.user.id)) {
      return res.status(403).json({ message: 'You do not have permission to share this resume.' });
    }

    const { recipientEmail, subject, customMessage } = req.body || {};
    if (typeof recipientEmail !== 'string' || !EMAIL_REGEX.test(recipientEmail.trim())) {
      return res.status(400).json({ message: 'Please provide a valid recipient email address.' });
    }

    const cleanRecipient = recipientEmail.trim();
    const cleanSubject = typeof subject === 'string' && subject.trim() ? subject.trim().slice(0, 160) : null;
    const cleanMessage = typeof customMessage === 'string' ? customMessage.trim().slice(0, 2000) : '';

    const emailPayload = buildResumeEmail({
      resume: existing,
      senderName: req.user.fullName,
      customMessage: cleanMessage,
    });

    const result = await sendMail({
      to: cleanRecipient,
      subject: cleanSubject || emailPayload.subject,
      html: emailPayload.html,
      text: emailPayload.text,
    });

    return res.status(200).json({
      message:
        result.mode === 'smtp'
          ? `Resume emailed to ${cleanRecipient}.`
          : `Resume email prepared for ${cleanRecipient} (SMTP preview mode).`,
      mode: result.mode,
    });
  } catch (error) {
    next(error);
  }
}
