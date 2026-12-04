import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { AppError } from '../errors/appError.js';

export const uploadDirectory = path.resolve(process.cwd(), 'uploads');

mkdirSync(uploadDirectory, { recursive: true });

const extensionsByMimeType: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export const uploadProductImage = multer({
  storage: multer.diskStorage({
    destination: uploadDirectory,
    filename(_req, file, callback) {
      callback(null, `${randomUUID()}${extensionsByMimeType[file.mimetype] || ''}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    if (!extensionsByMimeType[file.mimetype]) {
      callback(new AppError('A imagem deve ser JPG, PNG ou WEBP.', 400));
      return;
    }
    callback(null, true);
  },
});
