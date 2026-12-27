import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { sendError } from '../utils/apiResponse.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Controlled private upload directory (NEVER served with express.static)
export const CHAT_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/chat');
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_EXT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const CANONICAL_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

// Ensure directory exists on module load
fs.mkdirSync(CHAT_UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdir(CHAT_UPLOAD_DIR, { recursive: true }, (err) => {
      cb(err, CHAT_UPLOAD_DIR);
    });
  },
  filename: (req, file, cb) => {
    const ext = CANONICAL_EXT[file.mimetype] || '.bin';
    const uniqueName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    cb(null, uniqueName);
  },
});

const imageFileFilter = (req, file, cb) => {
  const allowedExts = ALLOWED_MIME_EXT[file.mimetype];
  if (!allowedExts) {
    const err = new Error('Only JPEG, PNG, and WebP images are allowed.');
    err.statusCode = 400;
    return cb(err, false);
  }

  const originalExt = path.extname(file.originalname || '').toLowerCase();
  if (originalExt && !allowedExts.includes(originalExt)) {
    const err = new Error('File extension does not match the image type.');
    err.statusCode = 400;
    return cb(err, false);
  }

  cb(null, true);
};

const chatImageMulter = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1,
  },
});

/**
 * Express middleware wrapper returning clean 400/413 JSON responses
 */
export const uploadSingleChatImage = (req, res, next) => {
  chatImageMulter.single('image')(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return sendError(res, 'Image size must not exceed 5 MB.', 413);
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return sendError(res, 'Please upload a single image using the "image" field.', 400);
      }
      return sendError(res, err.message || 'Image upload failed.', 400);
    }

    return sendError(res, err.message || 'Invalid image file.', err.statusCode || 400);
  });
};

/**
 * Validate actual binary file signature (magic bytes) to prevent spoofed MIME types.
 */
export const verifyImageMagicBytes = async (filePath, expectedMime) => {
  let handle;
  try {
    handle = await fsp.open(filePath, 'r');
    const buffer = Buffer.alloc(12);
    const { bytesRead } = await handle.read(buffer, 0, 12, 0);
    if (bytesRead < 3) return false;

    if (expectedMime === 'image/jpeg') {
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }

    if (expectedMime === 'image/png') {
      return (
        bytesRead >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    }

    if (expectedMime === 'image/webp') {
      return (
        bytesRead >= 12 &&
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP'
      );
    }

    return false;
  } finally {
    if (handle) await handle.close();
  }
};

/**
 * Safely delete a file without throwing if it does not exist.
 */
export const safeUnlink = async (filePath) => {
  if (!filePath) return;
  try {
    await fsp.unlink(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('[UPLOAD] Failed to remove file:', err.message);
    }
  }
};
