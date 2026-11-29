export const supportedMediaFilters = [
  'natural', 'warm', 'mono', 'dusk', 'vivid', 'soft', 'bloom', 'cool', 'retro',
  'golden', 'cinema', 'porcelain', 'forest', 'rose', 'cobalt', 'matte', 'glow', 'noir', 'film', 'dream'
];
export const defaultPhotoAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  rotation: 0,
  fitMode: 'cover'
};

export const parseTags = (input) => {
  if (input === undefined || input === null || input === '') return { tags: [], error: '' };
  const values = Array.isArray(input) ? input : typeof input === 'string' ? input.split(/[,\s]+/) : null;
  if (!values) return { tags: [], error: 'Tags must be a comma-separated string or an array' };
  const tags = [...new Set(values.map((value) => String(value).trim().replace(/^#/, '').toLowerCase()).filter(Boolean))];
  if (tags.length > 10) return { tags: [], error: 'Add no more than 10 tags' };
  if (tags.some((tag) => !/^[a-z0-9_]{1,30}$/.test(tag))) {
    return { tags: [], error: 'Tags can contain letters, numbers, and underscores, up to 30 characters' };
  }
  return { tags, error: '' };
};

export const parseStoryStickers = (input) => {
  if (input === undefined || input === null) return { stickers: [], error: '' };
  if (!Array.isArray(input) || input.length > 8) return { stickers: [], error: 'Add no more than 8 story stickers' };
  const stickers = [];
  for (const sticker of input) {
    if (!sticker || typeof sticker !== 'object' || Array.isArray(sticker) ||
      typeof sticker.text !== 'string' || !sticker.text.trim() || sticker.text.trim().length > 50) {
      return { stickers: [], error: 'Each sticker needs text between 1 and 50 characters' };
    }
    if (sticker.privateOnly !== undefined && typeof sticker.privateOnly !== 'boolean') {
      return { stickers: [], error: 'Sticker privacy must be true or false' };
    }
    if (![sticker.x, sticker.y].every((position) =>
      typeof position === 'number' && Number.isFinite(position) && position >= 0 && position <= 100
    )) {
      return { stickers: [], error: 'Sticker positions must be between 0 and 100' };
    }
    stickers.push({ text: sticker.text.trim(), x: sticker.x, y: sticker.y, privateOnly: sticker.privateOnly === true });
  }
  return { stickers, error: '' };
};

export const parseMusicLyrics = (input) => {
  const lyrics = input === undefined || input === null ? '' : input;
  if (typeof lyrics !== 'string' || lyrics.length > 1200) {
    return { lyrics: '', error: 'Lyrics must be 1200 characters or fewer' };
  }
  return { lyrics: lyrics.trim(), error: '' };
};

export const validateMusic = (musicUrl, musicTitle) => {
  const url = musicUrl === undefined ? '' : musicUrl;
  const title = musicTitle === undefined ? '' : musicTitle;
  if (typeof url !== 'string' || (url && !/^https?:\/\//i.test(url))) return 'Music must use a valid HTTP or HTTPS URL';
  if (typeof title !== 'string' || title.length > 100) return 'Music title must be 100 characters or fewer';
  return '';
};

export const parsePhotoAdjustments = (input) => {
  const values = input === undefined || input === null ? {} : input;
  if (typeof values !== 'object' || Array.isArray(values)) {
    return { adjustments: null, error: 'Photo adjustments must be an object' };
  }

  const adjustments = { ...defaultPhotoAdjustments };
  for (const [field, min, max] of [
    ['brightness', 50, 150],
    ['contrast', 50, 150],
    ['saturation', 0, 200]
  ]) {
    const value = values[field] ?? defaultPhotoAdjustments[field];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
      return { adjustments: null, error: `${field} must be between ${min} and ${max}` };
    }
    adjustments[field] = value;
  }

  const rotation = values.rotation ?? defaultPhotoAdjustments.rotation;
  if (![0, 90, 180, 270].includes(rotation)) {
    return { adjustments: null, error: 'Rotation must be 0, 90, 180, or 270 degrees' };
  }
  if (!['cover', 'contain'].includes(values.fitMode ?? defaultPhotoAdjustments.fitMode)) {
    return { adjustments: null, error: 'Photo fit mode must be cover or contain' };
  }

  adjustments.rotation = rotation;
  adjustments.fitMode = values.fitMode ?? defaultPhotoAdjustments.fitMode;
  return { adjustments, error: '' };
};
