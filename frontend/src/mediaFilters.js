export const storyFilters = [
  { id: 'natural', label: 'Original', css: 'none' },
  { id: 'warm', label: 'Warm', css: 'sepia(.22) saturate(1.2) contrast(1.03)' },
  { id: 'mono', label: 'Mono', css: 'grayscale(1) contrast(1.08)' },
  { id: 'dusk', label: 'Dusk', css: 'brightness(.84) saturate(.82) hue-rotate(12deg)' },
  { id: 'vivid', label: 'Vivid', css: 'saturate(1.48) contrast(1.04)' },
  { id: 'soft', label: 'Soft', css: 'brightness(1.05) contrast(.9) saturate(.86)' },
  { id: 'bloom', label: 'Bloom', css: 'brightness(1.08) saturate(1.28) sepia(.1)' },
  { id: 'cool', label: 'Cool', css: 'saturate(.88) hue-rotate(15deg) contrast(1.02)' },
  { id: 'retro', label: 'Retro', css: 'sepia(.32) contrast(.9) saturate(.85)' },
  { id: 'golden', label: 'Golden', css: 'sepia(.18) saturate(1.35) hue-rotate(-8deg) brightness(1.04)' },
  { id: 'cinema', label: 'Cinema', css: 'contrast(1.18) saturate(.82) brightness(.93)' },
  { id: 'porcelain', label: 'Porcelain', css: 'brightness(1.12) contrast(.92) saturate(.72)' },
  { id: 'forest', label: 'Forest', css: 'saturate(1.2) hue-rotate(-12deg) contrast(1.05)' },
  { id: 'rose', label: 'Rose', css: 'sepia(.12) saturate(1.26) hue-rotate(330deg) brightness(1.02)' },
  { id: 'cobalt', label: 'Cobalt', css: 'saturate(1.12) hue-rotate(18deg) contrast(1.1)' },
  { id: 'matte', label: 'Matte', css: 'brightness(1.04) contrast(.86) saturate(.85)' },
  { id: 'glow', label: 'Glow', css: 'brightness(1.08) contrast(1.06) saturate(1.15)' },
  { id: 'noir', label: 'Noir', css: 'grayscale(1) contrast(1.32) brightness(.88)' },
  { id: 'film', label: 'Film', css: 'sepia(.16) contrast(.94) saturate(.9)' },
  { id: 'dream', label: 'Dream', css: 'brightness(1.07) saturate(.92) hue-rotate(8deg)' }
];

export const getStoryFilter = (id) => storyFilters.find((filter) => filter.id === id)?.css || 'none';
export const mediaFilters = storyFilters;
export const getMediaFilter = getStoryFilter;

export const getPhotoEditStyle = (filter, adjustments = {}, aspectRatio = 1.15) => {
  const brightness = adjustments.brightness ?? 100;
  const contrast = adjustments.contrast ?? 100;
  const saturation = adjustments.saturation ?? 100;
  const rotation = adjustments.rotation ?? 0;
  const rotationScale = [90, 270].includes(rotation) ? Math.min(aspectRatio, 1 / aspectRatio).toFixed(2) : 1;
  const filterParts = [getMediaFilter(filter), `brightness(${brightness}%)`, `contrast(${contrast}%)`, `saturate(${saturation}%)`]
    .filter((value) => value !== 'none');

  return {
    filter: filterParts.join(' '),
    ...(rotation ? { transform: `rotate(${rotation}deg) scale(${rotationScale})` } : {}),
    objectFit: adjustments.fitMode === 'contain' ? 'contain' : 'cover'
  };
};
