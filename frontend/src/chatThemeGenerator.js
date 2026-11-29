const colorFamilies = [
  { hue: 198, terms: ['ocean', 'sea', 'water', 'blue', 'coast', 'teal', 'cyan', 'sky', 'ice', 'aqua'] },
  { hue: 24, terms: ['sunset', 'sunrise', 'peach', 'orange', 'coral', 'amber', 'warm'] },
  { hue: 137, terms: ['forest', 'green', 'nature', 'leaf', 'garden', 'mint', 'sage', 'moss', 'olive', 'woodland'] },
  { hue: 278, terms: ['lavender', 'purple', 'lilac', 'dream', 'violet', 'plum'] },
  { hue: 340, terms: ['rose', 'pink', 'romantic', 'flower', 'blush', 'magenta'] },
  { hue: 5, terms: ['red', 'crimson', 'ruby', 'scarlet'] },
  { hue: 45, terms: ['yellow', 'butter', 'gold', 'sunshine', 'lemon'] },
  { hue: 34, terms: ['neutral', 'minimal', 'cream', 'beige', 'simple', 'linen', 'white', 'brown', 'copper'] },
  { hue: 228, terms: ['night', 'moon', 'midnight', 'star', 'evening', 'indigo', 'navy'] }
];

const isHexColor = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

const hexToHue = (hex) => {
  const values = hex.slice(1).match(/.{2}/g).map((part) => parseInt(part, 16) / 255);
  const [red, green, blue] = values;
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const delta = maximum - minimum;
  if (!delta) return 0;
  let hue;
  if (maximum === red) hue = ((green - blue) / delta) % 6;
  else if (maximum === green) hue = (blue - red) / delta + 2;
  else hue = (red - green) / delta + 4;
  return Math.round((hue * 60 + 360) % 360);
};

const hslToHex = (hue, saturation, lightness) => {
  const h = ((hue % 360) + 360) % 360;
  const s = saturation / 100;
  const l = lightness / 100;
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const section = h / 60;
  const secondary = chroma * (1 - Math.abs((section % 2) - 1));
  const channels = section < 1 ? [chroma, secondary, 0]
    : section < 2 ? [secondary, chroma, 0]
      : section < 3 ? [0, chroma, secondary]
        : section < 4 ? [0, secondary, chroma]
          : section < 5 ? [secondary, 0, chroma]
            : [chroma, 0, secondary];
  const offset = l - chroma / 2;
  return `#${channels.map((channel) => Math.round((channel + offset) * 255).toString(16).padStart(2, '0')).join('')}`;
};

const titleFromPrompt = (words) => {
  const meaningful = words.filter((word) => !['a', 'an', 'at', 'for', 'in', 'of', 'the', 'to', 'with'].includes(word));
  return meaningful.slice(0, 3).map((word) => word[0].toUpperCase() + word.slice(1)).join(' ') || 'Creative Blend';
};

export const isGeneratedChatTheme = (value) => value?.id === 'custom' &&
  ['surface', 'incoming', 'outgoing', 'line'].every((key) => isHexColor(value[key]));

export function generateChatTheme(prompt) {
  const normalized = String(prompt ?? '').trim().toLowerCase();
  const words = normalized.replace(/#[0-9a-f]{6}\b/ig, ' ').match(/[a-z]+/g) || [];
  const explicitHex = normalized.match(/#[0-9a-f]{6}\b/i)?.[0];
  const firstColor = words
    .map((word, index) => ({ index, family: colorFamilies.find((item) => item.terms.includes(word)) }))
    .find((item) => item.family);
  const secondColor = firstColor
    ? words.slice(firstColor.index + 1).map((word) => colorFamilies.find((item) => item.terms.includes(word)))
      .find((family) => family && family !== firstColor.family)
    : null;
  const promptHash = [...normalized].reduce((sum, character) => (sum * 31 + character.charCodeAt(0)) >>> 0, 7);
  const hue = explicitHex
    ? hexToHue(explicitHex)
    : firstColor?.family.hue ?? promptHash % 360;
  const accentHue = secondColor?.hue ?? (hue + 24 + (promptHash % 17)) % 360;
  const soft = /\b(soft|pastel|gentle|calm|muted|dreamy)\b/.test(normalized);
  const vivid = /\b(bold|vivid|bright|neon|electric)\b/.test(normalized);
  const saturation = soft ? 27 : vivid ? 43 : 34;
  const title = titleFromPrompt(words);

  return {
    id: 'custom',
    name: title,
    surface: hslToHex(hue, Math.min(saturation, 32), 97),
    incoming: hslToHex(hue, Math.min(saturation * 0.55, 20), 99),
    outgoing: hslToHex(accentHue, saturation, 89),
    line: hslToHex(accentHue, Math.max(17, saturation * 0.72), 81)
  };
}
