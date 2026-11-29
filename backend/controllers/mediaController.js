import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import { asyncHandler } from '../utils/asyncHandler.js';
import { uploadDirectory } from '../config/uploads.js';

const supportedTypes = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/gif', 'gif'],
  ['image/webp', 'webp'],
  ['video/mp4', 'mp4'],
  ['video/webm', 'webm'],
  ['video/quicktime', 'mov'],
  ['audio/mpeg', 'mp3'],
  ['audio/mp4', 'm4a'],
  ['audio/wav', 'wav'],
  ['audio/ogg', 'ogg']
]);

export const saveMedia = asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Choose an image, video, or audio file to upload' });

  const detectedType = await fileTypeFromBuffer(req.file.buffer);
  const extension = supportedTypes.get(detectedType?.mime);
  if (!extension) {
    return res.status(415).json({ message: 'Use a JPEG, PNG, GIF, or WebP image; an MP4, WebM, or MOV video; or an MP3, M4A, WAV, or OGG audio file' });
  }

  const filename = `${randomUUID()}.${extension}`;
  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(path.join(uploadDirectory, filename), req.file.buffer, { flag: 'wx' });

  const origin = (process.env.MEDIA_PUBLIC_ORIGIN || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  res.status(201).json({ url: `${origin}/uploads/${filename}` });
});
