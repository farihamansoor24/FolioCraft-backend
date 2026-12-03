import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import path from 'path';

function cleanEnvValue(val) {
  if (!val || typeof val !== 'string') return '';
  return val.trim().replace(/^["']|["']$/g, '').trim();
}

function isRealValue(val) {
  const cleaned = cleanEnvValue(val);
  if (!cleaned) return false;
  if (/^(MY_|your_|replace_|<|dummy|test_|placeholder)/i.test(cleaned)) return false;
  return true;
}

export function isCloudinaryConfigured() {
  return (
    isRealValue(process.env.CLOUDINARY_CLOUD_NAME) &&
    isRealValue(process.env.CLOUDINARY_API_KEY) &&
    isRealValue(process.env.CLOUDINARY_API_SECRET)
  );
}

/**
 * Configure Cloudinary SDK from environment variables.
 */
export function configureCloudinary() {
  if (!isCloudinaryConfigured()) {
    return false;
  }

  cloudinary.config({
    cloud_name: cleanEnvValue(process.env.CLOUDINARY_CLOUD_NAME),
    api_key: cleanEnvValue(process.env.CLOUDINARY_API_KEY),
    api_secret: cleanEnvValue(process.env.CLOUDINARY_API_SECRET),
    secure: true,
  });

  return true;
}

/**
 * Upload an image file from disk to Cloudinary, then delete the temporary disk file.
 * If Cloudinary credentials are not set or the remote upload fails (e.g., 403/401),
 * keeps the safely named file in uploads/ and returns a local /uploads/ URL.
 */
export async function uploadProfileImage(localFilePath, uploadsDir) {
  const resolvedUploadsDir = path.resolve(uploadsDir);
  const resolvedFile = path.resolve(localFilePath);

  if (!resolvedFile.startsWith(resolvedUploadsDir + path.sep)) {
    throw new Error('Invalid upload file path');
  }

  const filename = path.basename(resolvedFile);

  if (configureCloudinary()) {
    try {
      const result = await cloudinary.uploader.upload(resolvedFile, {
        folder: 'foliocraft/resumes',
        transformation: [
          { width: 600, height: 600, crop: 'limit' },
          { quality: 'auto', fetch_format: 'auto' },
        ],
      });

      if (fs.existsSync(resolvedFile)) {
        fs.unlinkSync(resolvedFile);
      }

      return {
        url: result.secure_url,
        publicId: result.public_id,
      };
    } catch {
      console.info('[Media] Cloudinary unavailable; stored image locally under /uploads.');
    }
  }

  return {
    url: `/uploads/${filename}`,
    publicId: `local:${filename}`,
  };
}

/**
 * Delete a previously stored profile image from Cloudinary or local uploads directory.
 */
export async function deleteProfileImage(publicId, uploadsDir) {
  if (!publicId || typeof publicId !== 'string') return;

  if (publicId.startsWith('local:')) {
    const filename = path.basename(publicId.slice('local:'.length));
    const resolvedUploadsDir = path.resolve(uploadsDir);
    const targetPath = path.resolve(resolvedUploadsDir, filename);

    if (targetPath.startsWith(resolvedUploadsDir + path.sep) && fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    return;
  }

  if (configureCloudinary()) {
    try {
      await cloudinary.uploader.destroy(publicId);
    } catch {
      console.info('[Media] Skipped remote Cloudinary cleanup.');
    }
  }
}
