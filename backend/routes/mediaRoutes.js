import { Router } from 'express';
import multer from 'multer';
import { protect } from '../middleware/authMiddleware.js';
import { saveMedia } from '../controllers/mediaController.js';

const acceptedMimeTypes = new Set([
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'video/mp4', 'video/webm', 'video/quicktime',
  'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-wav', 'audio/ogg'
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    if (!acceptedMimeTypes.has(file.mimetype)) {
      return callback(Object.assign(new Error('Choose a supported image, video, or audio file'), { status: 415 }));
    }
    callback(null, true);
  }
});

const router = Router();
router.post('/', protect, upload.single('file'), saveMedia);
export default router;
